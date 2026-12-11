// The scene contract. Every scene — hand-built or AI-generated — is a plain
// ES module in scenes/<id>/scene.js that default-exports a SceneDef.
// It imports nothing: everything it needs arrives through `ctx`.

export type Vec3 = [number, number, number];

export interface ParamDef {
  label: string;
  min: number;
  max: number;
  value: number;
  step?: number;
  unit?: string;
  /** Show as an on/off switch instead of a slider (min 0, max 1; f.params[key] is 0 or 1). */
  toggle?: boolean;
}

export interface CameraPose {
  pos: Vec3;
  target: Vec3;
}

export interface StepDef {
  title: string;
  /** One or two sentences a teacher could read aloud. Shown as an optional caption. */
  caption?: string;
  /** Seconds the transition into this step takes at 1× speed. Default 2. */
  duration?: number;
  /** 3D only: where the camera glides to when this step starts. */
  camera?: CameraPose;
}

export interface SceneDef<Ctx = any, State = any> {
  title: string;
  kind: '3d' | '2d';
  /** Optional teacher-controlled sliders. Values arrive as f.params[key]. */
  params?: Record<string, ParamDef>;
  steps: StepDef[];
  setup(ctx: Ctx): State | Promise<State>;
  /** Called every frame. Must be a pure function of f (+ state built in setup). */
  update(ctx: Ctx, state: State, f: Frame): void;
}

export type Easing = 'linear' | 'in' | 'out' | 'inOut' | ((t: number) => number);
export type TrackValue = number | number[];

export interface Frame {
  /** Current step index (0-based). */
  step: number;
  /** Raw progress through the transition into the current step, 0..1. */
  t: number;
  /** Eased progress (inOut cubic). */
  e: number;
  /** Ambient clock in seconds. Advances only while playing. Use for continuous motion. */
  time: number;
  /**
   * Clock seconds elapsed since the previous frame (0 when paused or snapshotting).
   * Only for cosmetic motion whose speed changes between steps (a wheel that slows,
   * stops and reverses): `state.angle += omega * f.dt`. Never encode lesson content this way.
   */
  dt: number;
  params: Record<string, number>;
  stepCount: number;
  /**
   * Per-step keyframes: values[i] is the value once step i has finished.
   * While step i plays, the value moves from values[i-1] to values[i].
   */
  track<T extends TrackValue>(values: T[], ease?: Easing): T;
  /** 0..1 visibility for something shown only in the listed steps (fades in/out over the first ~0.9 s of a step). */
  visible(steps: number[]): number;
  /** 0 before step i, eased progress during step i, 1 after step i. */
  phase(i: number, ease?: Easing): number;
}

export interface PlayerSnapshot {
  step: number;
  t: number;
  time: number;
  playing: boolean;
  speed: number;
  params: Record<string, number>;
  /** Narration (scenes/<id>/voice): playing each step's line when the step starts. */
  voice?: boolean;
  /** Story mode: move on by itself once a step's animation and narration have finished. */
  auto?: boolean;
}
