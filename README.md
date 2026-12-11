# Concept Renderer

Teachers drop in a module PDF, or describe a topic. An AI assistant plans the lesson and generates **interactive scenes the teacher controls live in class**: 3D mechanisms, animated cross-sections, flow diagrams and simulations with sliders. The teacher stays the explainer; the scene is the blackboard.

## Run it

```bash
npm install
npm run dev            # → http://localhost:5317
```

Requirements: Node 20+ and the **Claude Code CLI**, installed and logged in (`claude` on PATH). The MVP uses your own Claude subscription through the CLI. Set `CLAUDE_BIN` if the executable can't be found. Optional settings: `CR_PORT` (default 5317), `CR_PARALLEL` (concurrent AI jobs, default 2), `CR_MODEL` (e.g. `opus`).

The app only answers on the computer it runs on (it has no login), so other devices on the network can't open it.

The site has two pages. **Home** is where you start a lesson from a PDF or a topic. **Library** holds every finished scene, by subject and topic, numbered in the order to teach it: pick a scene, or *Teach this topic* to run the whole topic. The order lives in `src/app/catalogue.ts`; scenes from your own lessons file themselves under *Your lessons*. `start.bat` starts the app (it's registered in Server Manager as `concept-renderer`).

**Presenter keys:** `→` / `←` (or a clicker) step forward and back and move between items · `space` play/pause · `V` narration on/off · `A` story mode (moves on by itself after each line) · `L` labels · `P` pen · `C` clear pen · `R` reset 3D view · `F` full screen · `Esc` exit.

**Narration** uses Kokoro, a local text-to-speech model that is *not* installed by this project: `tools/voice.mjs` runs an existing install (by default the one in `D:\code_files\control computer`; set `CR_KOKORO_PY` and `CR_KOKORO_MODELS` to use another).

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

1. **PDF in.** pdf.js renders every page to PNG and extracts its text *in the browser*, then uploads both to `lessons/<id>/`.
2. **Plan.** The server runs Claude Code headless with `skills/lesson-map.md`. Claude reads the text, looks at diagram-heavy pages, and writes `map.json`: one topic per idea, each with a format (`3d`, `2d`, `flow`, `sim`, `slide`), a reason, and planned steps. The teacher edits the map.
3. **Generate.** For each topic, Claude writes `scenes/<id>/scene.js` against the scene contract (`skills/scene-authoring.md` plus one guide per format). It then **verifies its own work**: `tools/snap.mjs` renders every step in headless Chrome, Claude looks at the PNGs and fixes problems, and repeats.
4. **Refine.** The teacher types "slow it down", "add a reverse step", and so on. The same Claude session is resumed with the request.
5. **Present.** `player.html` loads the scene in an iframe. The scene is a pure function of *(step, time, sliders)*, so it can be stepped, reversed, scrubbed and screenshotted deterministically.

**Sandboxing of AI jobs:** each job may write only inside its own `scenes/<id>/` (or `lessons/<id>/map.json`) and may run only `node tools/snap.mjs <id>`, `node tools/record.mjs <id>` and `node tools/voice.mjs <id>`. It runs with `--setting-sources project --permission-mode dontAsk`, so your personal Claude settings can't widen that.

### The scene runtime (`src/runtime/`)
- `player.ts`: playback state, the postMessage bridge to the app, and the `window.__player` API for snapshots.
- `engine3d.ts`: three.js r187 **WebGPU** renderer (falls back to WebGL2), studio environment lighting, soft shadows, GTAO ambient occlusion and outline highlighting via `RenderPipeline`, and camera-controls glides between steps.
- `kit3d.ts`: the construction kit AI scenes use: involute gears, turned parts with **section cuts** and hatched caps, extrusions, springs, pipes, force arrows, flow particles, and an engineering material library.
- `engine2d.ts`: a 1600×900 SVG runtime with hatching, metal gradients, springs, callouts, particle flows, plots, and **ELK auto-laid-out flowcharts**.
- `hud.ts`: live KaTeX formulas and readouts. `labels.ts`: crisp HTML labels with leader lines.

### Reference scenes (`scenes/`)
Hand-built to set the quality bar. The guides point Claude at them.
| scene | format | shows |
|---|---|---|
| `drum-brake` | 3D | leading/trailing shoes, Ft = μN, rotation reversal |
| `master-cylinder` | 2D | compensating port, cup seal, p = F/A |
| `hydraulic-brake-flow` | flow | pedal → booster → MC → valves → wheels |
| `weight-transfer` | sim | slide equations for front/rear/all-wheel braking on a slope |
| `abs-emergency` | 3D, narrated | panic stop on a wet street without ABS: wheels lock, car slides, can't steer (CC0 car and pedestrian models, braking physics) |
| `abs-grip` | sim, narrated | tyre grip against slip (Burckhardt model), sideways grip, the ABS zone |
| `abs-inside` | 3D, narrated | X-ray: drivetrain, hydraulic brakes, wheel-speed sensors, control unit, valve block; release–hold–apply |
| `abs-replay` | 3D, narrated | the same stop with ABS: steers around, stops in 13 m vs 20 m |
| `diff-corner`, `diff-idea`, `diff-inside`, `diff-replay` | 3D, narrated | the differential: solid axle skids in a corner; a gear between two bars bent into rings; a detailed bevel-gear differential opened, taken apart and run; the ice weakness and the lock |
| `cell-sizes`, `cell-amoeba`, `cell-bacterium`, `cell-plant`, `cell-human`, `cell-kinds` | 3D, narrated | cells from an amoeba to you, built to look like real microscope images; includes a real human cell (electron-microscope scan), the real flagellar motor and a real neuron — credits in `assets/cell/CREDITS.md` |
| `easy-size`, `easy-amoeba`, `easy-bacteria`, `easy-plant`, `easy-animal`, `easy-body` | 3D, narrated | the school version of the cells lesson: simple clay-style models, big labels, quizzes; a switch adds high-school detail |
| `heart-3d` | 3D | real CT-scanned heart, body circulation, blood filling the ventricles |

## Developer tools
```bash
npm run typecheck
node tools/snap.mjs <sceneId> [--mid] [--params]   # render every step to scenes/<id>/snaps/
node tools/e2e.mjs                                  # UI smoke test (no AI)
node tools/e2e-pdf.mjs <file.pdf> ["note"]          # full PDF → plan test (uses Claude)
node tools/make-showcase.mjs                        # generate the 8-scene cross-subject showcase (uses Claude)
node tools/voice.mjs <sceneId> [voice] [speed]      # narration clips from scenes/<id>/narration.json (Kokoro)
node tools/video.mjs <sceneId> [secondsPerStep]      # record real playback to scenes/<id>/snaps/playback.webm
```

Model assets live in `assets/` with their licences (Kenney Car Kit and Quaternius Universal Animation Library, both CC0; NIH 3D heart, CC0). `tools/blender/` holds the Blender scripts that prepared them (mesh decimation, animation trimming).

## Swapping to the Claude API later
Only `server/claude.mjs` talks to Claude. Replace `runClaude()` with an Agent SDK or Messages API implementation that provides the same tools (Read/Write/Edit scoped to the scene folder, plus the snapshot command). Prompts (`server/prompts.mjs`) and skills (`skills/`) stay as they are.

## Known limits (MVP)
- Organic models (heart, lungs) aren't code-generatable at good quality. They need a base-model library.
- Fonts load from Google Fonts, so fully offline classrooms need them bundled.
- Scenes run in an iframe without a separate origin. That's fine on a teacher's own machine, but give scenes their own origin before hosting for others.
