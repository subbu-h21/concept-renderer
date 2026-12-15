// Sound effects synthesised live with Web Audio (no audio files). A scene sets each voice's level every
// frame from its state (`ctx.sound.skid('rl').set(level, pitch, pan)`); voices not set in a frame fall
// silent, so sound follows the scene exactly when the teacher steps, scrubs or pauses.
// The player switches everything on/off with narration (V) and while paused or snapshotting, except while the
// teacher is dragging something (ctx.draggable): then sound is on, because it answers their own hand.

export interface SoundVoice {
  /** level 0..1 (loudness), pitch ~0.5..1.5 (1 = normal), pan -1 (left) .. 1 (right). */
  set(level: number, pitch?: number, pan?: number): void;
}

export interface Sound {
  /** Tyre skid / squeal: hiss of rubber sliding plus a tonal squeal. One voice per id. */
  skid(id: string): SoundVoice;
  /**
   * Gear teeth meshing: one metallic tick per tooth that passes. set(level, rate, pan): `rate` is teeth per second
   * (from the real speed of the parts; 0 = silent). Use one voice per meshing contact.
   */
  gear(id: string): SoundVoice;
  /** Metal parts sliding: a low rumble. set(level, pitch, pan): level from the speed of the sliding part. */
  slide(id: string): SoundVoice;
}

type Voice = { out: GainNode; pan: StereoPannerNode; squeal: OscillatorNode; filters: BiquadFilterNode[]; touched: boolean };
type TickVoice = { out: GainNode; pan: StereoPannerNode; phase: number; last: number; touched: boolean };
type SlideVoice = { out: GainNode; pan: StereoPannerNode; filter: BiquadFilterNode; touched: boolean };

class SoundEngine implements Sound {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private voices = new Map<string, Voice>();
  private ticks = new Map<string, TickVoice>();
  private slides = new Map<string, SlideVoice>();
  private tick: AudioBuffer | null = null;
  private narr = false;
  private hand = false;
  private on = false;

  /** Turned on by the player when narration is on, playing, and not snapshotting. */
  setEnabled(on: boolean) {
    this.narr = on;
    this.apply();
  }

  /** On while the teacher is dragging an object (called from the pointer events, so audio may start). */
  setHand(on: boolean) {
    this.hand = on;
    this.apply();
  }

  private apply() {
    const on = this.narr || this.hand;
    this.on = on;
    if (on) this.init();
    if (!this.ac || !this.master) return;
    if (on && this.ac.state === 'suspended') void this.ac.resume().catch(() => {});
    // when a drag ends, let the last ticks ring out before fading
    this.master.gain.setTargetAtTime(on ? 0.32 : 0, this.ac.currentTime + (on ? 0 : 0.15), on ? 0.04 : 0.12);
  }

  private init() {
    if (this.ac) return;
    try {
      this.ac = new AudioContext();
    } catch {
      return;
    }
    this.master = this.ac.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ac.destination);
    // 2 s of white noise, looped
    const len = this.ac.sampleRate * 2;
    this.noise = this.ac.createBuffer(1, len, this.ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // one gear-tooth tick: a sharp transient and a short metallic ring (a few damped partials), 40 ms
    const tl = Math.round(this.ac.sampleRate * 0.04);
    this.tick = this.ac.createBuffer(1, tl, this.ac.sampleRate);
    const td = this.tick.getChannelData(0);
    const sr = this.ac.sampleRate;
    for (let i = 0; i < tl; i++) {
      const t = i / sr;
      const ring = 0.5 * Math.sin(2 * Math.PI * 2350 * t) * Math.exp(-t * 160) + 0.32 * Math.sin(2 * Math.PI * 3720 * t) * Math.exp(-t * 210) + 0.22 * Math.sin(2 * Math.PI * 5600 * t) * Math.exp(-t * 280);
      const click = (Math.random() * 2 - 1) * Math.exp(-t * 1400);
      td[i] = 0.8 * ring + 0.6 * click;
    }
  }

  private outChain() {
    const ac = this.ac!;
    const out = ac.createGain();
    out.gain.value = 0;
    const pan = ac.createStereoPanner();
    out.connect(pan).connect(this.master!);
    return { out, pan };
  }

  gear(id: string): SoundVoice {
    return {
      set: (level, rate = 0, panV = 0) => {
        if (!this.on || !this.ac || !this.tick) return;
        let v = this.ticks.get(id);
        if (!v) {
          v = { ...this.outChain(), phase: 0, last: this.ac.currentTime, touched: false };
          this.ticks.set(id, v);
        }
        v.touched = true;
        const ac = this.ac;
        const now = ac.currentTime;
        const dt = Math.min(Math.max(now - v.last, 0), 0.1);
        v.last = now;
        v.out.gain.setTargetAtTime(Math.min(Math.max(level, 0), 1), now, 0.01);
        v.pan.pan.setTargetAtTime(Math.min(Math.max(panV, -1), 1), now, 0.05);
        const r = Math.min(Math.max(rate, 0), 90);
        if (r < 0.05 || level <= 0) return;
        // schedule one tick each time a whole tooth has passed, slightly ahead so timing is even
        const from = v.phase;
        v.phase += r * dt;
        for (let k = Math.floor(from) + 1; k <= v.phase; k++) {
          const at = now + 0.03 + ((k - from) / (v.phase - from || 1)) * dt;
          const src = ac.createBufferSource();
          src.buffer = this.tick;
          src.playbackRate.value = 0.94 + 0.12 * ((k * 0.618) % 1); // tiny variation, so it doesn't sound like a clock
          const g = ac.createGain();
          g.gain.value = 0.85 + 0.3 * ((k * 0.383) % 1);
          src.connect(g).connect(v.out);
          src.start(at);
        }
      },
    };
  }

  slide(id: string): SoundVoice {
    return {
      set: (level, pitch = 1, panV = 0) => {
        if (!this.on || !this.ac || !this.noise) return;
        let v = this.slides.get(id);
        if (!v) {
          const chain = this.outChain();
          const src = this.ac.createBufferSource();
          src.buffer = this.noise;
          src.loop = true;
          const filter = this.ac.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 420;
          filter.Q.value = 0.9;
          const g = this.ac.createGain();
          g.gain.value = 0.7;
          src.connect(filter).connect(g).connect(chain.out);
          src.start();
          v = { ...chain, filter, touched: false };
          this.slides.set(id, v);
        }
        v.touched = true;
        const t = this.ac.currentTime;
        v.out.gain.setTargetAtTime(Math.min(Math.max(level, 0), 1), t, 0.04);
        v.filter.frequency.setTargetAtTime(420 * pitch, t, 0.06);
        v.pan.pan.setTargetAtTime(Math.min(Math.max(panV, -1), 1), t, 0.05);
      },
    };
  }

  private make(): Voice | null {
    const ac = this.ac;
    if (!ac || !this.master || !this.noise) return null;
    const out = ac.createGain();
    out.gain.value = 0;
    const pan = ac.createStereoPanner();
    out.connect(pan).connect(this.master);
    // rubber hiss: band-passed noise
    const src = ac.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const hissF = ac.createBiquadFilter();
    hissF.type = 'bandpass';
    hissF.frequency.value = 1500;
    hissF.Q.value = 1.4;
    const hissG = ac.createGain();
    hissG.gain.value = 0.55;
    src.connect(hissF).connect(hissG).connect(out);
    src.start();
    // squeal: a wavering tone with a resonance, like a tyre on a smooth road
    const squeal = ac.createOscillator();
    squeal.type = 'sawtooth';
    squeal.frequency.value = 720;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 6.5;
    const lfoG = ac.createGain();
    lfoG.gain.value = 22;
    lfo.connect(lfoG).connect(squeal.frequency);
    const sqF = ac.createBiquadFilter();
    sqF.type = 'bandpass';
    sqF.frequency.value = 1450;
    sqF.Q.value = 7;
    const sqG = ac.createGain();
    sqG.gain.value = 0.5;
    squeal.connect(sqF).connect(sqG).connect(out);
    squeal.start();
    lfo.start();
    return { out, pan, squeal, filters: [hissF, sqF], touched: false };
  }

  skid(id: string): SoundVoice {
    return {
      set: (level, pitch = 1, panV = 0) => {
        if (!this.on || !this.ac) return;
        let v = this.voices.get(id);
        if (!v) {
          const made = this.make();
          if (!made) return;
          v = made;
          this.voices.set(id, v);
        }
        v.touched = true;
        const t = this.ac.currentTime;
        v.out.gain.setTargetAtTime(Math.min(Math.max(level, 0), 1), t, 0.025);
        v.squeal.frequency.setTargetAtTime(720 * pitch, t, 0.05);
        v.filters[0].frequency.setTargetAtTime(1500 * pitch, t, 0.05);
        v.filters[1].frequency.setTargetAtTime(1450 * pitch, t, 0.05);
        v.pan.pan.setTargetAtTime(Math.min(Math.max(panV, -1), 1), t, 0.05);
      },
    };
  }

  /** For tests: whether sound is on, and each voice's current loudness. */
  state() {
    const all = [...this.voices, ...this.ticks, ...this.slides] as [string, { out: GainNode }][];
    return { on: this.on, running: this.ac?.state === 'running', levels: Object.fromEntries(all.map(([k, v]) => [k, +v.out.gain.value.toFixed(3)])), ticks: Object.fromEntries([...this.ticks].map(([k, v]) => [k, Math.floor(v.phase)])) };
  }

  /** Around each frame's update: voices the scene didn't set this frame go quiet. */
  beginFrame() {
    for (const v of this.voices.values()) v.touched = false;
    for (const v of this.ticks.values()) v.touched = false;
    for (const v of this.slides.values()) v.touched = false;
  }
  endFrame() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    for (const v of [...this.voices.values(), ...this.ticks.values(), ...this.slides.values()]) if (!v.touched) v.out.gain.setTargetAtTime(0, t, 0.04);
    if (this.ac) for (const v of this.ticks.values()) if (!v.touched) v.last = t;
  }
}

export const sound = new SoundEngine();
(globalThis as any).__sound = sound; // (inspected by tests)
