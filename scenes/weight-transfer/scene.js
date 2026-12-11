// Weight transfer while braking on a downhill slope (BMEE213E Module 5, slides 21–24)
// Reference scene for SIMULATIONS: the teacher moves sliders; the picture, the
// force arrows, the bar chart and the formulas all update from the same equations.
//
// Notation follows the slides: W weight, b wheelbase, h CG height,
// x CG distance from the REAR axle, θ slope, μ tyre–road adhesion, α retardation.

const W = 15000; // N  (≈ 1.5 t car)
const g = 9.81;
const S = 250; // px per metre in the vehicle frame

const MODES = ['none', 'front', 'rear', 'all'];

/** Axle reactions and retardation for a braking mode, from the slide equations. */
function solve(mode, { theta, mu, h, x, b }) {
  const c = Math.cos(theta);
  const sn = Math.sin(theta);
  let RF;
  let RR;
  let alpha;
  if (mode === 'front') {
    RF = (W * x * c) / (b - mu * h);
    RR = (W * (b - x - mu * h) * c) / (b - mu * h);
    alpha = g * ((mu * RF) / W - sn);
  } else if (mode === 'rear') {
    RF = (W * (x + mu * h) * c) / (b + mu * h);
    RR = (W * (b - x) * c) / (b + mu * h);
    alpha = g * ((mu * RR) / W - sn);
  } else if (mode === 'all') {
    RF = (W * (x + mu * h) * c) / b;
    RR = (W * (b - x - mu * h) * c) / b;
    alpha = g * (mu * c - sn);
  } else {
    // rolling, no braking: static split on the slope (ignoring the small sinθ·h moment)
    RF = (W * x * c) / b;
    RR = (W * (b - x) * c) / b;
    alpha = 0;
  }
  return { RF, RR, alpha };
}

export default {
  title: 'Weight transfer during braking on a slope',
  kind: '2d',
  params: {
    mu: { label: 'Tyre–road adhesion μ', min: 0.1, max: 0.9, step: 0.01, value: 0.6 },
    theta: { label: 'Slope angle θ', min: 0, max: 20, step: 0.5, value: 6, unit: '°' },
    h: { label: 'CG height h', min: 0.4, max: 1.2, step: 0.01, value: 0.75, unit: 'm' },
    x: { label: 'CG from rear axle x', min: 0.9, max: 1.9, step: 0.01, value: 1.4, unit: 'm' },
  },
  steps: [
    { title: 'A car rolling down a slope', caption: 'Weight W acts at the centre of gravity. The road pushes back on each axle: R_F at the front, R_R at the rear.', duration: 1.2 },
    { title: 'Brakes on the front wheels only', caption: 'Braking force μR_F acts at road level, below the CG. The inertia force acts at the CG, so the car pitches forward: load moves onto the front axle.', duration: 1.8 },
    { title: 'Brakes on the rear wheels only', caption: 'Now only the rear tyres brake — and they are the ones being unloaded. Much less retardation is possible before the rear wheels lock.', duration: 1.8 },
    { title: 'Brakes on all four wheels', caption: 'All four tyres use their adhesion: the best retardation, α = g(μ cosθ − sinθ). The front axle carries the most load, which is why front brakes are larger.', duration: 1.8 },
  ],

  setup(ctx) {
    const { theme } = ctx;
    ctx.text(80, 70, 'Weight transfer while braking', { size: 40, weight: 700 });
    const modeText = ctx.text(80, 112, '', { size: 24, fill: theme.accent, weight: 600 });

    // ground + vehicle live in a group rotated by the slope angle
    const world = ctx.g();
    const slope = ctx.g(world);
    ctx.rect(-900, 0, 1800, 400, { fill: '#141a21' }, slope);
    ctx.line(-900, 0, 900, 0, { stroke: '#56606b', width: 4 }, slope);
    for (let i = -20; i <= 20; i++) ctx.line(i * 45, 0, i * 45 - 24, 24, { stroke: '#2a323b', width: 2 }, slope);

    const car = ctx.g(slope);
    const body = ctx.path('', { fill: '#2b3a4a', stroke: '#7fa7cf', width: 3 }, car);
    const cabin = ctx.path('', { fill: '#1c2733', stroke: '#7fa7cf', width: 3 }, car);
    const wheelR = ctx.g(car);
    const wheelF = ctx.g(car);
    for (const w of [wheelR, wheelF]) {
      ctx.circle(0, 0, 52, { fill: '#15181c', stroke: '#3c444d', width: 10 }, w);
      ctx.circle(0, 0, 20, { fill: '#8a949e' }, w);
    }
    const cg = ctx.g(car);
    ctx.circle(0, 0, 16, { fill: '#e8ecf1' }, cg);
    ctx.path('M0,-16 A16,16 0 0 1 16,0 L0,0 Z M0,16 A16,16 0 0 1 -16,0 L0,0 Z', { fill: '#0b0e12' }, cg);
    ctx.text(26, -24, 'CG', { size: 22, weight: 700 }, cg);
    const dimH = ctx.line(0, 0, 0, 0, { stroke: theme.inkDim, width: 1.5, dash: '6 6' }, car);
    const hText = ctx.text(0, 0, 'h', { size: 22, fill: theme.inkDim, mono: true }, car);
    const xText = ctx.text(0, 0, 'x', { size: 22, fill: theme.inkDim, mono: true }, car);
    const dimX = ctx.line(0, 0, 0, 0, { stroke: theme.inkDim, width: 1.5, dash: '6 6' }, car);

    // forces
    const arrows = {
      W: ctx.arrow(0, 0, 0, 1, { color: theme.ink, label: 'W' }),
      RF: ctx.arrow(0, 0, 0, 1, { color: theme.violet, label: 'R_F' }, slope),
      RR: ctx.arrow(0, 0, 0, 1, { color: theme.violet, label: 'R_R' }, slope),
      BF: ctx.arrow(0, 0, 1, 0, { color: theme.force, label: 'μR_F' }, slope),
      BR: ctx.arrow(0, 0, 1, 0, { color: theme.force, label: 'μR_R' }, slope),
      I: ctx.arrow(0, 0, 1, 0, { color: theme.accent, label: '(W/g)·α' }, slope),
    };

    // axle-load bar chart
    const chart = ctx.g();
    ctx.text(170, 700, 'Axle load (% of W)', { size: 22, fill: theme.inkDim }, chart);
    const barF = ctx.rect(170, 730, 10, 34, { fill: theme.violet, r: 6 }, chart);
    const barR = ctx.rect(170, 790, 10, 34, { fill: '#6d5ca8', r: 6 }, chart);
    const staticMark = ctx.line(0, 722, 0, 772, { stroke: theme.ink, width: 2, dash: '4 4' }, chart);
    const tF = ctx.text(170, 747, '', { size: 20, mono: true, weight: 600 }, chart);
    const tR = ctx.text(170, 807, '', { size: 20, mono: true, weight: 600 }, chart);
    ctx.text(130, 747, 'F', { size: 22, anchor: 'end', weight: 700 }, chart);
    ctx.text(130, 807, 'R', { size: 22, anchor: 'end', weight: 700 }, chart);

    return { world, slope, car, body, cabin, wheelR, wheelF, cg, dimH, hText, xText, dimX, arrows, barF, barR, staticMark, tF, tR, modeText };
  },

  update(ctx, s, f) {
    const p = { mu: f.params.mu, theta: (f.params.theta * Math.PI) / 180, h: f.params.h, x: f.params.x, b: 2.7 };
    const mode = MODES[f.step];
    const prev = MODES[Math.max(f.step - 1, 0)];
    // blend reactions between the previous and current mode while the step transitions
    const a = solve(prev, p);
    const bSol = solve(mode, p);
    const k = f.step === 0 ? 1 : f.e;
    const RF = a.RF + (bSol.RF - a.RF) * k;
    const RR = a.RR + (bSol.RR - a.RR) * k;
    const alpha = a.alpha + (bSol.alpha - a.alpha) * k;
    const st = solve('none', p);

    // geometry (vehicle frame: +x downhill = forward, −y = up from the road)
    const half = (p.b * S) / 2;
    const rearX = -half;
    const frontX = half;
    const cgX = rearX + p.x * S;
    const cgY = -p.h * S;
    // the body pitches nose-down with the load transfer (exaggerated)
    const pitch = ((RF - st.RF) / W) * 8;
    s.world.setAttribute('transform', `translate(800,560) rotate(${f.params.theta})`);
    s.car.setAttribute('transform', `rotate(${pitch.toFixed(3)},${cgX},${-52})`);
    const top = Math.min(cgY - 70, -150);
    s.body.setAttribute('d', `M${rearX - 120},-40 L${rearX - 120},${top + 70} Q${rearX - 110},${top + 40} ${rearX - 60},${top + 40} L${frontX + 90},${top + 60} Q${frontX + 150},${top + 64} ${frontX + 150},${top + 100} L${frontX + 150},-40 Z`);
    s.cabin.setAttribute('d', `M${rearX - 20},${top + 40} L${rearX + 70},${top - 50} L${frontX - 120},${top - 50} L${frontX - 10},${top + 50} Z`);
    s.wheelR.setAttribute('transform', `translate(${rearX},-52)`);
    s.wheelF.setAttribute('transform', `translate(${frontX},-52)`);
    s.cg.setAttribute('transform', `translate(${cgX},${cgY})`);
    s.dimH.setAttribute('x1', String(cgX));
    s.dimH.setAttribute('x2', String(cgX));
    s.dimH.setAttribute('y1', String(cgY));
    s.dimH.setAttribute('y2', '0');
    s.hText.setAttribute('x', String(cgX + 10));
    s.hText.setAttribute('y', String(cgY / 2));
    s.dimX.setAttribute('x1', String(rearX));
    s.dimX.setAttribute('x2', String(cgX));
    s.dimX.setAttribute('y1', '30');
    s.dimX.setAttribute('y2', '30');
    s.xText.setAttribute('x', String((rearX + cgX) / 2));
    s.xText.setAttribute('y', '52');

    // forces: lengths in px per kN
    const L = (n) => Math.max(Math.abs(n) / 1000, 0) * 22;
    // W straight down in world coordinates from the CG
    const th = p.theta;
    const cgWx = 800 + cgX * Math.cos(th) - cgY * Math.sin(th);
    const cgWy = 560 + cgX * Math.sin(th) + cgY * Math.cos(th);
    s.arrows.W.set(cgWx, cgWy, cgWx, cgWy + L(W));
    s.arrows.RF.set(frontX, 0, frontX, -L(RF));
    s.arrows.RR.set(rearX, 0, rearX, -L(RR));
    const bf = f.track([0, 1, 0, 1]);
    const br = f.track([0, 0, 1, 1]);
    s.arrows.BF.set(frontX, 6, frontX - L(p.mu * RF) * 1.0, 6).opacity = bf;
    s.arrows.BR.set(rearX, 6, rearX - L(p.mu * RR) * 1.0, 6).opacity = br;
    const inertia = (W / g) * Math.max(alpha, 0); // inertia force acts forward at the CG
    s.arrows.I.set(cgX, cgY, cgX + L(inertia) * 0.8, cgY).opacity = f.visible([1, 2, 3]);

    // bar chart
    const pctF = (RF / (RF + RR)) * 100;
    const pctR = 100 - pctF;
    s.barF.setAttribute('width', String(Math.max(pctF * 3.2, 4)));
    s.barR.setAttribute('width', String(Math.max(pctR * 3.2, 4)));
    s.tF.setAttribute('x', String(170 + pctF * 3.2 + 12));
    s.tR.setAttribute('x', String(170 + pctR * 3.2 + 12));
    s.tF.textContent = `${pctF.toFixed(1)}%`;
    s.tR.textContent = `${pctR.toFixed(1)}%`;
    const pctStatic = (st.RF / (st.RF + st.RR)) * 100;
    s.staticMark.setAttribute('x1', String(170 + pctStatic * 3.2));
    s.staticMark.setAttribute('x2', String(170 + pctStatic * 3.2));

    s.modeText.textContent = ['No braking — static load split', 'Front-wheel braking', 'Rear-wheel braking', 'Four-wheel braking'][f.step];

    // formulas for the active case (as on the slides)
    const tex = {
      none: ['R_F = \\dfrac{W x \\cos\\theta}{b}', 'R_R = \\dfrac{W (b - x) \\cos\\theta}{b}'],
      front: ['R_F = \\dfrac{W x \\cos\\theta}{b - \\mu h}', 'R_R = \\dfrac{W (b - x - \\mu h) \\cos\\theta}{b - \\mu h}'],
      rear: ['R_F = \\dfrac{W (x + \\mu h) \\cos\\theta}{b + \\mu h}', 'R_R = \\dfrac{W (b - x) \\cos\\theta}{b + \\mu h}'],
      all: ['R_F = \\dfrac{W (x + \\mu h) \\cos\\theta}{b}', 'R_R = \\dfrac{W (b - x - \\mu h) \\cos\\theta}{b}'],
    }[mode];
    ctx.hud.math('rf', tex[0]);
    ctx.hud.math('rr', tex[1]);
    ctx.hud.value('vrf', '$R_F$', bSol.RF / 1000, 'kN');
    ctx.hud.value('vrr', '$R_R$', bSol.RR / 1000, 'kN');
    ctx.hud.value('tr', 'Load moved to front', ((bSol.RF - st.RF) / W) * 100, '% of W', 1);
    if (mode === 'none') ctx.hud.remove('al');
    else ctx.hud.value('al', 'Retardation α', Math.max(bSol.alpha, 0), 'm/s²');
    if (bSol.RR < 0) ctx.hud.note('warn', 'R_R < 0: the rear wheels would lift — reduce μ or h.');
    else ctx.hud.remove('warn');
  },
};
