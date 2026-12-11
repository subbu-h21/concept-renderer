# Scene authoring — the contract, the quality bar, the verification loop

A **scene** is one interactive teaching visual. A teacher projects it in class and drives it while talking: next/previous step, play/pause, scrub, sliders, labels on/off, free camera orbit (3D). Your scene must make the teacher look brilliant: correct, clear, beautiful, calm.

## The contract

A scene is a single file `scenes/<id>/scene.js`, an ES module that **imports nothing** and default-exports:

```js
export default {
  title: 'Short title the class sees',
  kind: '3d',            // '3d' (three.js) or '2d' (SVG 1600×900). flow & sim scenes are kind '2d' (or '3d' if truly spatial)
  params: {              // optional sliders → f.params.mu etc.
    mu: { label: 'Friction coefficient μ', min: 0.2, max: 0.5, step: 0.01, value: 0.35, unit: '' },
    tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true }, // on/off switch
  },
  steps: [               // what "next" walks through. 3–7 steps.
    { title: 'Brake released', caption: 'One or two sentences the teacher could read aloud.', duration: 2,
      camera: { pos: [x, y, z], target: [x, y, z] } },   // camera: 3D only, optional
  ],
  setup(ctx) { /* build everything ONCE; return a state object */ },
  update(ctx, state, f) { /* called every frame: pose everything from f */ },
};
```

`setup` may be `async` (needed for `ctx.flowchart`). It runs once. Create all objects there; never create objects in `update`.

### The frame `f` — everything is a function of it

| field | meaning |
|---|---|
| `f.step` | current step index (0-based) |
| `f.t` / `f.e` | progress 0→1 of the transition *into* the current step (`e` is eased) |
| `f.track([v0, v1, v2, ...])` | **the workhorse.** `values[i]` = the value once step *i* is reached. While step *i* plays, it moves smoothly from `values[i-1]` to `values[i]`. Works with numbers and arrays (`[x,y,z]`). One entry per step. |
| `f.visible([1,2])` | 0..1 opacity for something shown only in those steps (fades in/out) |
| `f.phase(i)` | 0 before step i, eased 0→1 during it, 1 after |
| `f.time` | ambient clock (s), advances only while playing — for continuous motion: spinning, flowing particles, pulsing |
| `f.dt` | clock seconds since last frame — only for cosmetic motion whose speed changes between steps: `state.angle += omega * f.dt` |
| `f.params` | current slider values |

**Rule: pose everything from `f` in `update`.** The teacher can jump to any step, go backwards and scrub; the screenshot checker renders steps out of order. If a position depends on history (other than cosmetic spin via `f.dt`), it is a bug. Use `f.track` for anything that changes between steps.

### Shared helpers on `ctx` (both kinds)
- `ctx.hud` — panel at top-right for formulas and live numbers. Call every frame (it only redraws on change):
  - `ctx.hud.math(id, '\\dfrac{F_e h}{a - \\mu c}')` (KaTeX)
  - `ctx.hud.value(id, 'Label, may contain inline $TeX$', number, 'unit', digits)`
  - `ctx.hud.note(id, 'text')`, `ctx.hud.remove(id)`, `ctx.hud.clear()`
  Show HUD content only in the steps where it matters; `clear()` otherwise.
- `ctx.theme` — the colour language. **Use it; don't invent colours for meanings:**
  `flow` #4fc3ff fluid/air/signal · `force` #ff5d5d forces, pressure, heat · `accent` #ffb547 "look here", highlights, motion · `ok` #5ee39b results/equilibrium · `violet` #b392ff secondary quantities (normal forces, reactions) · `ink` / `inkDim` text · `section` hatched cut material.

### Narration (optional, for story scenes)
Write `scenes/<id>/narration.json` — `{ "steps": ["line for step 1", "line for step 2", …] }` (one entry per step, `""` for a silent step) — then run `node tools/voice.mjs <id>`. It makes one voice clip per step with a local voice (Kokoro) and prints each clip's length. Set each step's `duration` to about its clip length so the motion and the words end together. The player speaks each step's line when the step starts (the teacher can mute it), and in *story mode* moves on by itself once the line and the animation have finished.
Write lines to be **spoken**: short sentences, no symbols or abbreviations the voice would mangle ("A B S", "fifty kilometres an hour", not "ABS", "50 km/h").

### Story time and slow motion
For an event that takes 2 s in reality but needs 12 s of explaining (a car skidding), compute the physics once in `setup`, then map each step's progress to story time: `T = T_start + (T_end - T_start) * f.t`, and look the state up at `T`. Tell the class it is slowed down (`ctx.hud.note('slow', 'Slow motion ×6')`). Never fake the outcome: distances and times must come from the model.

Format-specific APIs: `skills/scene-3d.md`, `skills/scene-2d.md`, `skills/scene-flow.md`, `skills/scene-sim.md`. Each points to a **reference scene — read it before writing yours**; it shows the expected level of care.

## The quality bar

1. **Correct before pretty.** Directions of rotation, force arrows, which port is open, sign conventions, formula symbols — must match the source material and real engineering. If the source has a typo in a formula, use the correct physics and say so in notes.md.
2. **One idea per step.** Each step changes one thing and its caption names it. The first step is an overview with the main parts labelled.
3. **Motion is the point.** Show the transition (piston moving, shoes pivoting, fluid flowing), not just before/after. Use `f.track` with sensible durations (1.2–3 s).
4. **Label sparingly.** Label parts in the overview step; later steps label only what the step is about (`steps: [...]` option). Labels must not overlap each other or important geometry — check the screenshots.
5. **Exaggerate small things honestly.** Clearances, deflections and pitch angles may be exaggerated for visibility; say so in the caption or notes.
6. **Readable from the back of a classroom.** Big shapes, strong contrast, text ≥ 20px in 2D, no clutter. Leave the top-right corner free when using the HUD.
7. **Calm.** Continuous motion (spinning, particle flow) should be steady and not distracting.
8. **No external resources.** No fetch, no images, no fonts, no imports. Everything is built from the kit, plus the vetted models in `assets/` loaded with `kit.loadModel` / `kit.loadGeometry` (see scene-3d.md).
9. **The look must suit the subject.** Machines look machined: straight edges, hatching, metal. Living things look alive: smooth curves, soft shading, gradients, cells. A teacher compares your scene with the best textbook or YouTube illustration of the topic. If yours looks crude next to that (blocky organs, rectangles for organic forms, particles standing in for a liquid or a gas, flat fills), it is not done, however correct the labels are. Judge the screenshots for **beauty**, not just correctness.

## Verification loop (mandatory)

After writing the scene, run:

```
node tools/snap.mjs <sceneId>            # one PNG per step
node tools/snap.mjs <sceneId> --mid      # also mid-transition frames (use for motion-heavy scenes)
node tools/snap.mjs <sceneId> --params   # also sliders at min/max (use for sims)
```

It prints the PNG paths and any runtime errors. **Read every PNG.** For each one ask:
- Did it render at all? Any errors? (fix those first — the error text includes file:line)
- Is the physics/engineering right in this frame? Directions, states, values?
- Is the subject framed well (not cut off, not tiny, not hidden behind something)?
- Would this hold up next to a good textbook illustration of the same thing? Does it have the right visual language (see quality bar #9)?
- Do labels overlap each other or the subject? Is anything unreadable?
- Does this step visibly differ from the previous one in the way the caption says?

Fix and re-run until clean (max 4 rounds). Then write `scenes/<id>/notes.md` for the teacher: one line per step — what it shows + a question to ask the class — plus anything you simplified or exaggerated.
