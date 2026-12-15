# 3D scenes (`kind: '3d'`)

Rendered with three.js r187 on WebGPU (WebGL2 fallback), with studio lighting, soft shadows, ambient occlusion and an outline effect for highlights — all provided by the engine. You only build and pose the model.

**Reference scene: `scenes/drum-brake/scene.js` — read it fully before writing.** It shows pivoting parts, a section-cut component, fluid flow, force arrows scaled from a formula, step cameras, labels per step, highlighting and HUD maths.

## ctx (3D)

| member | use |
|---|---|
| `ctx.THREE` | the three.js namespace (`THREE.Vector3`, `THREE.Mesh`, geometries…) for anything the kit lacks |
| `ctx.kit` | construction kit (below) — prefer it over raw three.js |
| `ctx.add(...objs)` | add objects to the scene (returns the first) |
| `ctx.label(target, text, opts)` | HTML label with leader line. `target`: Object3D or `[x,y,z]`. `opts.steps: [..]` show only in those steps · `opts.at: [x,y,z]` local offset on the target · `opts.offset: [dx,dy]` screen px from anchor to label (set this when labels collide) · `opts.color`. Returns `{ text, opacity }` (mutable) |
| `ctx.highlight([obj, …])` | call in `update` → glowing outline on those objects this frame |
| `ctx.hud`, `ctx.theme` | see scene-authoring.md |
| `ctx.camera` | the camera (rarely needed — use step cameras) |
| `ctx.draggable(obj, { axis, min, max, steps })` | let the teacher **grab `obj` and slide it** along `axis` (world direction) with the mouse or a finger. Returns `drag` with `value` (kept in `min..max`), `held`, `touched` (grabbed during this step) and `velocity` (units per real second, smoothed). In `update`: if `drag.touched`, place the object from `drag.value` and use `drag.velocity` for anything that depends on its motion; otherwise write the scripted position into `drag.value` so a grab starts where the object is. Pass the visible part only (not field lines around it). Reference: `scenes/em-induction/scene.js` (magnet into a coil). |

## Units, axes, camera
- Model the main object about **2–5 units across**, centred near the origin. Real proportions, scaled (e.g. drum inner radius = 1).
- Y is up. The ground shadow is placed automatically under the model's lowest point.
- Default camera frames the whole model from front-right-above. Give steps a `camera: { pos, target }` to glide to a view; a step without `camera` keeps the previous step's view. Use 2–4 distinct camera poses per scene, not one per step. Field of view is 32°: to frame an object of radius r, the camera distance is about 3.5·r.
- The teacher can orbit freely; your step cameras bring them back.
- Screen overlays: HUD top-right, slider panel bottom-right (when `params` exist), playback controls bottom-centre. Frame the model so its important parts are not under them.

## The kit — `ctx.kit`

### Materials `kit.mat.*` (each call returns a new material)
`steel()`, `darkSteel()`, `castIron()`, `aluminium()`, `brass()`, `copper()`, `rubber()`, `friction()` (brake lining), `plastic(color)`, `paint(color)` (glossy painted metal), `ghost(color, opacity)` (see-through shell to reveal insides), `fluid(color, opacity)` (liquids/gases; use `theme.flow`, or `theme.force` for pressurised), `glow(color, intensity)` (self-lit indicators), `section()` (hatched cut face; applied automatically by `revolve({cut})`).
Materials are three.js node materials: change `mat.color`, `mat.emissive`, `mat.emissiveIntensity`, `mat.opacity` in `update` for heat, pressure, state changes.

### Geometry (all return meshes/groups with shadows enabled)
- `kit.revolve(profile, { cut, cutRotation, material, segments })` — **turned parts**: pistons, cylinders, drums, bores, shafts, pulleys, nuts, nozzles. `profile` is a closed polygon of `[radius, y]` points around the Y axis. `cut: 90..180` removes a wedge (centred toward +Z, i.e. toward the default camera) and caps the cut faces with red hatching → instant **section view**. Rotate the result to orient the axis.
- `kit.cylinder({ radius, height, inner, chamfer, material, cut })` — chamfered solid or hollow cylinder along Y, centred.
- `kit.extrude(outline, { depth, bevel, holes, material })` — 2D outline `[[x,y],…]` in XY extruded along Z (centred). Brackets, links, levers, cams, plates.
- `kit.circle(r, cx, cy, n, a0, a1)` → points (outlines & holes) · `kit.arcBand(r1, r2, a0deg, a1deg)` → outline of an annular sector (brake shoes, segments).
- `kit.gear({ teeth, module, width, bore, material })` — true involute spur gear, axis Z. `mesh.userData.pitchRadius`. Two gears mesh when centre distance = sum of pitch radii; angle2 = −angle1·(z1/z2) (+ π/z2 phase to interleave teeth).
- `kit.bevelGear({ teeth, mate, module, face, bore, backing, hubRadius, hubLength, spiral, material })` — true bevel gear, axis Z, **apex at the origin**: put two mating gears at the same point with their axes at 90° and they mesh. `mate` = the other gear's teeth; same `module`; opposite `spiral` signs (35 / −35; 0 = straight). A tooth is centred on local +X: offset one gear by half a tooth (`Math.PI / teeth`) if tooth meets tooth. Reference: `scenes/diff-inside/scene.js` (differential, exploded view, cut-open housing).
- `kit.wheel({ radius, width, spokes, rim })` — road wheel with tread and alloy rim, axis Z, outer face +Z. `kit.bearing({ inner, outer, width, rollers })` — roller bearing, `bearing.userData.spin(angle)`. `kit.bolt({ radius, length })` — hex bolt, head on z = 0.
- `kit.spring({ radius, wire, turns, length })` — coil along +Y; call `spring.setLength(L)` in `update` to compress/extend.
- `kit.pipe(points, { radius, material })` — smooth tube through points; `mesh.userData.curve` is its path (feed it to `kit.flow`). `kit.path(points)` gives a sharp-cornered path.
- `kit.box([w,h,d], { radius, material })` — rounded box. `kit.sphere(r, material)`. `kit.group(...children)`.
- `kit.line(points, { color })` — thin line (axes, dimension lines, trajectories).

### Living things — `kit.cell` (biology)
Reference scenes: `cell-amoeba` (a body that changes shape), `cell-human` (real scanned cell, sawn open), `cell-plant`, `cell-bacterium`, `cell-kinds`. Teachers want these **as realistic as possible**: match microscope images, not cartoons.
- **Studio**: call `ctx.look({ background: [centre, edge], ground: false, bloom: 0.2, ao: false })` once in `setup` for things floating in water.
- **Materials** — `dic(color, { alpha, relief, edge, bumps, light, dark })`: clear, lit from the top left, what a light microscope shows (amoeba, plant walls, white cells). `flesh(color, { rim, bumps })`: moist opaque tissue. `membrane(color, { opacity, rim })`: glowing see-through skin (use sparingly, it looks cartoonish). `scan(color, { cut: true })`: for the scanned models in `assets/cell/`; animate `material.cutY.value` (world height) to saw it open. All have `.dim`, `.fade`, `.glow` uniforms (`.value` 0..1).
- **`blob({ size, detail, material })`** — a soft body re-melted every frame: `b.begin(0.26); b.ball(x,y,z,r,flat); b.limb([..],[..],r1,r2); b.cup(...); b.hole(...); b.end()`. For crawling, swallowing, dividing. `b.distance(x,y,z)` < 0 means inside.
- **`grains(n, { relief, alpha, light, dark, soft })`** — thousands of microscope grains: `g.put(i,x,y,z,radius)`, `g.done()`.
- Parts: `nucleus`, `mitochondrion`, `chloroplast`, `golgi`, `roughER`, `centriole`, `dna`, `tangle`, `redCell`, `flagellum` (`.spin(turns)`), `cilia` (`.beat(time)`), `molecules('water'|'co2'|'oxygen'|'sugar', n)`.
- Real data: `cell/hela.glb` (human cell), `cell/motor.glb` (flagellar motor), `cell/neuron.json` (nerve cell). Credits: `assets/cell/CREDITS.md`.

### Simple classroom models — `kit.easy` (school pupils)
When the audience is school pupils, be **simple, not detailed**: 4–6 parts, one idea per step, plain colours, big labels with an emoji and a job ("🧠 Nucleus: the boss"), everyday comparisons, short sentences, a quiz step ("1 ?" labels, then the names). Put extra parts behind a "High school" toggle. Reference scenes: `easy-animal`, `easy-plant`.
- `ctx.look({ background: [light, mid], ground: false, classroom: true, light: 0.85 })` → bright stage with big white labels.
- `easy.clay(color, { see })` plain clay (`see` < 1 = see-through); `easy.animalCell()`, `easy.plantCell()`, `easy.nucleus(r)`, `easy.mitochondrion(L)`, `easy.chloroplast(L)`, `easy.pottedPlant()` (`.droop(k)`), `easy.sun(r)`, `easy.arrow(a, b)`, `easy.ball(r, mat)`; `easy.spotlight(allParts, [part], k)` greys out everything else. Keep the subject in the upper 70% (captions sit at the bottom left).

### Annotation objects
- `kit.flowStream(points, { radius, deep, bright, period, taper })` → a tube with travelling pulses; in `update`: `stream.update(distance, intensity, opacity)`. Pressure in a pipe, a signal on a wire (pulse rate = speed), blood in a vessel. Reference: `scenes/abs-inside/scene.js`.
- `kit.arrow({ color, thickness })` → arrow; in `update`: `arrow.set(from, dir, length)` (tail at from) or `arrow.pointAt(to, dir, length)` (tip touches `to` — forces acting ON a surface). `arrow.opacity = f.visible([...])`. Scale lengths from the real force values so arrows can be compared; say what is scaled in notes.
- `kit.flow(curveOrPoints, { count, size, color })` → particles streaming along a path. In `update`: `flow.update(f.time, speed, opacity)`; negative speed reverses. Fluid in lines, air through ducts, current in wires, blood in vessels.

- `kit.smoke(n, { inside })` → **gas**: vapour, smoke, exhaust, flame, steam. Soft puffs that face the camera; in `update`, `gas.put(i, x, y, z, radius, alpha, spin)` and `gas.tint(i, r, g, b)` (above 1 glows) for each, then `gas.done(count)`. Pass `inside: (p) => node` (a 0..1 TSL test of the world position) so it can't poke through its container from any angle. Never draw a gas as `kit.flow` balls or a solid block: it reads as liquid. Reference: `scenes/showcase-what-concept-renderer-c-9afd-four-stroke-engine/scene.js` (which also shows a glass front half, so a cut-open machine still looks whole from the side).

### Maths helpers
`kit.deg(d)`, `kit.lerp(a,b,k)`, `kit.clamp(x,a,b)`, `kit.smooth(a,b,x)`, `kit.v(x,y,z)`.

### Models and environments
- `await kit.loadModel('abs/car/sedan.glb')` → `{ root, clips, animator(), clone() }`: a glTF model with its own materials, textures and animations, from `assets/`. Add `root` (or a group around it) to the scene. `clone()` makes an independent copy (call it before you resize the original — a clone copies the current scale). Animated models: `const anim = model.animator()`, then in `update` `anim.pose(['Walk_Loop', seconds])` — a pure function of time; blend with several `[name, seconds, weight]` entries.
- Available models (CC0): `abs/car/sedan.glb` (Kenney sedan; wheel nodes `wheel-front-left`, `wheel-front-right`, `wheel-back-left`, `wheel-back-right` — spin with `rotation.x`, steer with `rotation.y`, set `rotation.order = 'YXZ'`; faces +z) · `abs/person/mannequin.glb` (Quaternius mannequin; clips `Walk_Loop`, `Idle_Loop`, `Driving_Loop`; faces +z). `heart-ct/heart_pt1_lite.glb`, `heart_pt2_lite.glb` (real CT heart halves, via `kit.loadGeometry`).
- Big environments (a street, a room): set `obj.userData.ignoreBounds = true` on the top-level group so it doesn't set the default framing and zoom limits, and call `ctx.fog(near, far)` so it fades into the backdrop instead of ending at a hard edge.
- **Sound effects**: `ctx.sound.skid('id').set(level 0..1, pitch, pan)` — a live-synthesised tyre skid/squeal (no audio files). Call it every frame from the scene state (a voice not set in a frame falls silent); it plays only while narration is on and the player is playing. Use pitch ≈ 0.6 in slow motion. Use sound where it carries meaning (the screech of a locked tyre; ABS chirps), not as decoration. Also `ctx.sound.gear(id).set(level, teethPerSecond, pan)`: one metallic tick per tooth that meshes (compute the rate from the real relative speed of the toothed parts, so a gear that isn't turning is silent), and `ctx.sound.slide(id).set(level, pitch, pan)`: a low rumble of sliding metal. Sound also plays while the teacher drags something (`ctx.draggable`), even with narration off. Reference: `scenes/diff-idea/scene.js`.
- **Vehicles: move the world, not the car.** Keep the car near the origin and move the street group by `-carX`; step cameras then ride along with the car. Reference: `scenes/abs-emergency/scene.js` (road, rain, skid marks revealed as the wheels pass, a pedestrian, braking physics, ghost car for "where it would stop").

## Patterns
- **Pivoting part**: put it in a group whose origin is the pivot (`group.position = pivot; part.position = -pivot`), rotate the group.
- **Linked motion**: compute every dependent position from the same driving value (crank angle, piston travel) in `update`. Never let parts drift apart.
- **Show the inside**: `revolve(..., { cut: 140 })` for turned housings, or `kit.mat.ghost()` for a transparent shell. Prefer cut for mechanical parts — it looks like a textbook section.
- **Rotation that changes speed/direction between steps**: `state.angle += omega * f.dt` with `omega = f.track([...])` (see the drum).
- Keep forces/arrows/labels in front of geometry (slightly larger z toward the camera) so they are not hidden.
- 30–120 meshes is plenty. Don't build bolts nobody will look at; do build the parts the lesson names.
