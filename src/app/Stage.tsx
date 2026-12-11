import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Icon } from './icons';

export interface PlayerMeta {
  title: string;
  kind: '3d' | '2d';
  steps: { title: string; caption?: string; duration?: number }[];
  params: Record<string, { label: string; min: number; max: number; value: number; step?: number; unit?: string; toggle?: boolean }>;
  backend: string;
  /** One spoken line per step (null = silent step); empty when the scene has no narration. */
  narration?: ({ file: string; seconds: number; text: string } | null)[];
}
export interface PlayerState {
  step: number;
  t: number;
  time: number;
  playing: boolean;
  speed: number;
  params: Record<string, number>;
  voice?: boolean;
  auto?: boolean;
}

export interface StageHandle {
  send(cmd: string, ...args: unknown[]): void;
  next(): void;
  prev(): void;
  toggle(): void;
  focusStage(): void;
}

interface Props {
  sceneId: string;
  /** Changes force a reload (e.g. after the AI edited the scene). */
  version?: string;
  /** Called when "next" is pressed on the last step / "prev" on the first. */
  onEdge?(which: 'end' | 'start'): void;
  /** Jump to the last step once loaded (entering backwards in a presentation). */
  enterAtEnd?: boolean;
  /** Keys pressed while the scene iframe has focus. */
  onKey?(key: string): void;
  compact?: boolean;
  labels: boolean;
  captions: boolean;
  onToggleLabels(): void;
  onToggleCaptions(): void;
  onPresent?(): void;
  onError?(message: string | null): void;
  /** Narration and story mode. Controlled by the parent if given (the presenter keeps them across items). */
  voice?: boolean;
  onToggleVoice?(): void;
  auto?: boolean;
  onToggleAuto?(): void;
}

export const Stage = forwardRef<StageHandle, Props>(function Stage(p, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  // state is tagged with the scene it belongs to, so a previous scene's controls never show for the next one
  const loadKey = `${p.sceneId}:${p.version ?? ''}`;
  const [metaRaw, setMetaRaw] = useState<{ key: string; v: PlayerMeta } | null>(null);
  const [stRaw, setStRaw] = useState<{ key: string; v: PlayerState } | null>(null);
  const meta = metaRaw?.key === loadKey ? metaRaw.v : null;
  const st = stRaw?.key === loadKey ? stRaw.v : null;
  const [error, setError] = useState<string | null>(null);
  const [slidersOpen, setSlidersOpen] = useState(true);
  // narration on by default; story mode off (the teacher moves on). Parent props win when given.
  const [voiceOwn, setVoiceOwn] = useState(true);
  const [autoOwn, setAutoOwn] = useState(false);
  const voice = p.voice ?? voiceOwn;
  const auto = p.auto ?? autoOwn;
  const toggleVoice = p.onToggleVoice ?? (() => setVoiceOwn((v) => !v));
  const toggleAuto = p.onToggleAuto ?? (() => setAutoOwn((v) => !v));
  const cbs = useRef({ ...p, voice, auto, toggleVoice, toggleAuto });
  cbs.current = { ...p, voice, auto, toggleVoice, toggleAuto };

  const send = useCallback((cmd: string, ...args: unknown[]) => {
    frame.current?.contentWindow?.postMessage({ type: 'cmd', cmd, args }, '*');
  }, []);

  useImperativeHandle(ref, () => ({
    send,
    next: () => send('next'),
    prev: () => send('prev'),
    toggle: () => send('toggle'),
    focusStage: () => frame.current?.blur(),
  }), [send]);

  useEffect(() => {
    const key = `${p.sceneId}:${p.version ?? ''}`;
    setError(null);
    cbs.current.onError?.(null);
    const on = (ev: MessageEvent) => {
      if (ev.source !== frame.current?.contentWindow) return;
      const m = ev.data;
      if (m?.type === 'ready') {
        setMetaRaw({ key, v: m.meta });
        send('labels', cbs.current.labels);
        if (cbs.current.enterAtEnd) send('goto', m.meta.steps.length - 1, 1);
        send('auto', cbs.current.auto);
        send('voice', cbs.current.voice);
      } else if (m?.type === 'state') setStRaw({ key, v: m.state });
      else if (m?.type === 'error') {
        setError(m.message);
        cbs.current.onError?.(m.message);
      }
      else if (m?.type === 'edge') cbs.current.onEdge?.(m.which);
      else if (m?.type === 'key') {
        if (cbs.current.onKey) cbs.current.onKey(m.key);
        else {
          // default shortcuts when the stage is embedded (editor)
          const k = m.key;
          if (k === 'ArrowRight' || k === 'PageDown') send('next');
          else if (k === 'ArrowLeft' || k === 'PageUp') send('prev');
          else if (k === ' ') send('toggle');
          else if (k === 'r' || k === 'R') send('resetView');
          else if (k === 'l' || k === 'L') cbs.current.onToggleLabels();
          else if (k === 'v' || k === 'V') cbs.current.toggleVoice();
          else if (k === 'a' || k === 'A') cbs.current.toggleAuto();
        }
      }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [p.sceneId, p.version, send]);

  useEffect(() => send('labels', p.labels), [p.labels, send]);
  useEffect(() => send('voice', voice), [voice, send]);
  useEffect(() => send('auto', auto), [auto, send]);

  const step = st?.step ?? 0;
  const cur = meta?.steps[step];
  const params = meta ? Object.entries(meta.params) : [];
  const hasVoice = !!meta?.narration?.some(Boolean);

  return (
    <div className={`stage ${p.compact ? 'compact' : ''}`}>
      <iframe
        ref={frame}
        key={`${p.sceneId}:${p.version ?? ''}`}
        className="stage-frame"
        src={`/player.html?scene=${encodeURIComponent(p.sceneId)}&v=${encodeURIComponent(p.version ?? '')}`}
        title="scene"
        allow="fullscreen"
      />
      {!meta && !error && <div className="stage-loading"><div className="spinner" />Loading scene…</div>}

      {p.captions && cur && (
        <div className="caption" key={step}>
          <div className="caption-step">Step {step + 1} of {meta!.steps.length}</div>
          <div className="caption-title">{cur.title}</div>
          {cur.caption && <div className="caption-text">{cur.caption}</div>}
        </div>
      )}

      {params.length > 0 && st && (
        <div className={`params ${slidersOpen ? '' : 'closed'}`}>
          <button className="params-head" onClick={() => setSlidersOpen((v) => !v)}>
            <span>Sliders</span>
            <span>{slidersOpen ? '–' : '+'}</span>
          </button>
          {slidersOpen && params.map(([k, d]) => d.toggle ? (
            <label key={k} className="param param-toggle">
              <span className="param-head">
                <span>{d.label}</span>
                <input type="checkbox" checked={(st.params[k] ?? d.value) >= 0.5} onChange={(e) => send('param', k, e.target.checked ? 1 : 0)} />
              </span>
            </label>
          ) : (
            <label key={k} className="param">
              <span className="param-head">
                <span>{d.label}</span>
                <b>
                  {formatNum(st.params[k] ?? d.value, d.step)}
                  {d.unit ? <i> {d.unit}</i> : null}
                </b>
              </span>
              <input
                type="range"
                min={d.min}
                max={d.max}
                step={d.step ?? (d.max - d.min) / 100}
                value={st.params[k] ?? d.value}
                onChange={(e) => send('param', k, Number(e.target.value))}
              />
            </label>
          ))}
        </div>
      )}

      {meta && st && (
        <div className="controls" onMouseDown={(e) => e.preventDefault()}>
          <button className="ctl" title="Previous step (←)" onClick={() => send('prev')}><Icon.prev /></button>
          <button className="ctl primary" title="Play / pause (space)" onClick={() => send('toggle')}>{st.playing ? <Icon.pause /> : <Icon.play />}</button>
          <button className="ctl" title="Next step (→)" onClick={() => send('next')}><Icon.next /></button>
          <div className="steps">
            {meta.steps.map((s, i) => (
              <button key={i} className={`dot ${i === step ? 'on' : ''} ${i < step ? 'past' : ''}`} title={`${i + 1}. ${s.title}`} onClick={() => send('goto', i, 0)}>
                {i === step && <span className="dot-fill" style={{ width: `${(st.t * 100).toFixed(1)}%` }} />}
              </button>
            ))}
          </div>
          <input className="scrub" type="range" min={0} max={1} step={0.001} value={st.t} title="Scrub this step" onChange={(e) => send('scrub', Number(e.target.value))} />
          <select className="speed" value={st.speed} title="Speed" onChange={(e) => send('speed', Number(e.target.value))}>
            {[0.25, 0.5, 1, 1.5, 2].map((v) => <option key={v} value={v}>{v}×</option>)}
          </select>
          <button className={`ctl ${p.labels ? 'active' : ''}`} title="Labels (L)" onClick={p.onToggleLabels}><Icon.labels /></button>
          <button className={`ctl ${p.captions ? 'active' : ''}`} title="Captions" onClick={p.onToggleCaptions}><Icon.caption /></button>
          {hasVoice && <button className={`ctl ${voice ? 'active' : ''}`} title="Narration (V)" onClick={toggleVoice}><Icon.voice /></button>}
          <button className={`ctl ${auto ? 'active' : ''}`} title="Story mode: move on by itself (A)" onClick={toggleAuto}><Icon.story /></button>
          {meta.kind === '3d' && <button className="ctl" title="Reset view (R)" onClick={() => send('resetView')}><Icon.reset /></button>}
          {p.onPresent && <button className="ctl" title="Present full screen" onClick={p.onPresent}><Icon.present /></button>}
        </div>
      )}

      {error && (
        <div className="stage-error">
          <b>This scene hit an error</b>
          <pre>{error}</pre>
          {p.onError && <span>Use “Fix with AI” in the assistant panel — it receives this error automatically.</span>}
        </div>
      )}
    </div>
  );
});

function formatNum(v: number, step?: number) {
  const digits = step && step < 1 ? Math.min(Math.max(-Math.floor(Math.log10(step)), 0), 3) : 0;
  return v.toFixed(digits);
}
