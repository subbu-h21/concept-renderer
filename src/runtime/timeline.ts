import type { Easing, Frame, TrackValue } from './types';

export const ease = {
  linear: (t: number) => t,
  in: (t: number) => t * t * t,
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
};

function easeFn(e: Easing | undefined) {
  if (typeof e === 'function') return e;
  return ease[e ?? 'inOut'];
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

function lerpValue(a: TrackValue, b: TrackValue, k: number): TrackValue {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k;
  const aa = a as number[];
  const bb = b as number[];
  return bb.map((v, i) => (aa[i] ?? v) + (v - (aa[i] ?? v)) * k);
}

export function makeFrame(
  step: number,
  t: number,
  time: number,
  params: Record<string, number>,
  stepCount: number,
  dt = 0,
  /** Seconds the current step's transition lasts (lets fades finish quickly even in long, narrated steps). */
  duration = 0,
): Frame {
  const tt = clamp01(t);
  const FADE = 0.9; // seconds
  const tFade = duration > FADE ? clamp01((tt * duration) / FADE) : tt;
  const f: Frame = {
    step,
    t: tt,
    e: ease.inOut(tt),
    time,
    dt,
    params,
    stepCount,
    track<T extends TrackValue>(values: T[], e?: Easing): T {
      if (!values.length) throw new Error('track() needs at least one value');
      const at = (i: number) => values[Math.min(Math.max(i, 0), values.length - 1)];
      if (step === 0) return at(0);
      const k = easeFn(e)(tt);
      return lerpValue(at(step - 1), at(step), k) as T;
    },
    visible(steps: number[]) {
      // fades over the first ~0.9 s of the step, however long the step is
      const now = steps.includes(step) ? 1 : 0;
      if (step === 0) return now;
      const before = steps.includes(step - 1) ? 1 : 0;
      return before + (now - before) * ease.inOut(tFade);
    },
    phase(i: number, e?: Easing) {
      if (step < i) return 0;
      if (step > i) return 1;
      return easeFn(e)(tt);
    },
  };
  return f;
}
