import { useCallback, useEffect, useRef, useState } from 'react';
import { api, useStore, type LessonItem } from './api';
import { navigate } from './App';
import { useLibrary } from './catalogue';
import { Stage, type StageHandle } from './Stage';
import { Pen, type PenHandle } from './Pen';
import { Icon } from './icons';

// Full-screen presenter. Arrow keys / a presentation clicker walk through the
// steps of each scene and then on to the next item, exactly like slides.

interface Props {
  lessonId?: string;
  sceneId?: string;
  /** A library topic: its scenes, in learning order. */
  topicId?: string;
  startAt: number;
}

export function Present({ lessonId, sceneId, topicId, startAt }: Props) {
  const library = useLibrary();
  const topic = library.find(topicId);
  const lesson = useStore((s) => (lessonId ? s.lessons[lessonId] : undefined));
  const setLesson = useStore((s) => s.setLesson);
  const scenes = useStore((s) => s.scenes);
  const [idx, setIdx] = useState(startAt);
  const [enterAtEnd, setEnterAtEnd] = useState(false);
  const [labels, setLabels] = useState(true);
  const [captions, setCaptions] = useState(false);
  const [voice, setVoice] = useState(true);
  const [auto, setAuto] = useState(false);
  const [penOn, setPenOn] = useState(false);
  const [chrome, setChrome] = useState(true);
  const stage = useRef<StageHandle>(null);
  const pen = useRef<PenHandle>(null);
  const hideTimer = useRef<number>(0);

  useEffect(() => {
    if (lessonId && !lesson) api.lesson(lessonId).then(setLesson).catch(() => navigate(''));
  }, [lessonId, lesson, setLesson]);

  useEffect(() => {
    if (topicId && library.ready && !topic) navigate('library'); // no such topic
  }, [topicId, library.ready, topic]);

  const items: LessonItem[] = topicId
    ? (topic?.stops ?? []).map((x) => ({ id: x.scene, type: 'scene', sceneId: x.scene, title: x.title, format: x.format }))
    : sceneId ? [{ id: sceneId, type: 'scene', sceneId, title: scenes[sceneId]?.title ?? sceneId }] : (lesson?.items ?? []);
  const item = items[idx];

  const exit = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    navigate(topicId ? `library/${topicId}` : lessonId ? `lesson/${lessonId}` : 'library');
  }, [lessonId, topicId]);

  const go = useCallback(
    (dir: 1 | -1) => {
      const n = idx + dir;
      if (n < 0 || n >= items.length) return;
      pen.current?.clear();
      setEnterAtEnd(dir === -1);
      setIdx(n);
    },
    [idx, items.length],
  );

  const handleKey = useCallback(
    (key: string) => {
      const m = item?.sceneId ? useStore.getState().scenes[item.sceneId] : undefined;
      const isSlide = item?.type === 'slide' || (item?.type === 'scene' && !m?.hasCode);
      switch (key) {
        case 'ArrowRight':
        case 'PageDown':
          if (isSlide) go(1);
          else stage.current?.next();
          break;
        case 'ArrowLeft':
        case 'PageUp':
          if (isSlide) go(-1);
          else stage.current?.prev();
          break;
        case ' ':
          stage.current?.toggle();
          break;
        case 'l':
        case 'L':
          setLabels((v) => !v);
          break;
        case 'p':
        case 'P':
          setPenOn((v) => !v);
          break;
        case 'v':
        case 'V':
          setVoice((v) => !v);
          break;
        case 'a':
        case 'A':
          setAuto((v) => !v);
          break;
        case 'c':
        case 'C':
          pen.current?.clear();
          break;
        case 'r':
        case 'R':
          stage.current?.send('resetView');
          break;
        case 'f':
        case 'F':
          if (!document.fullscreenElement) void document.documentElement.requestFullscreen();
          else void document.exitFullscreen();
          break;
        case 'Escape':
          if (penOn) setPenOn(false);
          else if (!document.fullscreenElement) exit();
          break;
      }
    },
    [item, go, penOn, exit],
  );

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
      if (['ArrowRight', 'ArrowLeft', ' ', 'PageDown', 'PageUp'].includes(e.key)) e.preventDefault();
      handleKey(e.key);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [handleKey]);

  // auto-hide the chrome while presenting
  const wake = useCallback(() => {
    setChrome(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setChrome(false), 2600);
  }, []);
  useEffect(() => {
    wake();
    return () => window.clearTimeout(hideTimer.current);
  }, [wake]);

  if (!item) return <div className="page-msg"><div className="spinner" /></div>;
  const meta = item.sceneId ? scenes[item.sceneId] : undefined;

  return (
    <div className={`present ${chrome ? '' : 'calm'}`} onMouseMove={wake}>
      {item.type === 'scene' && !meta?.hasCode ? (
        <div className="building present-slide">
          <div className="orb busy" />
          <h3>“{item.title}” is still being generated</h3>
          <p className="muted">Press → to skip ahead. It will appear here when it is ready.</p>
        </div>
      ) : item.type === 'slide' ? (
        <div className="slide-view present-slide">
          <img src={`/data/lessons/${lessonId}/pages/p${String(item.page).padStart(3, '0')}.png`} alt="" />
        </div>
      ) : (
        <Stage
          ref={stage}
          key={item.id}
          sceneId={item.sceneId!}
          version={meta?.updatedAt}
          enterAtEnd={enterAtEnd}
          labels={labels}
          captions={captions}
          onToggleLabels={() => setLabels((v) => !v)}
          onToggleCaptions={() => setCaptions((v) => !v)}
          voice={voice}
          onToggleVoice={() => setVoice((v) => !v)}
          auto={auto}
          onToggleAuto={() => setAuto((v) => !v)}
          onEdge={(w) => go(w === 'end' ? 1 : -1)}
          onKey={handleKey}
        />
      )}
      <Pen ref={pen} active={penOn} />
      <div className="present-top">
        <button className="ghost-btn" onClick={exit}><Icon.close /> Exit</button>
        <div className="present-title">
          {items.length > 1 && <span>{idx + 1} / {items.length}</span>}
          {item.type === 'slide' ? `Page ${item.page}` : item.title}
        </div>
        <div className="present-tools">
          <button className={`ctl ${penOn ? 'active' : ''}`} title="Pen (P) · clear (C)" onClick={() => setPenOn((v) => !v)}><Icon.pen /></button>
          <button className="ctl" title="Full screen (F)" onClick={() => handleKey('F')}><Icon.present /></button>
        </div>
      </div>
      {items.length > 1 && (
        <div className="present-progress">
          {items.map((it, i) => (
            <span key={it.id} className={i === idx ? 'on' : i < idx ? 'past' : ''} />
          ))}
        </div>
      )}
    </div>
  );
}
