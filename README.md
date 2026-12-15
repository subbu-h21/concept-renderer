<h1 align="center">Concept Renderer</h1>

<p align="center">
  <b>Interactive lessons that a teacher drives live in class.</b><br>
  3D machines you can turn over, experiments you can run, simulations with sliders, each one narrated and built step by step.<br>
  51 ready-made lessons in physics, maths, biology, chemistry and engineering, and an AI assistant that turns a syllabus PDF into new ones.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-1b1b19?style=flat-square" alt="MIT licence"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A5%2022-1b1b19?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node 22 or newer">
  <img src="https://img.shields.io/badge/three.js-r187%20WebGPU-1b1b19?style=flat-square&logo=threedotjs&logoColor=white" alt="three.js r187 WebGPU">
  <img src="https://img.shields.io/badge/React-19-1b1b19?style=flat-square&logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/runs-locally%2C%20offline%20voice-1b1b19?style=flat-square" alt="Runs locally">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#see-it-move">See it move</a> ·
  <a href="#the-lesson-library">Library</a> ·
  <a href="#teaching-with-it">Teaching with it</a> ·
  <a href="#make-new-lessons-with-ai">Make new lessons</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#write-your-own-scene">Write a scene</a> ·
  <a href="#licence-and-credits">Credits</a>
</p>

<p align="center">
  <img src="docs/media/hero.gif" width="860" alt="Four lessons playing: a cut-open petrol engine firing, a magnet pushed into a coil swinging a meter needle, a Galton board piling balls into a bell curve, and a car steering round a pedestrian with ABS.">
</p>

---

## Why

A video makes the teacher follow someone else's script. Concept Renderer is a **blackboard that moves**. Every lesson is a set of steps the teacher controls: next, back, pause, scrub, change a slider, drag a part, turn the model round. The explaining stays with the teacher, and the scene does what chalk can't.

- **Real 3D you can turn over.** Engines cut open, gearboxes taken apart, a real CT-scanned heart, a real electron-microscope scan of a human cell.
- **Experiments, not pictures.** Push a magnet into a coil yourself and watch the meter kick. Roll dice a thousand times. Play Monty Hall.
- **The physics is computed, not drawn.** Needles, swing angles, voltages, stopping distances and probabilities all come from the real equations with real values.
- **One lesson, two audiences.** A *Show the numbers* switch adds the formulas and live values on top of the plain story, so the same scene works for Class 10 and for engineering.
- **Narrated, offline.** Every step has a short spoken line made with a local voice model. Nothing leaves the computer.
- **Question first.** The maths lessons open with a question the class guesses, and the picture answers it before any formula appears.

## Quick start

```bash
git clone https://github.com/subbu-h21/concept-renderer.git
cd concept-renderer
npm install
npm run dev            # then open http://localhost:5317
```

On Windows you can also double-click `start.bat`. Open **Library**, pick a topic and press **Teach this topic**.

| you need | for | notes |
|---|---|---|
| **Node.js 22+** | everything | |
| **Chrome or Edge** (recent) | viewing lessons | 3D uses WebGPU and falls back to WebGL2. On laptops with two graphics chips, set the browser to *High performance* in Windows graphics settings. |
| **Claude Code CLI**, logged in | making *new* lessons from a PDF or topic | not needed to use the 51 ready-made lessons. Set `CLAUDE_BIN` if `claude` isn't on PATH. |
| Python + Kokoro (optional) | narrating *new* scenes | the shipped lessons already include their voice; see [Narration](#narration) |
| `npx playwright install chromium` (optional) | the snapshot and test tools | only if Chrome isn't installed |

The app only answers on the computer it runs on (it has no login), so other devices on the network can't open it. Optional settings: `CR_PORT` (default 5317), `CR_PARALLEL` (AI jobs at once, default 2), `CR_MODEL` (e.g. `opus`).

## See it move

Click any picture to watch that step **with its narration** (MP4).

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/induction.mp4"><img src="docs/media/induction.gif" alt="A bar magnet pushed slowly into a coil, then pulled out quickly; the meter needle kicks a little, then hard the other way."></a><br>
      <b>Moving a magnet makes a current.</b> Slowly gives a small kick, quickly a big one. In class you can grab the magnet and do it yourself.
    </td>
    <td width="50%" valign="top">
      <a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/engine.mp4"><img src="docs/media/engine.gif" alt="A four-stroke petrol engine cut open: piston, valves, spark, burning gas and exhaust."></a><br>
      <b>Four-stroke engine, cut open.</b> Injector, spark, burning gas and exhaust, with a glass front so it still looks whole from the side.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/galton.mp4"><img src="docs/media/galton.gif" alt="Balls bouncing through rows of pegs and piling into a bell-shaped curve."></a><br>
      <b>The Galton board.</b> Every path is a string of coin flips; the pile grows into the binomial and then the bell curve.
    </td>
    <td width="50%" valign="top">
      <a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/abs.mp4"><img src="docs/media/abs.gif" alt="A car braking hard on a wet street with ABS, steering round a pedestrian."></a><br>
      <b>Anti-lock brakes.</b> The same emergency stop as before, now with ABS: the wheels keep turning and the car can steer.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/bayes.mp4"><img src="docs/media/bayes.gif" alt="Two thousand dots; the people who tested positive gather in a box, and only 19 of 118 are red."></a><br>
      <b>You tested positive: how worried should you be?</b> Bayes' theorem with 2000 people instead of a formula: about 16%.
    </td>
    <td width="50%" valign="top">
      <a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/generator.mp4"><img src="docs/media/generator.gif" alt="A coil turning between magnet poles, a bulb glowing and an oscilloscope drawing a sine wave."></a><br>
      <b>The AC generator.</b> A motor run backwards, with a live oscilloscope. Swap in a split ring and the wave becomes DC.
    </td>
  </tr>
</table>

<details>
<summary><b>More: iron filings, the DC motor, the differential, a real human cell, a real heart, and more</b></summary>
<br>
<table>
  <tr>
    <td width="33%" valign="top"><a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/oersted.mp4"><img src="docs/media/oersted.jpg" alt="Iron filings lining up in circles round a wire carrying a current."></a><br><b>A current makes a magnetic field</b></td>
    <td width="33%" valign="top"><a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/motor.mp4"><img src="docs/media/motor.jpg" alt="DC motor with electrons flowing round the coil and the split-ring commutator."></a><br><b>DC motor and the commutator</b></td>
    <td width="33%" valign="top"><a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/diff.mp4"><img src="docs/media/diff.jpg" alt="A bevel-gear differential with the planet gears turning in a corner."></a><br><b>Inside the differential</b></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/cell.mp4"><img src="docs/media/cell.jpg" alt="A real human cell from an electron-microscope scan, cut open."></a><br><b>A real human cell, opened</b></td>
    <td width="33%" valign="top"><a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/heart.mp4"><img src="docs/media/heart.jpg" alt="A CT-scanned heart cut open with blood filling the chambers."></a><br><b>A real heart, CT-scanned</b></td>
    <td width="33%" valign="top"><a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/size.mp4"><img src="docs/media/size.jpg" alt="Zooming into one millimetre of a ruler to find an amoeba at its true size."></a><br><b>How small is a cell? (school)</b></td>
  </tr>
  <tr>
    <td width="33%" valign="top"><a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/teams.mp4"><img src="docs/media/teams.jpg" alt="60 ordered lists of three players falling into 10 bundles of 6."></a><br><b>Picking a team: why ⁿCᵣ divides by r!</b></td>
    <td width="33%" valign="top"><a href="https://github.com/subbu-h21/concept-renderer/releases/download/demo-videos/dice.mp4"><img src="docs/media/dice.jpg" alt="Thirty-six coloured squares for two dice piled into a triangle with 7 on top."></a><br><b>Coins and dice: why 7?</b></td>
    <td width="33%" valign="top"><img src="docs/media/monty.jpg" alt="Three doors, a goat behind the one the host opened: stay or switch?"><br><b>Stay or switch? Monty Hall</b>, with a game to play</td>
  </tr>
</table>
</details>

## The lesson library

Every lesson is a numbered topic in the **Library**, in the order to teach it. *Teach this topic* runs the whole topic in the presenter.

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/media/home.jpg" alt="Home page: drop a module PDF or describe a topic, and the assistant plans the lesson."><br><b>Home</b>: start a new lesson from a PDF or a topic</td>
    <td width="50%" valign="top"><img src="docs/media/library.jpg" alt="Library page: subjects on the left, the electricity and magnetism topic with six numbered scenes."><br><b>Library</b>: subjects, topics, scenes in teaching order</td>
  </tr>
</table>


| subject | topics (scenes) | level |
|---|---|---|
| **Physics** | Electricity and magnetism: Oersted's compasses and iron filings, the force on a current, the DC motor, Faraday's induction, the generator, the transformer (6) · Projectile motion (1) | Class 10 to 12 |
| **Mathematics** | Permutations and combinations: outfits, seating, teams, grid paths (4) · Probability and statistics: dice, the medical test, Monty Hall, shared birthdays, the Galton board (5) · From the unit circle to waves (1) | Class 11 to 12, JEE |
| **Biology** | Cells: the basics, school version with quizzes (6) · Cells in detail, from real microscope data (6) · Heart and lungs, including a CT-scanned heart (3) | Class 5 to 12 |
| **Automotive** | Engine (1) · Planetary gears (1) · The differential, as a four-part story (4) · Brakes: stopping distance, weight transfer, drum, disc, hydraulics, master cylinder (6) · Anti-lock brakes, as a story (5) | School to engineering |
| **Chemistry** | Shapes of molecules (VSEPR) (1) | Class 11 |
| **Mechanical** | Shear force and bending moment (1) | Undergraduate |

Scenes generated from your own PDFs appear under *Your lessons*.

## Teaching with it

The presenter is made for a projector and a clicker.

| key | does |
|---|---|
| `→` `←` (or a clicker) | next / previous step, and on to the next scene |
| `space` | play / pause |
| `V` | narration on or off |
| `A` | story mode: moves on by itself after each line |
| `L` | labels on or off |
| `P` / `C` | pen to draw on the scene / clear it |
| `R` | reset the 3D view |
| `F` | full screen |
| `Esc` | leave the presenter |

Drag to turn a 3D model round and scroll to zoom. Some scenes have parts you can grab (the magnet in the induction lesson, the push handle in the differential) and buttons for the class (Roll 100, Shuffle, Play again). Each scene's `notes.md` gives the teacher one line per step, a question to ask, and what was simplified.

## Make new lessons with AI

Drop in a module PDF, or type a topic. With the Claude Code CLI installed and logged in:

1. **Plan.** Claude reads the PDF (text and the diagram pages) and proposes a *lesson map*: one topic per idea, each with the format that teaches it best (3D mechanism, 2D cross-section, flow diagram, simulation, or keep the original slide). You edit the map.
2. **Generate.** Claude writes each scene against the scene contract, renders every step in headless Chrome, looks at the pictures and fixes what's wrong.
3. **Refine.** Type "slow it down" or "add a step that reverses it", and the same session picks up from where it was.

It uses your own Claude subscription through the CLI, and each AI job is sandboxed to its own scene folder. Only `server/claude.mjs` talks to Claude, so swapping to the Claude API later is a one-file change.

## How it works

```
Browser (teacher app, React)                    Node server (server/)
┌──────────────────────────────┐   REST + SSE   ┌──────────────────────────────┐
│ Home, Library, Lesson editor │ ─────────────▶ │ lessons/, scenes/ storage    │
│ → Presenter                  │ ◀───────────── │ job queue (2 at a time)      │
│  └ iframe: player.html       │  live progress │  └ spawns `claude -p`        │
│     (scene runtime)          │                │     headless, sandboxed      │
└──────────────────────────────┘                └──────────────────────────────┘
```

Every scene is a **pure function of (step, time, sliders)**, so it can be stepped, reversed, scrubbed and screenshotted exactly.

| part | what it does |
|---|---|
| `src/runtime/engine3d.ts` | three.js r187 on **WebGPU** (WebGL2 fallback): studio lighting, soft shadows, ambient occlusion, outline highlights, camera glides between steps, draggable parts |
| `src/runtime/kit3d.ts` | the construction kit: involute and bevel gears, turned parts with **section cuts**, springs, pipes, force arrows, flowing particles, gas and smoke, realistic cells, classroom clay models |
| `src/runtime/engine2d.ts` | a 1600×900 SVG stage: hatching, metal gradients, organic shapes, liquids, plots, buttons, dragging and auto-laid-out flowcharts |
| `src/runtime/hud.ts`, `labels.ts`, `sound.ts` | live KaTeX formulas and readouts, labels with leader lines, synthesised sound (tyre skids, gear teeth) |
| `server/` | lesson storage, the AI job queue and the sandboxed Claude runs |
| `skills/` | the guides Claude follows to plan lessons and write scenes |

## Write your own scene

A scene is one file, `scenes/<id>/scene.js`, that imports nothing:

```js
export default {
  title: 'Force on a current',
  kind: '3d',                                   // or '2d'
  params: { current: { label: 'Current I', min: 0, max: 5, value: 3, unit: 'A' } },
  steps: [
    { title: 'The set-up', caption: 'A rod hangs between the poles…', duration: 6 },
    { title: 'Switch on', caption: 'The rod is pushed out.', duration: 8 },
  ],
  setup(ctx) { /* build everything once with ctx.kit, return state */ },
  update(ctx, state, f) { /* pose everything from f.step, f.t, f.time, f.params */ },
};
```

Read `skills/scene-authoring.md` and the guide for your format (`scene-3d.md`, `scene-2d.md`, `scene-sim.md`, `scene-flow.md`), then copy a reference scene. Check it with:

```bash
node tools/snap.mjs <id>            # renders every step to scenes/<id>/snaps/ and reports errors
node tools/frames.mjs <id> out 2,3  # film strip of steps playing in real time
```

### Narration

Narration uses [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), a local text-to-speech model. It is not an npm dependency, and the shipped lessons already include their voice clips. To narrate a new scene:

1. `pip install kokoro-onnx` (Python 3.10+).
2. Download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [kokoro-onnx releases](https://github.com/thewh1teagle/kokoro-onnx/releases) into `models/kokoro/`.
3. If Python or the models live elsewhere, create `voice.config.json`: `{ "python": "path/to/python", "models": "path/to/kokoro-folder" }` (or set `CR_KOKORO_PY` / `CR_KOKORO_MODELS`).
4. Write `scenes/<id>/narration.json` (`{ "steps": ["line for step 1", …] }`) and run `node tools/voice.mjs <id>`. It prints each clip's length; set each step's `duration` to match.

### Developer tools

```bash
npm run typecheck
node tools/e2e.mjs                         # UI test of the app (no AI)
node tools/snap.mjs <id> [--mid] [--params]
node tools/video.mjs <id> [secondsPerStep]  # record real playback to a WebM
node tools/e2e-pdf.mjs <file.pdf>           # full PDF → plan test (uses Claude)
```

## Known limits

- Organic models (heart, lungs) aren't generated well from code; they need real scanned data, as the hand-built biology lessons use.
- Fonts load from Google Fonts, so a fully offline classroom needs them bundled.
- Scenes run in an iframe without their own origin: fine on a teacher's computer, but give them their own origin before hosting for others.
- The heaviest 3D scenes (heart, cells, engine) need a reasonably recent laptop; a lighter mode for older school computers is planned.

## Licence and credits

The code, scenes, narration scripts and voice clips are released under the [MIT licence](LICENSE). The 3D assets in `assets/` keep their own licences:

| asset | source | licence |
|---|---|---|
| car (`assets/abs/car/`) | Kenney, Car Kit | CC0 |
| person (`assets/abs/person/`) | Quaternius, Universal Animation Library | CC0 |
| heart (`assets/heart-ct/`) | NIH 3D Print Exchange, 3DPX-007207 | CC0 |
| human cell, `hela_vesicles.json` | OpenOrganelle / COSEM, HHMI Janelia (`jrc_hela-2`); Heinrich et al., *Nature* 2021 | **CC BY 4.0**: credit required |
| flagellar motor | RCSB Protein Data Bank (7CGO, 8UMD, 6YKM) | CC0 |
| neuron | NeuroMorpho.Org (`Fig1b_140312-1rm6_pyr`) | **CC BY 4.0**: credit required |

Details and the changes made are in `assets/cell/CREDITS.md`. If you show or publish the cell lessons, keep those credits visible (the app's footer already shows them). Narration is generated with Kokoro (Apache 2.0). The braking lessons were built from a university course module that is not included here.

## Contributing

Issues and pull requests are welcome, especially new lessons. A new hand-built scene should follow `skills/scene-authoring.md`, pass `node tools/snap.mjs <id>` without errors, and come with a `notes.md` for the teacher.
