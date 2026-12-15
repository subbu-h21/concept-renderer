# 2D scenes (`kind: '2d'`)

SVG on a fixed **1600 × 900** canvas (16:9), scaled to fit any screen. Background, fonts and the HUD are provided. Use 2D for cross-sections, schematics, valve states, fluid paths, biological sections and circuits.

## First decide the visual language: machined or living?

| subject | look | reference scene: read it fully before writing |
|---|---|---|
| **Engineering / machines**: cylinders, valves, linkages, circuits | Precise straight edges, CAD hatching on cut material, metal gradients, particles in pipes | `scenes/master-cylinder/scene.js` |
| **Living things / natural forms**: organs, cells, plants, the eye, lungs, nephron, neurons, landforms | **No rectangles.** Smooth curved shapes (`ctx.blob`, `ctx.vessel`), soft 3D sheen (`ctx.emboss`), hollow cavities (`ctx.innerShadow`), gradients, structures that squeeze and relax (point morphing), blood or fluid as cells (`ctx.cells`) | `scenes/heart/scene.js` |

A heart built from rectangles with bead "blood" is a failure even if it is anatomically labelled correctly. Teachers judge these scenes against textbook illustrations. If you can see a sharp corner on an organ, redo it.

## Layout conventions
- Title at top-left: `ctx.text(80, 70, 'Title', { size: 40, weight: 700 })` and a subtitle at y≈112 in `theme.inkDim`. Nothing else may cross the title.
- Keep the top-right ~420×260 free if you use the HUD, and the bottom-right ~320×(60 + 60 per slider) free if the scene has `params` (the slider panel sits there). The bottom-centre strip (y > 820) is covered by the playback controls.
- Main drawing in roughly x 80–1520, y 160–840. Big: a cross-section should span 800+ px.
- A complex drawing can live in its own group with `g.setAttribute('transform', 'translate(x,y) scale(s)')` to fit the frame. Put its callouts in the same group (`parent` argument) so they move with it.
- Text ≥ 20 px. Callout text 22–26 px. Labels must never run off the canvas or cross a vessel or part; check every PNG.

## ctx (2D): basic drawing (each returns the SVG element; `parent` defaults to the root group)
- `ctx.g(parent)`: group. Move it with `g.setAttribute('transform', 'translate(x,y) rotate(a, cx, cy)')`.
- `ctx.rect(x, y, w, h, { fill, stroke, width, r, opacity })`, `ctx.circle(cx, cy, r, style)`, `ctx.line(x1,y1,x2,y2, style)`, `ctx.path(d, style)`, `ctx.poly([[x,y],…], style)`.
- `ctx.text(x, y, str, { size, weight, anchor: 'start'|'middle'|'end', fill, mono })` (vertically centred on y).
- `ctx.el(tag, attrs, parent)`: any SVG element.
- Style keys: `fill, stroke, width, opacity, dash ('6 6'), round (true → round caps)`. Any other key is set as an attribute (e.g. `filter`, `transform`).
- Engineering fills: `ctx.hatch(color)` → CAD section hatching · `ctx.metal(light, dark, vertical)` → metallic gradient.

## ctx (2D): organic toolkit
- `ctx.blob(points, style, parent)` → `{ el, set(points), points }`: smooth closed shape through `[[x,y],…]` (8–25 points). Animate by calling `set()` with morphed points.
- `ctx.spline(points, closed?, tension?)` → path data for a smooth curve (open or closed).
- `ctx.scalePts(points, s, center?)`: squeeze or grow a shape about a point (chamber contraction: `s = 1 - 0.15*k`). `ctx.lerpPts(a, b, k)`: morph shape A → B (same point count). `ctx.centroid(points)`.
- `ctx.vessel(centreLine, { width, color }, parent)` → `{ el, center, set(points) }`: a tube (blood vessel, duct, bronchus, root, nerve) with wall, darker lumen and sheen, along a smooth centre-line. `vessel.center` is the path to flow along.
- **Fluids must look like fluids, not particles.** A viewer should never have to think "these dots are blood". Use:
  - `ctx.liquid(centreLine, { width, color, light, base, gradient }, parent)` → `{ flow(distance, opacity, fill, intensity), set(points) }`: a continuous liquid body with soft surges and a gloss streak travelling through it. Use it for blood, water, sap, lymph, digestive juices, anything liquid. Draw it right after its `ctx.vessel` with `width ≈ 0.6 × vessel width`. `distance` is how far the liquid has moved in px: `f.time * 80` for steady flow, or integrate `state.d += speed * f.dt` so arteries surge with each beat. `intensity` 0..1 brightens the surges (pulse). `fill` 0..1 reveals the liquid along the path (liquid arriving). `base: false` gives currents only, for showing flow direction inside a pool that is already full (a heart chamber, a tank). `gradient: [[0,'#2f4ea8'],[1,'#c0162f']]` gives liquid that changes colour along the path (blood picking up oxygen).
  - `ctx.gas(centreLine, { color, count, size, spread }, parent)` → `{ update(f.time, speed, opacity) }`: soft drifting mist streaming along a path. Use it for O₂, CO₂, air, steam, smoke and diffusion across a membrane. Gas is never dots or labelled balls.
  - `ctx.cells(...)` exists for things that really are separate objects (individual cells under a microscope, single-file red cells squeezing through a capillary). Don't use it as a stand-in for a flowing fluid.
- `ctx.gradient([[offset, color, opacity?], …], { type: 'radial'|'linear', angle, cx, cy, r })` → fill URL. Organs and cavities should always use gradients, never flat fills.
- `ctx.emboss({ strength, blur })` → filter URL: glossy 3D sheen for tissue, organs and vessels. `ctx.innerShadow({ blur, opacity })` → filter URL: makes cavities and lumens read as hollow. `ctx.glow(color, size)` → filter URL: soft halo for highlighting a structure.
- Conventions for biology: deoxygenated blood blue (`#4a66b6` vessel walls, `#2f4ea8` liquid, `#8fb2ff` light), oxygenated red (`#c23a50` walls, `#c0162f` liquid, `#ff8c8c` light); oxygen mist `#8fe3ff`, carbon dioxide mist `#c9a7ff`, muscle as a pink-red radial gradient, valves and cartilage off-white (`#f4e7d7`).

## Animated helpers (both styles)
- `ctx.arrow(x1, y1, x2, y2, { color, width, label })` → `{ set(x1,y1,x2,y2), opacity }`: forces, motion directions.
- `ctx.dots(pathElOrD, { count, r, color })` → `{ update(f.time, speed, opacity) }`: markers moving along a path, for engineering schematics (signal, electrons in a circuit diagram, fluid in a schematic pipe). For realistic fluids use `ctx.liquid` / `ctx.gas`.
- `ctx.spring(x1, y1, x2, y2, { coils, amplitude, color, width })` → `{ set(x1,y1,x2,y2) }`: zig-zag spring that compresses.
- `ctx.callout(x, y, text, { dx, dy, steps, color }, parent)` → `{ text, opacity, moveTo(x, y) }`: label with leader line. `steps` shows it only in those steps (auto-fade). `dx < 0` puts the text to the left of the line's end (end-anchored). Call `moveTo` each frame for moving parts.
- `ctx.plot(...)` and `ctx.flowchart(...)`: see scene-sim.md and scene-flow.md.

## Interaction (let the class try it)
- `ctx.button(x, y, label, onClick, { w, color })` → `{ label, visible, enabled }`: a clickable button drawn in the scene (Roll 100, Shuffle, Play again). Keep what `onClick` changes in the scene's state and draw from that state in `update`; set `visible` from `update` so it shows only in the steps that use it.
- `ctx.drag(el, { start(x, y), move(x, y), end(x, y) })`: make an SVG element draggable; the callbacks get scene coordinates (0–1600, 0–900).
- Any SVG element can take a click listener in `setup` (`g.addEventListener('click', …)`, e.g. the doors in `prob-montyhall`). A hidden layer (`opacity 0`) still catches clicks: give it `style.display = 'none'` while it is hidden.
- Random trials that play out in a step must be **repeatable**: use a seeded generator and make the number of trials a function of the time spent in the step (see `prob-dice`, `prob-galton`). The teacher's own clicks may use `Math.random()`.
- Reference scenes: `count-outfits`, `count-seating`, `count-teams`, `count-paths`, `prob-dice`, `prob-test`, `prob-montyhall`, `prob-birthday`, `prob-galton`. Each one opens with a question the class guesses before the picture answers it.

## Checking motion
Snapshots freeze time, so you can't judge flowing liquid from them. Run `node tools/record.mjs <sceneId> <step> 4 250` to capture real-playback frames of a step and look at them: surges should travel, and the eye should read "liquid moving", not "dots moving".

## Patterns
- Draw static parts in `setup`. Put each moving part in its own `ctx.g()` drawn at a local origin, and move it in `update` with `setAttribute('transform', …)`.
- Draw back-to-front: things behind (descending aorta, far vessels) → main body → cavities → front vessels → valves/flaps → flowing cells → labels.
- For a cyclic process (heartbeat, breathing, peristalsis), write one function `cycle(phase) → { state values }` and drive every moving part from it. Pin specific phases per step with `f.track`, and let the last step run it continuously from `f.time` (see `beat()` in the heart).
- State colours for engineering: fluid at rest `theme.flow`; pressurised → `theme.force`. Dim a closed port.
- Solve linkages geometrically each frame from the driving value (see the pedal in the master cylinder).
- Captions explain; callouts name. Don't put sentences on the drawing.
- **Zoom from the big picture into the detail** (body → heart, leaf → cell, city → building). Draw both levels. Put the overview in one group and the detail in another, then drive a camera from `k = f.phase(zoomStep)`: zoom factor `z = Z ** k`, focal point `P(k) = lerp(featureInOverview, detailCentre, k)`. Overview transform: `translate(P) scale(z) translate(-feature)`. Detail transform: `translate(P) scale(z / Z) translate(-detailCentre)`. Cross-fade (overview fades out over k 0.45–0.85, detail fades in over 0.3–0.7). It reads as one continuous camera move. See the camera block in `scenes/heart/scene.js`.
