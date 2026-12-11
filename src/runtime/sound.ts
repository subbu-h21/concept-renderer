// Sound effects synthesised live with Web Audio (no audio files). A scene sets each voice's level every
// frame from its state (`ctx.sound.skid('rl').set(level, pitch, pan)`); voices not set in a frame fall
// silent, so sound follows the scene exactly when the teacher steps, scrubs or pauses.
// The player switches everything on/off with narration (V) and while paused or snapshotting.

export interface SoundVoice {
  /** level 0..1 (loudness), pitch ~0.5..1.5 (1 = normal), pan -1 (left) .. 1 (right). */
  set(level: number, pitch?: number, pan?: number): void;
}

export interface Sound {
  /** Tyre skid / squeal: hiss of rubber sliding plus a tonal squeal. One voice per id. */
  skid(id: string): SoundVoice;
}

type Voice = { out: GainNode; pan: StereoPannerNode; squeal: OscillatorNode; filters: BiquadFilterNode[]; touched: boolean };

class SoundEngine implements Sound {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private voices = new Map<string, Voice>();
  private on = false;

  /** Turned on by the player when narration is on, playing, and not snapshotting. */
  setEnabled(on: boolean) {
    this.on = on;
    if (on) this.init();
    if (!this.ac || !this.master) return;
    if (on && this.ac.state === 'suspended') void this.ac.resume().catch(() => {});
    this.master.gain.setTargetAtTime(on ? 0.32 : 0, this.ac.currentTime, 0.04);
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
    return { on: this.on, running: this.ac?.state === 'running', levels: Object.fromEntries([...this.voices].map(([k, v]) => [k, +v.out.gain.value.toFixed(3)])) };
  }

  /** Around each frame's update: voices the scene didn't set this frame go quiet. */
  beginFrame() {
    for (const v of this.voices.values()) v.touched = false;
  }
  endFrame() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    for (const v of this.voices.values()) if (!v.touched) v.out.gain.setTargetAtTime(0, t, 0.04);
  }
}

export const sound = new SoundEngine();
(globalThis as any).__sound = sound; // (inspected by tests)
