# Simulation scenes (`format: sim`)

The class explores a **formula or quantitative relation**. The teacher drags sliders; the picture, the force arrows, any chart and the live formula values all update from the same equations. Usually `kind: '2d'`; use `'3d'` only if the geometry is genuinely spatial.

**Reference scene: `scenes/weight-transfer/scene.js` — read it before writing.** It solves the slide equations in one `solve()` function, blends between cases during step transitions, scales arrows from forces, draws a live bar chart, and shows the active formulas + values in the HUD, with a warning when inputs leave the physical range.

## Structure
1. Put the physics in **one pure function** at the top of the file (inputs → outputs). Use the source's notation and equations; cite the slide in a comment. If the source has an error, use correct physics and note it in notes.md.
2. `params`: 2–5 sliders with **realistic ranges and units**, defaults matching a worked example in the source if there is one (so the teacher can solve the numerical live).
3. Steps = **cases or regimes** (front/rear/all-wheel braking; elastic vs plastic; laminar vs turbulent), or a guided exploration ("now double the speed"). The sliders stay live in every step.
4. Visual quantities (arrow lengths, bar widths, deflections) scale from computed values with one stated scale factor. Exaggerate geometry (pitch angle, deflection) only for visibility and say so.
5. HUD: the active formula(s) with `ctx.hud.math`, then the key results with `ctx.hud.value` (2–5 rows). Use `ctx.hud.note` for warnings (e.g. "rear wheels lift").

## Plot API (2D)
```js
const plot = ctx.plot({ x: 160, y: 470, w: 560, h: 300, xDomain: [0, 120], yDomain: [0, 150], xLabel: 'Speed (km/h)', yLabel: 'Stopping distance (m)' });
const curve = plot.series(ctx.theme.flow, 4);   // in update: curve.fn((v) => d(v, f.params.mu)) or curve.set([[x,y],…])
const dot = plot.marker(ctx.theme.accent);      // in update: dot.set(x, y, '47 m'); dot.opacity = …
```
Put plots where they don't collide with the HUD (top-right) or the slider panel (bottom-right): the left half or the centre works.

## Checks before you finish
- Run `node tools/snap.mjs <id> --params` and look at the min/max frames: nothing should explode, invert, leave the canvas or produce NaN. Clamp or warn where the physics breaks down.
- Units on every number. Sensible digits (2–3 significant).
