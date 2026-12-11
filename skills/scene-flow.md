# Flow / process scenes (`format: flow`, `kind: '2d'`)

For system layouts, sequences and cycles where **the order is the lesson**: brake system layout, air-brake circuit, ABS control loop, a biological pathway, an algorithm. The engine lays the diagram out automatically (ELK, orthogonal arrows) — you describe nodes and edges, then light them up step by step.

**Reference scene: `scenes/hydraulic-brake-flow/scene.js` — read it before writing.**

## API

```js
async setup(ctx) {
  const flow = await ctx.flowchart({
    direction: 'RIGHT',          // or 'DOWN' for tall processes
    x: 80, y: 170, w: 1440, h: 640,   // target box (defaults fill the canvas under the title)
    nodes: [ { id: 'mc', label: 'Master cylinder', sub: 'p = F / A', color: ctx.theme.force }, ... ],
    edges: [ { from: 'pedal', to: 'mc', label: 'optional short label' }, ... ],
  });
  // anchor callouts on node edges, not on the text:
  ctx.callout(...flow.bottom('mc'), 'Pressure is created here', { dx: 0, dy: 80, steps: [3] });
  return { flow };
}

update(ctx, s, f) {
  s.flow.node('mc', f.visible([3, 4, 5]));     // 0..1 emphasis — set EVERY frame
  s.flow.edge('pedal>mc', f.visible([2, 3]));  // 0..1 → particles stream along it
  s.flow.update(f);                            // call once, last
}
```

- While any node is active, inactive nodes dim automatically — the eye goes where the teacher is talking.
- Node `label` ≤ 22 characters, `sub` ≤ 26 characters. 4–10 nodes. More than ~10: split into two scenes.
- Colour nodes by role using `ctx.theme` (input = accent, processing = violet, pressure/force = force, control/result = ok, supply = flow) and keep it consistent.
- `flow.center(id) / top(id) / bottom(id)` give scene coordinates for callouts or extra drawings.
- You can still draw anything else with the 2D API (legend, a small inset, a formula via the HUD).

## Cycles (e.g. ABS build → hold → release → build)
ELK draws the back-edge of a loop around the side. Step through the cycle twice if repetition is the point (step titles "Pressure build-up", "Hold", "Reduce", "…and again 10–15× per second").
