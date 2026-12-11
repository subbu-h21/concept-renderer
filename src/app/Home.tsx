import { useEffect, useRef, useState } from 'react';
import { api, useStore, type Lesson } from './api';
import { navigate } from './App';
import { useLibrary } from './catalogue';
import { ingestPdf } from './pdf';
import { Icon } from './icons';

export function Home() {
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const live = useStore((s) => s.lessons);
  const { subjects } = useLibrary();

  useEffect(() => {
    api.lessons().then(setLessons).catch(() => setLessons([]));
  }, []);

  // ready-made lessons live in the library; this is the teacher's own work
  const mine = (lessons ?? []).map((l) => live[l.id] ?? l).filter((l) => l.source.type !== 'demo');

  return (
    <div className="site-in home">
      <section className="hero">
        <h1>
          Turn your syllabus into scenes
          <br />
          <em>you control in class.</em>
        </h1>
        <p>Drop your module PDF or describe a topic. The assistant proposes a lesson plan with the right format for each idea: a 3D model, an animated diagram, a flow diagram or a live simulation. You stay the one explaining.</p>
        <NewLesson />
      </section>

      <section>
        <div className="home-bar">
          <h2 className="home-h2">Ready to teach now</h2>
          <a href="#/library">Open the library</a>
        </div>
        <div className="home-subjects">
          {subjects
            .filter((s) => s.id !== 'yours')
            .map((s) => {
              const n = s.topics.reduce((sum, t) => sum + t.stops.length, 0);
              return (
                <a key={s.id} className="subject-link" href={`#/library/${s.topics[0].id}`}>
                  <span className="subject-img">
                    <img src={`/data/assets/covers/${s.id}.jpg`} alt="" loading="lazy" />
                  </span>
                  <span className="subject-line">
                    <b>{s.name}</b>
                    <span>
                      {n} scene{n === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className="subject-topics">{s.topics.map((t) => t.title.replace(': the basics', '')).join(', ')}</span>
                </a>
              );
            })}
        </div>
      </section>

      <section>
        <h2 className="home-h2">Your lessons</h2>
        {lessons === null ? (
          <div className="muted">Loading your lessons</div>
        ) : mine.length === 0 ? (
          <div className="muted">Lessons you make from a PDF or a description appear here.</div>
        ) : (
          <div className="cards">
            {mine.map((l) => (
              <button key={l.id} className="card" onClick={() => navigate(`lesson/${l.id}`)}>
                <span className={`status status-${l.status}`}>{statusLabel(l)}</span>
                <b>{l.title}</b>
                <span className="card-sub">
                  {l.items.length ? `${l.items.length} items` : l.source.fileName ?? (l.source.type === 'prompt' ? 'from a description' : '')}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function statusLabel(l: Lesson) {
  return { draft: 'Draft', planning: 'Planning…', map: 'Plan ready', ready: 'Ready' }[l.status];
}

function NewLesson() {
  const [mode, setMode] = useState<'pdf' | 'prompt'>('pdf');
  const [prompt, setPrompt] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function start() {
    setErr(null);
    try {
      if (mode === 'prompt') {
        if (!prompt.trim()) return;
        setBusy('Creating lesson…');
        const l = await api.createLesson({ prompt: prompt.trim(), note, sourceType: 'prompt' });
        await api.plan(l.id);
        navigate(`lesson/${l.id}`);
      } else {
        if (!file) return;
        setBusy('Reading PDF…');
        const l = await api.createLesson({ title: file.name.replace(/\.pdf$/i, ''), note, sourceType: 'pdf' });
        await ingestPdf(l.id, file, (d, t) => setBusy(`Reading page ${d} of ${t}…`));
        await api.plan(l.id);
        navigate(`lesson/${l.id}`);
      }
    } catch (e) {
      setErr(String((e as Error).message ?? e));
      setBusy(null);
    }
  }

  return (
    <div className="new-lesson">
      <div className="tabs">
        <button className={mode === 'pdf' ? 'on' : ''} onClick={() => setMode('pdf')}><Icon.upload /> Upload module PDF</button>
        <button className={mode === 'prompt' ? 'on' : ''} onClick={() => setMode('prompt')}><Icon.spark /> Describe a topic</button>
      </div>
      {mode === 'pdf' ? (
        <div
          className={`drop ${drag ? 'drag' : ''} ${file ? 'has' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const f = e.dataTransfer.files[0];
            if (f && /pdf$/i.test(f.name)) setFile(f);
          }}
        >
          <input ref={input} type="file" accept="application/pdf" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {file ? (
            <>
              <b>{file.name}</b>
              <span>{(file.size / 1e6).toFixed(1)} MB · click to change</span>
            </>
          ) : (
            <>
              <Icon.upload size={26} />
              <b>Drop your slides or module PDF here</b>
              <span>Scanned diagrams are fine. The assistant looks at every page.</span>
            </>
          )}
        </div>
      ) : (
        <textarea
          className="prompt"
          rows={3}
          placeholder="e.g. How a floating-caliper disc brake works, and why it needs only one piston"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
      )}
      <input className="note" placeholder="Optional note to the assistant: class level, what to emphasise, what to skip…" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="row">
        <button className="btn primary" disabled={!!busy || (mode === 'pdf' ? !file : !prompt.trim())} onClick={start}>
          {busy ?? 'Plan my lesson'}
        </button>
        {err && <span className="err">{err}</span>}
      </div>
    </div>
  );
}
