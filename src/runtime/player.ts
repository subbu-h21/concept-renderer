import './player.css';
import { makeFrame } from './timeline';
import { Engine3D } from './engine3d';
import { Engine2D } from './engine2d';
import { sound } from './sound';
import type { PlayerSnapshot, SceneDef } from './types';

// The player runs inside an iframe. It owns playback state (step, t, time,
// speed, params) and renders the scene as a pure function of that state.
// The outer app drives it with postMessage; tools/snap.mjs drives it
// through window.__player.

const qs = new URLSearchParams(location.search);
const sceneId = qs.get('scene') ?? '';
const snapMode = qs.has('snap');
const quality = (qs.get('quality') as 'high' | 'low') ?? 'high';
const stage = document.getElementById('stage')!;

const errors: string[] = [];
(window as any).__errors = errors;

function reportError(msg: string) {
  errors.push(msg);
  console.error('[scene]', msg);
  parent.postMessage({ type: 'error', message: msg }, '*');
  let box = document.querySelector('.cr-error') as HTMLElement | null;
  if (!box) {
    box = document.createElement('div');
    box.className = 'cr-error';
    document.body.appendChild(box);
  }
  box.textContent = msg;
}
window.addEventListener('error', (e) => reportError(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => reportError(String((e.reason && (e.reason.stack || e.reason.message)) || e.reason)));

interface Engine {
  render(f: ReturnType<typeof makeFrame>, dt: number): void;
  setLabels(on: boolean): void;
}

async function main() {
  if (!sceneId) throw new Error('No scene id. Open player.html?scene=<id>');
  const mod = await import(/* @vite-ignore */ `/data/scenes/${encodeURIComponent(sceneId)}/scene.js?v=${Date.now()}`);
  const def: SceneDef = mod.default;
  validate(def);

  const params: Record<string, number> = {};
  for (const [k, p] of Object.entries(def.params ?? {})) params[k] = p.value;
  const st: PlayerSnapshot = { step: 0, t: 1, time: 0, playing: !snapMode, speed: 1, params, voice: false, auto: false };

  // narration: scenes/<id>/voice/index.json lists one clip per step (made by tools/voice.mjs); optional
  type Line = { file: string; seconds: number; text: string } | null;
  let narration: Line[] = [];
  try {
    const r = await fetch(`/api/scenes/${encodeURIComponent(sceneId)}/narration`);
    if (r.ok) narration = ((await r.json()).steps ?? []) as Line[];
  } catch {
    /* no narration */
  }
  const audio = new Audio();
  audio.preload = 'auto';
  let lineStep = -1; // step whose line is loaded in `audio`
  let stepDoneAt = -1; // clock time when both the step's animation and its line had finished
  let autoFired = -1; // step the story mode already moved on from
  const lineDone = () => !st.voice || !narration[st.step] || lineStep !== st.step || audio.ended;
  // sound effects follow the narration switch, and only while playing (never in snapshots)
  const syncSound = () => sound.setEnabled(!!st.voice && st.playing && !snapMode);
  const speak = () => {
    audio.pause();
    lineStep = st.step;
    stepDoneAt = -1;
    autoFired = -1;
    const line = narration[st.step];
    if (!st.voice || !line || snapMode) return;
    audio.src = `/data/scenes/${encodeURIComponent(sceneId)}/voice/${line.file}`;
    audio.playbackRate = st.speed;
    if (st.playing) audio.play().catch(() => {});
  };

  let engine: Engine;
  let e3: Engine3D | null = null;
  if (def.kind === '3d') {
    e3 = new Engine3D(stage, def, { quality, snap: snapMode });
    await e3.init();
    e3.onStep(0, false);
    engine = { render: (f, dt) => e3!.render(f, dt), setLabels: (on) => e3!.setLabels(on) };
  } else {
    const e2 = new Engine2D(stage, def);
    await e2.init();
    engine = { render: (f) => e2.render(f), setLabels: (on) => e2.setLabels(on) };
  }

  const stepCount = def.steps.length;
  const duration = (i: number) => Math.max(def.steps[i]?.duration ?? 2, 0.05);
  let prevTime = st.time;
  const frame = () => {
    const dt = Math.max(0, Math.min(st.time - prevTime, 0.1));
    prevTime = st.time;
    return makeFrame(st.step, st.t, st.time, st.params, stepCount, dt, duration(st.step));
  };

  let lastPost = 0;
  const post = (force = false) => {
    const now = performance.now();
    if (!force && now - lastPost < 90) return;
    lastPost = now;
    parent.postMessage({ type: 'state', state: { ...st, params: { ...st.params } } }, '*');
  };

  const goto = (step: number, t: number, animateCamera = true) => {
    st.step = Math.min(Math.max(step, 0), stepCount - 1);
    st.t = Math.min(Math.max(t, 0), 1);
    e3?.onStep(st.step, animateCamera);
    speak();
    post(true);
  };

  const api = {
    meta: () => ({ title: def.title, kind: def.kind, steps: def.steps, params: def.params ?? {}, backend: e3?.backend ?? 'svg', narration }),
    next() {
      if (st.t < 1) {
        st.t = 1;
        post(true);
        return 'finished-step';
      }
      if (st.step >= stepCount - 1) {
        parent.postMessage({ type: 'edge', which: 'end' }, '*');
        return 'end';
      }
      st.playing = true;
      goto(st.step + 1, 0);
      return 'next';
    },
    prev() {
      if (st.step === 0) {
        parent.postMessage({ type: 'edge', which: 'start' }, '*');
        return 'start';
      }
      goto(st.step - 1, 1);
      return 'prev';
    },
    goto: (step: number, t = 1) => goto(step, t),
    play() {
      st.playing = true;
      if (lineStep === st.step && audio.src && !audio.ended) audio.play().catch(() => {});
      syncSound();
      post(true);
    },
    pause() {
      st.playing = false;
      audio.pause();
      syncSound();
      post(true);
    },
    toggle() {
      if (st.playing) api.pause();
      else api.play();
    },
    scrub(t: number) {
      st.t = Math.min(Math.max(t, 0), 1);
      post(true);
    },
    speed(s: number) {
      st.speed = s;
      audio.playbackRate = s;
      post(true);
    },
    /** Narration on/off. Turning it on speaks the current step's line from the start. */
    voice(on: boolean) {
      st.voice = !!on;
      speak();
      syncSound();
      post(true);
    },
    /** Story mode on/off: advance by itself when a step's animation and line have finished. */
    auto(on: boolean) {
      st.auto = !!on;
      autoFired = -1;
      post(true);
    },
    param(key: string, v: number) {
      st.params[key] = v;
      post(true);
    },
    labels(on: boolean) {
      engine.setLabels(on);
    },
    resetView() {
      e3?.resetView();
      e3?.onStep(st.step, true);
    },
    /** Deterministic render for screenshots: sets the full state and draws one frame. */
    async snap(s: { step: number; t?: number; time?: number; params?: Record<string, number> }) {
      st.playing = false;
      st.step = Math.min(Math.max(s.step, 0), stepCount - 1);
      st.t = s.t ?? 1;
      st.time = s.time ?? 1.5;
      prevTime = st.time;
      if (s.params) Object.assign(st.params, s.params);
      e3?.onStep(st.step, false);
      engine.render(frame(), 1);
      engine.render(frame(), 1); // second pass lets labels measure their boxes
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      return errors.slice();
    },
    state: () => ({ ...st }),
    errors: () => errors.slice(),
  };
  (window as any).__player = api;

  window.addEventListener('message', (ev) => {
    const m = ev.data;
    if (!m || m.type !== 'cmd') return;
    const fn = (api as any)[m.cmd];
    if (typeof fn === 'function') fn(...(m.args ?? []));
  });
  // keys pressed while the iframe has focus are forwarded to the app
  window.addEventListener('keydown', (ev) => {
    if (['ArrowRight', 'ArrowLeft', ' ', 'PageDown', 'PageUp', 'l', 'L', 'p', 'P', 'f', 'F', 'Escape', 'c', 'C', 'r', 'R', '[', ']', 'v', 'V', 'a', 'A'].includes(ev.key)) {
      ev.preventDefault();
      parent.postMessage({ type: 'key', key: ev.key }, '*');
    }
  });

  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.1)); // (the first frame can be stamped before `last`)
    last = now;
    if (st.playing) {
      st.time += dt * st.speed;
      if (st.t < 1) st.t = Math.min(1, st.t + (dt * st.speed) / duration(st.step));
    }
    try {
      engine.render(frame(), dt);
    } catch (err: any) {
      reportError(err?.stack || String(err));
      return; // stop the loop on a scene bug rather than spamming errors
    }
    // story mode: once the step has played out and its line has been spoken, pause briefly, then move on
    if (st.auto && st.playing && st.t >= 1 && lineDone()) {
      if (stepDoneAt < 0) stepDoneAt = st.time;
      if (st.time - stepDoneAt > 1.2 && autoFired !== st.step) {
        autoFired = st.step;
        api.next();
      }
    }
    post();
    requestAnimationFrame(loop);
  };

  if (!snapMode) requestAnimationFrame(loop);
  else engine.render(frame(), 1);

  document.body.classList.add('ready');
  (window as any).__ready = true;
  parent.postMessage({ type: 'ready', meta: api.meta() }, '*');
  post(true);
}

function validate(def: SceneDef) {
  if (!def || typeof def !== 'object') throw new Error('scene.js must `export default { ... }`');
  if (def.kind !== '3d' && def.kind !== '2d') throw new Error(`scene.kind must be "3d" or "2d" (got ${String(def.kind)})`);
  if (!Array.isArray(def.steps) || !def.steps.length) throw new Error('scene.steps must be a non-empty array');
  if (typeof def.setup !== 'function' || typeof def.update !== 'function') throw new Error('scene needs setup(ctx) and update(ctx, state, f)');
}

main().catch((err) => {
  reportError(err?.stack || String(err));
  (window as any).__ready = true;
  (window as any).__failed = true;
});
