import { useEffect, useRef, useState } from 'react';
import { api, FORMAT_LABEL, useStore, type Format, type Job, type Lesson, type LessonItem, type Topic } from './api';
import { navigate } from './App';
import { Stage, type StageHandle } from './Stage';
import { FormatIcon, Icon } from './icons';

export function LessonView({ lessonId, startAt = 0 }: { lessonId: string; startAt?: number }) {
  const lesson = useStore((s) => s.lessons[lessonId]);
  const setLesson = useStore((s) => s.setLesson);
  const [err, setErr] = useState<string | null>(null);
  const [editPlan, setEditPlan] = useState(false);

  useEffect(() => {
    api.lesson(lessonId).then(setLesson).catch((e) => setErr(String(e.message)));
  }, [lessonId, setLesson]);

  if (err) return <div className="page-msg">Could not open lesson: {err} <button className="btn" onClick={() => navigate('')}>Home</button></div>;
  if (!lesson) return <div className="page-msg"><div className="spinner" /></div>;

  if (lesson.status === 'draft' || lesson.status === 'planning') return <Planning lesson={lesson} />;
  if (lesson.status === 'map' || editPlan) return <MapEditor lesson={lesson} onDone={() => setEditPlan(false)} />;
  return <Editor lesson={lesson} startAt={startAt} onEditPlan={lesson.map ? () => setEditPlan(true) : undefined} />;
}

/** Most recent job matching `pred` (queued jobs count as newest). */
function useJob(pred: (j: Job) => boolean): Job | undefined {
  const jobs = useStore((s) => s.jobs);
  return Object.values(jobs)
    .filter(pred)
    .sort((a, b) => (b.startedAt ?? Infinity) - (a.startedAt ?? Infinity))[0];
}

function TopBar({ lesson, children }: { lesson: Lesson; children?: React.ReactNode }) {
  return (
    <header className="topbar">
      <button className="ghost-btn" onClick={() => navigate('')}><Icon.back /> Lessons</button>
      <div className="topbar-title">{lesson.title}</div>
      <div className="topbar-actions">{children}</div>
    </header>
  );
}

// ------------------------------------------------------------------ planning

function Planning({ lesson }: { lesson: Lesson }) {
  const job = useJob((j) => j.lessonId === lesson.id && j.kind === 'plan');
  const running = job && (job.status === 'running' || job.status === 'queued');
  return (
    <div className="lesson-page">
      <TopBar lesson={lesson} />
      <div className="planning">
        <div className="planning-card">
          <div className={`orb ${running ? 'busy' : ''}`} />
          <h2>{running ? 'Reading your material and planning the lesson' : job?.status === 'error' ? 'Planning failed' : 'Ready to plan'}</h2>
          <p className="muted">
            {running
              ? 'The assistant reads every page, looks at the diagrams, and decides which ideas need a 3D model, an animated diagram, a flow diagram or a simulation.'
              : job?.status === 'error'
                ? job.error
                : 'Start planning when you are ready.'}
          </p>
          {!running && <button className="btn primary" onClick={() => api.plan(lesson.id)}>{job?.status === 'error' ? 'Try again' : 'Plan lesson'}</button>}
          {job && <ActivityLog job={job} />}
        </div>
      </div>
    </div>
  );
}

export function ActivityLog({ job, limit = 14 }: { job: Job; limit?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
  }, [job.log.length]);
  return (
    <div className="activity" ref={ref}>
      {job.log.slice(-limit).map((l, i) => (
        <div key={i} className={`act act-${l.kind}`}>{l.text}</div>
      ))}
      {(job.status === 'running' || job.status === 'queued') && <div className="act act-live">{job.status === 'queued' ? 'Waiting in queue…' : 'Working…'}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ lesson map

const FORMATS: Format[] = ['3d', '2d', 'flow', 'sim', 'slide'];

function MapEditor({ lesson, onDone }: { lesson: Lesson; onDone(): void }) {
  const [topics, setTopics] = useState<Topic[]>(lesson.map?.topics ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const upd = (i: number, patch: Partial<Topic>) => setTopics((t) => t.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const selected = topics.filter((t) => t.selected);
  const nScenes = selected.filter((t) => t.format !== 'slide').length;

  async function build() {
    setBusy(true);
    setErr(null);
    try {
      await api.updateLesson(lesson.id, { map: { ...lesson.map!, topics } });
      const l = await api.build(lesson.id);
      useStore.getState().setLesson(l);
      onDone();
    } catch (e) {
      setErr(String((e as Error).message));
      setBusy(false);
    }
  }

  return (
    <div className="lesson-page">
      <TopBar lesson={lesson} />
      <div className="map-wrap">
        <div className="map-head">
          <div>
            <h2>Lesson plan</h2>
            {lesson.map?.summary && <p className="muted">{lesson.map.summary}</p>}
          </div>
          <div className="map-cta">
            <button className="btn primary" disabled={busy || !selected.length} onClick={build}>
              <Icon.spark /> Generate {nScenes} scene{nScenes === 1 ? '' : 's'}
            </button>
            {err && <span className="err">{err}</span>}
          </div>
        </div>
        <div className="map-list">
          {topics.map((t, i) => (
            <div key={t.id} className={`map-row ${t.selected ? '' : 'off'}`}>
              <input type="checkbox" checked={t.selected} onChange={(e) => upd(i, { selected: e.target.checked })} />
              <div className="map-main">
                <input className="map-topic" value={t.topic} onChange={(e) => upd(i, { topic: e.target.value })} />
                <div className="map-why">{t.why}</div>
                {t.steps.length > 0 && (
                  <ol className="map-steps">
                    {t.steps.map((s, k) => <li key={k}>{s}</li>)}
                  </ol>
                )}
                <input className="map-note" placeholder="Your instructions for this scene (optional)" value={t.notes} onChange={(e) => upd(i, { notes: e.target.value })} />
              </div>
              <div className="map-side">
                <div className="fmt-pick">
                  {FORMATS.map((f) => (
                    <button key={f} className={`fmt-btn ${t.format === f ? 'on' : ''}`} onClick={() => upd(i, { format: f })} title={FORMAT_LABEL[f]}>
                      <FormatIcon format={f} size={16} />
                      <span>{FORMAT_LABEL[f]}</span>
                    </button>
                  ))}
                </div>
                {t.pages.length > 0 && <div className="pages">pages {t.pages.join(', ')}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ editor

function Editor({ lesson, startAt, onEditPlan }: { lesson: Lesson; startAt: number; onEditPlan?: () => void }) {
  const [sel, setSel] = useState(startAt);
  const [labels, setLabels] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const item: LessonItem | undefined = lesson.items[sel];
  const scenes = useStore((s) => s.scenes);
  const stage = useRef<StageHandle>(null);

  useEffect(() => {
    if (sel >= lesson.items.length) setSel(0);
  }, [lesson.items.length, sel]);

  return (
    <div className="lesson-page editor">
      <TopBar lesson={lesson}>
        {onEditPlan && <button className="ghost-btn" onClick={onEditPlan}>Edit plan</button>}
        <button className="btn primary" disabled={!lesson.items.length} onClick={() => navigate(`present/${lesson.id}/${sel}`)}>
          <Icon.present /> Present
        </button>
      </TopBar>
      <div className="editor-body">
        <aside className="items">
          {lesson.items.map((it, i) => {
            const meta = it.sceneId ? scenes[it.sceneId] : undefined;
            const status = it.type === 'slide' ? 'ready' : meta?.status ?? (meta?.hasCode ? 'ready' : 'generating');
            return (
              <button key={it.id} className={`item ${i === sel ? 'on' : ''}`} onClick={() => setSel(i)}>
                <span className="item-n">{i + 1}</span>
                <span className={`item-ico fmt-${it.type === 'slide' ? 'slide' : it.format ?? meta?.format}`}>
                  <FormatIcon format={it.type === 'slide' ? 'slide' : it.format ?? meta?.format} size={15} />
                </span>
                <span className="item-title">{it.type === 'slide' ? `Slide · page ${it.page}` : it.title}</span>
                {status !== 'ready' && <span className={`pill pill-${status}`}>{status === 'error' ? 'failed' : status === 'refining' ? 'editing' : 'building'}</span>}
              </button>
            );
          })}
        </aside>
        <main className="center">
          {!item ? (
            <div className="page-msg">This lesson has no items yet.</div>
          ) : item.type === 'slide' ? (
            <div className="slide-view">
              <img src={`/data/lessons/${lesson.id}/pages/p${String(item.page).padStart(3, '0')}.png`} alt={`page ${item.page}`} />
            </div>
          ) : (
            <SceneCenter
              sceneId={item.sceneId!}
              stageRef={stage}
              labels={labels}
              captions={captions}
              setLabels={setLabels}
              setCaptions={setCaptions}
              onPresent={() => navigate(`present/${lesson.id}/${sel}`)}
              onError={setSceneError}
            />
          )}
        </main>
        <aside className="assistant">
          {item?.type === 'scene' ? <Assistant sceneId={item.sceneId!} sceneError={sceneError} /> : <div className="muted pad">Original page from your PDF. It will appear as a slide in the presentation.</div>}
        </aside>
      </div>
    </div>
  );
}

function SceneCenter(p: {
  sceneId: string;
  stageRef: React.RefObject<StageHandle | null>;
  labels: boolean;
  captions: boolean;
  setLabels(v: boolean): void;
  setCaptions(v: boolean): void;
  onPresent(): void;
  onError(m: string | null): void;
}) {
  const meta = useStore((s) => s.scenes[p.sceneId]);
  const job = useJob((j) => j.sceneId === p.sceneId && j.kind === 'scene');
  const building = !meta?.hasCode || (meta.status === 'generating');
  if (meta?.status === 'error' && !meta.hasCode)
    return (
      <div className="building">
        <h3>This scene could not be generated</h3>
        <p className="muted">{meta.error}</p>
        <button className="btn primary" onClick={() => api.retry(p.sceneId)}><Icon.retry /> Try again</button>
      </div>
    );
  if (building)
    return (
      <div className="building">
        <div className="orb busy" />
        <h3>Building “{meta?.title ?? p.sceneId}”</h3>
        <p className="muted">The assistant designs the scene, renders every step and checks the screenshots before showing it to you. This usually takes a few minutes.</p>
        {job && <ActivityLog job={job} limit={10} />}
      </div>
    );
  return (
    <Stage
      ref={p.stageRef}
      sceneId={p.sceneId}
      version={meta?.updatedAt}
      labels={p.labels}
      captions={p.captions}
      onToggleLabels={() => p.setLabels(!p.labels)}
      onToggleCaptions={() => p.setCaptions(!p.captions)}
      onPresent={p.onPresent}
      onError={p.onError}
    />
  );
}

const QUICK = ['Slow the animation down', 'Add a step that shows it in reverse', 'Make the labels bigger and fewer', 'Simplify for 11th-grade students'];

function Assistant({ sceneId, sceneError }: { sceneId: string; sceneError: string | null }) {
  const meta = useStore((s) => s.scenes[sceneId]);
  const job = useJob((j) => j.sceneId === sceneId && (j.kind === 'refine' || j.kind === 'scene'));
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState<'chat' | 'notes'>('chat');
  const [notes, setNotes] = useState('');
  const busy = job && (job.status === 'running' || job.status === 'queued');
  const histRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.scene(sceneId).then((s) => setNotes(s.notes ?? '')).catch(() => setNotes(''));
  }, [sceneId, meta?.updatedAt]);
  useEffect(() => {
    histRef.current?.scrollTo({ top: histRef.current.scrollHeight });
  }, [meta?.history?.length, job?.log.length]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setMsg('');
    useStore.getState().setScene({ ...meta!, history: [...(meta?.history ?? []), { role: 'teacher', text, at: Date.now() }], status: 'refining' });
    await api.refine(sceneId, text);
  }

  return (
    <div className="assist">
      <div className="assist-tabs">
        <button className={tab === 'chat' ? 'on' : ''} onClick={() => setTab('chat')}>Assistant</button>
        <button className={tab === 'notes' ? 'on' : ''} onClick={() => setTab('notes')}>Teacher notes</button>
      </div>
      {tab === 'notes' ? (
        <div className="notes">{notes ? <pre>{notes}</pre> : <span className="muted">No notes for this scene yet.</span>}</div>
      ) : (
        <>
          <div className="history" ref={histRef}>
            {(meta?.history ?? []).length === 0 && !busy && (
              <div className="muted pad">Ask for any change: camera angle, more steps, simpler wording, different values, a labelled part you want added.</div>
            )}
            {(meta?.history ?? []).map((h, i) => (
              <div key={i} className={`msg msg-${h.role}`}>{h.text}</div>
            ))}
            {busy && job && <ActivityLog job={job} limit={8} />}
          </div>
          {sceneError && !busy && (
            <button className="fix-btn" onClick={() => send(`The scene shows this runtime error — please fix it:\n${sceneError}`)}>
              <Icon.spark /> Fix with AI
            </button>
          )}
          {meta?.status === 'error' && meta.hasCode && meta.entry && meta.lessonId && !busy && (
            <button className="fix-btn" onClick={() => api.retry(sceneId)}>
              <Icon.retry /> Build this scene again
            </button>
          )}
          <div className="quick">
            {QUICK.map((q) => (
              <button key={q} disabled={!!busy} onClick={() => send(q)}>{q}</button>
            ))}
          </div>
          <div className="composer">
            <textarea
              rows={2}
              placeholder={busy ? 'Working on your last request…' : 'Describe a change…'}
              value={msg}
              disabled={!!busy}
              onChange={(e) => setMsg(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send(msg);
                }
              }}
            />
            <button className="send" disabled={!!busy || !msg.trim()} onClick={() => send(msg)}><Icon.send /></button>
          </div>
        </>
      )}
    </div>
  );
}
