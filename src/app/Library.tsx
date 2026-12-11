import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { FORMAT_LABEL, useStore } from './api';
import { navigate } from './App';
import { FormatIcon, Icon } from './icons';
import { useLibrary, type Stop, type Subject, type Topic } from './catalogue';

// Subjects → topics → scenes. Each topic is a route: numbered stops, in the order they should be taught.

const colour = (c: string) => ({ '--line-c': c }) as CSSProperties;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const domId = (topicId: string) => `topic-${topicId}`;

function scrollToTopic(topicId: string, smooth: boolean) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(domId(topicId))?.scrollIntoView({ behavior: smooth && !calm ? 'smooth' : 'auto', block: 'start' });
}

/** Keep the scenes that match, with their original numbers. A match on the subject or topic keeps all of it. */
function search(subjects: Subject[], q: string): Subject[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return subjects;
  const hit = (...text: string[]) => words.every((w) => text.join(' ').toLowerCase().includes(w));
  return subjects
    .map((s) => ({
      ...s,
      topics: s.topics
        .map((t) => (hit(s.name, t.title, t.level) ? t : { ...t, stops: t.stops.filter((x) => hit(s.name, t.title, t.level, x.title, x.about, FORMAT_LABEL[x.format])) }))
        .filter((t) => t.stops.length),
    }))
    .filter((s) => s.topics.length);
}

export function Library({ topicId }: { topicId?: string }) {
  const { subjects, ready } = useLibrary();
  const [q, setQ] = useState('');
  const [active, setActive] = useState('');
  const shown = useMemo(() => search(subjects, q), [subjects, q]);
  const topics = subjects.flatMap((s) => s.topics);
  const total = topics.reduce((n, t) => n + t.stops.length, 0);

  // arriving at #/library/<topic>: go straight there once it is on the page
  useEffect(() => {
    if (ready && topicId) scrollToTopic(topicId, false);
  }, [ready, topicId]);

  // light up the topic being read in the contents list
  useEffect(() => {
    const update = () => {
      let now = '';
      for (const el of document.querySelectorAll<HTMLElement>('.topic')) if (el.getBoundingClientRect().top < 180) now = el.id;
      setActive(now);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [shown]);

  return (
    <div className="site-in library">
      <div className="lib-head">
        <div>
          <h1>Library</h1>
          <p>{ready ? `${count(total, 'scene')} in ${count(topics.length, 'topic')}. Start at stop 1 and follow the line.` : 'Loading scenes'}</p>
        </div>
        <input className="lib-search" type="search" placeholder="Search scenes" aria-label="Search scenes" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="lib-body">
        <nav className="lib-toc" aria-label="Topics">
          {shown.map((s) => (
            <div key={s.id} className="toc-subject" style={colour(s.color)}>
              <h2>{s.name}</h2>
              {s.topics.map((t) => (
                <a key={t.id} href={`#/library/${t.id}`} aria-current={active === domId(t.id) ? 'true' : undefined} onClick={() => scrollToTopic(t.id, true)}>
                  {t.title}
                </a>
              ))}
            </div>
          ))}
        </nav>

        <div className="lib-main">
          {shown.map((s) => (
            <section key={s.id} className={`subject ${s.topics.length === 1 && s.topics[0].stops.length === 1 ? 'short' : ''}`} style={colour(s.color)} aria-label={s.name}>
              <h2 className="subject-name">{s.name}</h2>
              <div className="topics">
                {s.topics.map((t) => (
                  <TopicRoute key={t.id} topic={t} />
                ))}
              </div>
            </section>
          ))}
          {ready && !shown.length && (
            <div className="lib-none">
              <p>No scene matches “{q}”.</p>
              <button className="btn" onClick={() => setQ('')}>
                Show all scenes
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TopicRoute({ topic }: { topic: Topic }) {
  const first = topic.stops[0];
  return (
    <article className={`topic ${topic.stops.length > 1 ? '' : 'short'}`} id={domId(topic.id)}>
      <header className="topic-head">
        <div>
          <h3>{topic.title}</h3>
          <p>{topic.about}</p>
        </div>
        <div className="topic-side">
          {topic.level && <span className="topic-level">{topic.level}</span>}
          {topic.stops.length > 1 && (
            <button className="btn" onClick={() => navigate(`learn/${topic.id}/${first.n - 1}`)}>
              <Icon.present /> {first.n === 1 ? 'Teach this topic' : `Teach from stop ${first.n}`}
            </button>
          )}
        </div>
      </header>
      <ol className="route">
        {topic.stops.map((x) => (
          <StopCard key={x.scene} topic={topic} stop={x} />
        ))}
      </ol>
    </article>
  );
}

function StopCard({ topic, stop }: { topic: Topic; stop: Stop }) {
  const lessons = useStore((s) => s.lessons);
  const meta = useStore((s) => s.scenes[stop.scene]);
  // the lesson to open when the teacher wants to change this scene (its own lesson, if it has one)
  const home = [lessons[meta?.lessonId ?? ''], ...Object.values(lessons)].find((l) => l?.items.some((i) => i.sceneId === stop.scene));
  return (
    <li className="stop" value={stop.n}>
      <button className="stop-open" onClick={() => navigate(`learn/${topic.id}/${stop.n - 1}`)}>
        <span className="stop-n" aria-hidden>
          {stop.n}
        </span>
        <span className="stop-img">{stop.thumb && <img src={stop.thumb} alt="" loading="lazy" />}</span>
        <b>{stop.title}</b>
        {stop.about && <span className="stop-about">{stop.about}</span>}
        <span className="stop-fmt">
          <FormatIcon format={stop.format} size={14} /> {FORMAT_LABEL[stop.format]}
        </span>
      </button>
      {home && (
        <button className="stop-edit" title="Edit this scene" aria-label={`Edit ${stop.title}`} onClick={() => navigate(`lesson/${home.id}/${home.items.findIndex((i) => i.sceneId === stop.scene)}`)}>
          <Icon.pen size={15} />
        </button>
      )}
    </li>
  );
}
