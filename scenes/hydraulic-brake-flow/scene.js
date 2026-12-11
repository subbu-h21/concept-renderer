// Hydraulic braking system — signal & pressure flow (BMEE213E Module 5, slides 41–48)
// Reference scene for FLOW diagrams: laid out automatically by ctx.flowchart (ELK),
// steps light up nodes and stream particles along the active connections.

export default {
  title: 'Hydraulic braking system — how pressure flows',
  kind: '2d',
  steps: [
    { title: 'The hydraulic brake circuit', caption: 'From the driver’s foot to the friction surfaces at every wheel.', duration: 1 },
    { title: 'Driver presses the pedal', caption: 'The pedal is a lever: it multiplies the foot force (pedal ratio ≈ 4–6).', duration: 1.4 },
    { title: 'The booster adds assistance', caption: 'A vacuum servo uses engine manifold vacuum to add several times the driver’s effort.', duration: 1.4 },
    { title: 'The master cylinder creates pressure', caption: 'The piston seals the compensating port and pressurises the fluid (p = F/A). The reservoir keeps the circuit topped up.', duration: 1.6 },
    { title: 'The combination valve balances the brakes', caption: 'The metering valve delays the front discs until the rear drums take up; the proportioning valve limits rear pressure so the rear wheels do not lock; the pressure-differential switch warns of a leak.', duration: 1.8 },
    { title: 'Pressure reaches every wheel', caption: 'Calipers clamp the front discs; wheel cylinders push the rear shoes out against the drums.', duration: 1.6 },
  ],

  async setup(ctx) {
    const { theme } = ctx;
    ctx.text(80, 70, 'Hydraulic braking system', { size: 40, weight: 700 });
    ctx.text(80, 112, 'what happens, in order, when the driver brakes', { size: 22, fill: theme.inkDim });

    const flow = await ctx.flowchart({
      direction: 'RIGHT',
      y: 170,
      h: 640,
      nodes: [
        { id: 'pedal', label: 'Brake pedal', sub: 'lever × 4–6', color: theme.accent },
        { id: 'booster', label: 'Vacuum booster', sub: 'servo assistance', color: theme.violet },
        { id: 'reservoir', label: 'Reservoir', sub: 'DOT 3 / 4 fluid', color: theme.flow },
        { id: 'mc', label: 'Master cylinder', sub: 'p = F / A', color: theme.force },
        { id: 'valve', label: 'Combination valve', sub: 'metering · proportioning', color: theme.ok },
        { id: 'front', label: 'Front calipers', sub: 'disc brakes', color: theme.force },
        { id: 'rear', label: 'Rear wheel cylinders', sub: 'drum brakes', color: theme.force },
      ],
      edges: [
        { from: 'pedal', to: 'booster' },
        { from: 'booster', to: 'mc' },
        { from: 'reservoir', to: 'mc' },
        { from: 'mc', to: 'valve' },
        { from: 'valve', to: 'front', label: 'full pressure' },
        { from: 'valve', to: 'rear', label: 'reduced' },
      ],
    });

    const notes = {
      pedal: ctx.callout(...flow.bottom('pedal'), 'Foot force in', { dx: 0, dy: 70, steps: [1], color: theme.accent }),
      mc: ctx.callout(...flow.bottom('mc'), 'Pressure is created here', { dx: 0, dy: 80, steps: [3], color: theme.force }),
      valve: ctx.callout(...flow.top('valve'), 'Front delayed, rear limited', { dx: 0, dy: -80, steps: [4], color: theme.ok }),
    };
    return { flow, notes };
  },

  update(ctx, s, f) {
    const { flow } = s;
    // which nodes are "lit" in each step (fading in with the step)
    const lit = {
      pedal: [1, 2, 3, 4, 5],
      booster: [2, 3, 4, 5],
      reservoir: [3],
      mc: [3, 4, 5],
      valve: [4, 5],
      front: [5],
      rear: [5],
    };
    if (f.step > 0) for (const [id, steps] of Object.entries(lit)) flow.node(id, f.visible(steps));
    flow.edge('pedal>booster', f.visible([2, 3, 4, 5]));
    flow.edge('booster>mc', f.visible([3, 4, 5]));
    flow.edge('reservoir>mc', f.visible([3]));
    flow.edge('mc>valve', f.visible([4, 5]));
    flow.edge('valve>front', f.visible([5]));
    flow.edge('valve>rear', f.visible([5]));
    flow.update(f);
  },
};
