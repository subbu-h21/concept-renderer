// From the unit circle to sine and cosine waves (Class 11 trigonometry)
// P = (A cos kθ, A sin kθ) on a circle of radius A; steps 1–4 use A = 1, k = 1.
// The height of P is plotted against θ (unwrapped along the horizontal axis) → y = A sin kθ.
// The horizontal position of P, swung up onto the y-axis, is plotted the same way → y = cos θ.

const TAU = Math.PI * 2;
// px per unit, shared by circle and graph y-axis: 150 in steps 1–4, zoomed out to 120 in
// step 5 so a radius-2 circle fits. Set at the top of every update() from f.track.
let U = 150;
const XS = 100; // px per radian on the graph's θ-axis (slightly squeezed vs U so 0…2π fits)
const CX = 320; // circle centre
const CY = 480; // circle centre / graph axis height
const GX0 = 650; // graph origin x
const OMEGA = TAU / 10; // one turn every 10 s of play
const THETA0 = Math.PI; // starting angle, so a paused frame already shows a long trace

/** The maths, in one place: point on the circle and the two projections. */
function solve(theta, A, k) {
  const a = k * theta;
  return { a, x: A * Math.cos(a), y: A * Math.sin(a) };
}

const gx = (th) => GX0 + th * XS;
const gy = (v) => CY - v * U;

export default {
  title: 'From the unit circle to sine and cosine waves',
  kind: '2d',
  params: {
    A: { label: 'Amplitude A', min: 0.5, max: 2, step: 0.1, value: 1.5, unit: '' },
    k: { label: 'Frequency k', min: 0.5, max: 3, step: 0.1, value: 2, unit: '' },
  },
  steps: [
    { title: 'A point on the unit circle', caption: 'Point P moves anticlockwise round a circle of radius 1. The angle θ is measured from the positive x-axis — in degrees or radians (one full turn = 360° = 2π rad).', duration: 1.5 },
    { title: 'Its height is sin θ', caption: 'Drop a perpendicular from P to the x-axis. The hypotenuse is 1, so the vertical side — the height of P — is exactly sin θ. Below the x-axis it becomes negative.', duration: 1.8 },
    { title: 'Unwrap the angle: the sine wave', caption: 'Lay θ out along a horizontal axis and plot the height of P against it. One trip round the circle traces one full sine wave; then it repeats every 2π.', duration: 2 },
    { title: 'Its horizontal position is cos θ', caption: 'The horizontal side of the triangle is cos θ. Swing it up onto the y-axis and carry it across: it traces the same wave, shifted left by π/2 (90°).', duration: 2 },
    { title: 'Stretch and squeeze: A sin kθ', caption: 'Now the circle has radius A and P turns k times as fast. A stretches the wave vertically (amplitude A); k squeezes it sideways (period 2π/k). Try the sliders.', duration: 2 },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const dim = '#56606b';
    ctx.text(80, 70, 'Unit circle → sine & cosine waves', { size: 40, weight: 700 });
    const sub = ctx.text(80, 112, '', { size: 24, fill: theme.accent, weight: 600 });

    // ---------- circle side ----------
    const axX = ctx.line(0, CY, 0, CY, { stroke: dim, width: 2 });
    const axY = ctx.line(CX, 0, CX, 0, { stroke: dim, width: 2 });
    const axXl = ctx.text(0, CY - 18, 'x', { size: 22, fill: theme.inkDim, mono: true });
    const axYl = ctx.text(CX + 16, 0, 'y', { size: 22, fill: theme.inkDim, mono: true });
    ctx.text(CX + 12, CY + 22, 'O', { size: 20, fill: theme.inkDim });
    const circle = ctx.circle(CX, CY, U, { fill: 'none', stroke: '#8a949e', width: 3 });
    const circleLbl = ctx.text(CX, CY + U + 48, 'Unit circle (radius 1)', { size: 22, fill: theme.inkDim, anchor: 'middle' });

    // swing arc: cos leg rotated onto the y-axis (step 4)
    const swing = ctx.path('', { stroke: theme.violet, width: 2.5, dash: '7 7', fill: 'none' });
    const swingDot = ctx.circle(0, 0, 7, { fill: theme.violet });

    // triangle
    const cosGrey = ctx.line(0, 0, 0, 0, { stroke: '#9aa4ae', width: 4, round: true });
    const cosLeg = ctx.line(0, 0, 0, 0, { stroke: theme.violet, width: 6, round: true });
    const sinLeg = ctx.line(0, 0, 0, 0, { stroke: theme.flow, width: 6, round: true });
    const rightAng = ctx.path('', { stroke: theme.inkDim, width: 2, fill: 'none' });
    const cosLbl = ctx.text(0, 0, 'cos θ', { size: 24, weight: 700, fill: theme.violet, anchor: 'middle' });
    const sinLbl = ctx.text(0, 0, 'sin θ', { size: 24, weight: 700, fill: theme.flow });

    // angle arc + radius + point
    const arc = ctx.path('', { stroke: theme.accent, width: 3, fill: 'none' });
    const arcLbl = ctx.text(0, 0, 'θ', { size: 24, weight: 700, fill: theme.accent, anchor: 'middle' });
    const radius = ctx.line(CX, CY, CX, CY, { stroke: theme.ink, width: 4, round: true });
    const rLbl = ctx.text(0, 0, '1', { size: 24, weight: 700, anchor: 'middle' });
    ctx.circle(CX, CY, 5, { fill: theme.ink });

    // ---------- graph side ----------
    const graph = ctx.g();
    const gEnd = gx(TAU);
    // grid: vertical lines + θ tick labels (repositioned every frame as the scale changes)
    const vGrid = [];
    for (let i = 1; i <= 4; i++) {
      const x = gx((i * Math.PI) / 2);
      vGrid.push({
        line: ctx.line(x, 0, x, 0, { stroke: '#2a323b', width: 1.5 }, graph),
        rad: ctx.text(x, 0, ['π/2', 'π', '3π/2', '2π'][i - 1], { size: 22, anchor: 'middle', fill: theme.ink, weight: 600 }, graph),
        deg: ctx.text(x, 0, ['90°', '180°', '270°', '360°'][i - 1], { size: 20, anchor: 'middle', fill: theme.inkDim }, graph),
      });
    }
    const hGrid = [];
    const big = ctx.g(graph);
    for (const v of [1, -1, 2, -2]) {
      const parent = Math.abs(v) === 2 ? big : graph;
      hGrid.push({
        v,
        line: ctx.line(GX0, 0, gEnd, 0, { stroke: '#2a323b', width: 1.5, dash: '4 8' }, parent),
        txt: ctx.text(GX0 - 12, 0, v > 0 ? String(v) : `−${-v}`, { size: 20, anchor: 'end', fill: theme.inkDim, mono: true }, parent),
      });
    }
    ctx.line(GX0, CY, gEnd + 30, CY, { stroke: theme.inkDim, width: 2 }, graph);
    const gAxisY = ctx.line(GX0, 0, GX0, 0, { stroke: theme.inkDim, width: 2 }, graph);
    ctx.text(gEnd + 40, CY, 'θ', { size: 24, fill: theme.inkDim, weight: 700 }, graph);
    const gYl = ctx.text(GX0 + 14, 0, 'y', { size: 22, fill: theme.inkDim, mono: true }, graph);
    ctx.text(GX0 - 12, CY, '0', { size: 20, anchor: 'end', fill: theme.inkDim, mono: true }, graph);

    // legend
    const legSin = ctx.g(graph);
    ctx.line(GX0, 175, GX0 + 44, 175, { stroke: theme.flow, width: 5, round: true }, legSin);
    const legSinT = ctx.text(GX0 + 56, 175, 'y = sin θ', { size: 24, weight: 600, fill: theme.flow }, legSin);
    const legCos = ctx.g(graph);
    ctx.line(GX0 + 250, 175, GX0 + 294, 175, { stroke: theme.violet, width: 5, round: true }, legCos);
    ctx.text(GX0 + 306, 175, 'y = cos θ', { size: 24, weight: 600, fill: theme.violet }, legCos);
    const legRef = ctx.g(graph);
    ctx.line(GX0 + 250, 175, GX0 + 294, 175, { stroke: '#8a949e', width: 3, dash: '8 6' }, legRef);
    ctx.text(GX0 + 306, 175, 'y = sin θ (for comparison)', { size: 22, fill: theme.inkDim }, legRef);

    // curves
    const refCurve = ctx.path('', { stroke: '#8a949e', width: 3, dash: '8 6', fill: 'none' }, graph);
    const ghost = ctx.path('', { stroke: theme.flow, width: 3, fill: 'none', opacity: 0.22 }, graph);
    const cosTrace = ctx.path('', { stroke: theme.violet, width: 5, fill: 'none', round: true }, graph);
    const sinTrace = ctx.path('', { stroke: theme.flow, width: 5, fill: 'none', round: true }, graph);
    const cosBar = ctx.line(0, 0, 0, 0, { stroke: theme.violet, width: 6, round: true, opacity: 0.6 }, graph);
    const sinBar = ctx.line(0, 0, 0, 0, { stroke: theme.flow, width: 6, round: true, opacity: 0.6 }, graph);

    // connectors (drawn over everything)
    const cosConn = ctx.line(0, 0, 0, 0, { stroke: theme.violet, width: 2.5, dash: '7 7' });
    const sinConn = ctx.line(0, 0, 0, 0, { stroke: theme.accent, width: 2.5, dash: '7 7' });
    const cosDot = ctx.circle(0, 0, 9, { fill: theme.violet, stroke: '#0b0e12', width: 3 });
    const sinDot = ctx.circle(0, 0, 9, { fill: theme.flow, stroke: '#0b0e12', width: 3 });

    const point = ctx.circle(CX, CY, 11, { fill: theme.accent, stroke: '#0b0e12', width: 3 });
    const pLbl = ctx.text(0, 0, 'P', { size: 26, weight: 700, fill: theme.accent });

    return { sub, axX, axY, axXl, axYl, circle, circleLbl, swing, swingDot, cosGrey, cosLeg, sinLeg, rightAng, cosLbl, sinLbl, arc, arcLbl, radius, rLbl, graph, big, vGrid, hGrid, gAxisY, gYl, hudStep: -1, legSin, legSinT, legCos, legRef, refCurve, ghost, cosTrace, sinTrace, cosBar, sinBar, cosConn, sinConn, cosDot, sinDot, point, pLbl };
  },

  update(ctx, s, f) {
    const set = (el, attrs) => {
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, typeof v === 'number' ? v.toFixed(1) : v);
    };
    const op = (el, v) => el.setAttribute('opacity', v.toFixed(3));

    U = f.track([150, 150, 150, 150, 120]);
    // A and k only take effect in the last step (blended in during its transition)
    const ph = f.phase(4);
    const A = 1 + (f.params.A - 1) * ph;
    const k = 1 + (f.params.k - 1) * ph;
    const theta = (THETA0 + OMEGA * f.time) % TAU;
    const { a, x, y } = solve(theta, A, k);
    const R = A * U;
    const px = CX + x * U;
    const py = CY - y * U;

    s.sub.textContent = ['P moves round the unit circle', 'Height of P = sin θ', 'Height of P plotted against θ', 'Horizontal position of P = cos θ', 'y = A sin kθ: radius A, k turns per 2π'][f.step];

    // axes and circle
    const ext = Math.max(1.4, A + 0.3) * U;
    set(s.axX, { x1: CX - ext, x2: CX + ext });
    set(s.axY, { y1: CY - ext, y2: CY + ext });
    set(s.axXl, { x: CX + ext - 4 });
    set(s.axYl, { y: CY - ext + 4 });
    set(s.circle, { r: R });
    set(s.circleLbl, { y: CY + R + 48 });
    s.circleLbl.textContent = f.step === 4 ? `Circle of radius A = ${A.toFixed(1)}` : 'Unit circle (radius 1)';
    op(s.circleLbl, f.visible([0, 1, 2, 3, 4]) * (R > 200 ? 0 : 1));

    // radius, point, label
    set(s.radius, { x2: px, y2: py });
    set(s.point, { cx: px, cy: py });
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    set(s.pLbl, { x: px + ux * 30, y: py - uy * 30 });
    s.pLbl.setAttribute('text-anchor', ux >= -0.2 ? 'start' : 'end');

    // radius label "1" / "A": beside the midpoint, on the side away from the triangle
    const mx = (CX + px) / 2;
    const my = (CY + py) / 2;
    let nx = -uy;
    let ny = -ux; // SVG normal of the radius direction (ux, -uy)
    const fx = px - mx;
    const fy = CY - my; // midpoint → foot of perpendicular
    if (nx * fx + ny * fy > 0) {
      nx = -nx;
      ny = -ny;
    }
    set(s.rLbl, { x: mx + nx * 22, y: my + ny * 22 });
    s.rLbl.textContent = f.step === 4 ? 'A' : '1';

    // angle arc (shows the angle of P, i.e. kθ in the last step)
    const am = Math.min(((a % TAU) + TAU) % TAU, TAU - 0.002);
    const ar = 38;
    if (am > 0.02) {
      set(s.arc, { d: `M${CX + ar},${CY} A${ar},${ar} 0 ${am > Math.PI ? 1 : 0} 0 ${(CX + ar * Math.cos(am)).toFixed(1)},${(CY - ar * Math.sin(am)).toFixed(1)}` });
    } else set(s.arc, { d: '' });
    set(s.arcLbl, { x: CX + 62 * Math.cos(am / 2), y: CY - 62 * Math.sin(am / 2) });
    s.arcLbl.textContent = f.step === 4 ? 'kθ' : 'θ';
    // hidden in the cos step, where the cos θ label needs that space (θ is in the HUD)
    const roomy = R >= 100 ? 1 : 0; // small circle (A ≈ 0.5): drop the radius/angle labels
    op(s.arcLbl, (am > 0.3 ? 1 : 0) * (1 - f.visible([3])) * roomy);
    op(s.rLbl, roomy);

    // triangle
    const tri = f.visible([1, 2, 3, 4]);
    set(s.sinLeg, { x1: px, y1: CY, x2: px, y2: py });
    set(s.cosGrey, { x1: CX, y1: CY, x2: px, y2: CY });
    set(s.cosLeg, { x1: CX, y1: CY, x2: px, y2: CY });
    op(s.sinLeg, tri);
    op(s.cosGrey, tri);
    op(s.cosLeg, f.visible([3]));
    const sx = Math.sign(x) || 1;
    const sy = Math.sign(y) || 1;
    const q = 14;
    set(s.rightAng, { d: `M${(px - sx * q).toFixed(1)},${CY} L${(px - sx * q).toFixed(1)},${(CY - sy * q).toFixed(1)} L${px.toFixed(1)},${(CY - sy * q).toFixed(1)}` });
    op(s.rightAng, tri * (Math.abs(x) > 0.2 && Math.abs(y) > 0.2 ? 1 : 0));
    set(s.sinLbl, { x: px + sx * 14, y: (CY + py) / 2 });
    s.sinLbl.setAttribute('text-anchor', sx > 0 ? 'start' : 'end');
    s.sinLbl.textContent = f.step === 4 ? 'A sin kθ' : 'sin θ';
    op(s.sinLbl, f.visible([1, 2, 3, 4]) * (Math.abs(y) * U > 40 ? 1 : 0));
    // on the far side of the leg from P, pushed out past the θ arc near O
    set(s.cosLbl, { x: CX + sx * Math.max((Math.abs(x) * U) / 2, 88), y: CY + sy * 26 });
    op(s.cosLbl, f.visible([3]) * (Math.abs(x) > 0.3 ? 1 : 0));

    // ---------- graph ----------
    const gVis = f.visible([2, 3, 4]);
    op(s.graph, gVis);
    const span = f.track([1.5, 1.5, 1.5, 1.5, 2.2]) * U;
    for (const v of s.vGrid) {
      set(v.line, { y1: CY - span, y2: CY + span });
      set(v.rad, { y: CY + span + 30 });
      set(v.deg, { y: CY + span + 58 });
    }
    for (const h of s.hGrid) {
      set(h.line, { y1: gy(h.v), y2: gy(h.v) });
      set(h.txt, { y: gy(h.v) });
    }
    set(s.gAxisY, { y1: CY - span - 10, y2: CY + span + 10 });
    set(s.gYl, { y: CY - span - 4 });
    op(s.big, f.visible([4]) * (f.params.A > 1 ? 1 : 0.35));
    s.legSinT.textContent = f.step === 4 ? 'y = A sin kθ' : 'y = sin θ';
    op(s.legCos, f.visible([3]));
    op(s.legRef, f.visible([4]));

    const thTrace = theta; // the trace always ends exactly level with P
    const curve = (fn, upTo) => {
      let d = '';
      const N = Math.max(2, Math.ceil(upTo / 0.02));
      for (let i = 0; i <= N; i++) {
        const t = (upTo * i) / N;
        d += `${i ? 'L' : 'M'}${gx(t).toFixed(1)},${gy(fn(t)).toFixed(1)}`;
      }
      return d;
    };
    const sinF = (t) => A * Math.sin(k * t);
    const cosF = (t) => Math.cos(t);
    set(s.sinTrace, { d: curve(sinF, thTrace) });
    set(s.ghost, { d: curve(sinF, TAU) });
    op(s.ghost, f.visible([4]));
    set(s.refCurve, { d: curve(Math.sin, TAU) });
    op(s.refCurve, f.visible([4]));
    set(s.cosTrace, { d: curve(cosF, thTrace) });
    op(s.cosTrace, f.visible([3]));

    // tracing point, bar and connector for sin
    const tx = gx(thTrace);
    const sinY = gy(sinF(thTrace));
    set(s.sinDot, { cx: tx, cy: sinY });
    op(s.sinDot, gVis);
    set(s.sinBar, { x1: tx, y1: CY, x2: tx, y2: sinY });
    s.sinBar.setAttribute('opacity', (0.55 * gVis).toFixed(3));
    set(s.sinConn, { x1: px, y1: py, x2: tx, y2: sinY });
    op(s.sinConn, gVis);

    // cos: swing the horizontal leg up onto the y-axis, then carry it across
    const cv = f.visible([3]);
    const cx0 = Math.cos(thTrace);
    const ex = CX;
    const ey = CY - x * U;
    const rr = Math.abs(x) * U;
    if (rr > 4) {
      // quarter turn anticlockwise about O from the foot (px, CY) to (CX, CY − x·U)
      set(s.swing, { d: `M${px.toFixed(1)},${CY} A${rr.toFixed(1)},${rr.toFixed(1)} 0 0 0 ${ex.toFixed(1)},${ey.toFixed(1)}` });
    } else set(s.swing, { d: '' });
    op(s.swing, cv);
    set(s.swingDot, { cx: ex, cy: ey });
    op(s.swingDot, cv);
    const cosY = gy(cx0);
    set(s.cosDot, { cx: tx, cy: cosY });
    op(s.cosDot, cv);
    set(s.cosBar, { x1: tx, y1: CY, x2: tx, y2: cosY });
    s.cosBar.setAttribute('opacity', (0.55 * cv).toFixed(3));
    set(s.cosConn, { x1: ex, y1: ey, x2: tx, y2: cosY });
    op(s.cosConn, cv);

    // ---------- HUD ----------
    // rebuilt on step change so the rows always appear in the same order (cosmetic only)
    if (s.hudStep !== f.step) {
      ctx.hud.clear();
      s.hudStep = f.step;
    }
    const deg = (theta * 180) / Math.PI;
    if (f.step === 1 || f.step === 2) ctx.hud.math('f', '\\sin\\theta = \\dfrac{\\text{opposite}}{\\text{hypotenuse}} = \\dfrac{\\text{height}}{1}');
    if (f.step === 3) ctx.hud.math('f', 'P = (\\cos\\theta,\\ \\sin\\theta)');
    if (f.step === 4) ctx.hud.math('f', 'y = A\\sin k\\theta');
    ctx.hud.value('deg', 'θ in degrees', deg, '°', 0);
    ctx.hud.value('rad', 'θ in radians', theta, 'rad', 2);
    if (f.step >= 1 && f.step <= 3) ctx.hud.value('sin', 'sin θ', Math.sin(theta), '', 2);
    if (f.step === 3) ctx.hud.value('cos', 'cos θ', Math.cos(theta), '', 2);
    if (f.step === 4) {
      ctx.hud.value('y', 'y = A sin kθ', f.params.A * Math.sin(f.params.k * theta), '', 2);
      ctx.hud.value('A', 'Amplitude A', f.params.A, '', 1);
      ctx.hud.value('T', 'Period 2π/k', 360 / f.params.k, '°', 0);
    }
  },
};
