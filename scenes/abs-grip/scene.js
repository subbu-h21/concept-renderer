// Why locked wheels slide: tyre grip against slip.
//
// Left: a tyre on a road seen from the side. The road moves at the car's speed; the tyre turns at
// (1 - slip) of that, so at 0% slip the tread matches the road and at 100% the tyre stops turning and
// the road slides under it. Right: grip against slip for the chosen road surface.
// Braking grip: the Burckhardt tyre model, mu(s) = c1 (1 - e^(-c2 s)) - c3 s (standard published fits for
// dry/wet asphalt and snow). Sideways (steering) grip: a simplified fall-off with braking slip,
// mu_side = mu_peak * e^(-4.5 s) — the "friction circle" idea, not a full combined-slip model.

const SURFACES = [
  { name: 'Dry asphalt', c: [1.28, 23.99, 0.52] },
  { name: 'Wet asphalt', c: [0.857, 33.82, 0.347] },
  { name: 'Snow', c: [0.1946, 94.13, 0.0646] },
];
const muX = (c, s) => Math.max(0, c[0] * (1 - Math.exp(-c[1] * s)) - c[2] * s);
const peakOf = (c) => {
  let best = { s: 0, mu: 0 };
  for (let i = 1; i <= 1000; i++) {
    const s = i / 1000, m = muX(c, s);
    if (m > best.mu) best = { s, mu: m };
  }
  return best;
};
const muY = (c, s) => peakOf(c).mu * Math.exp(-4.5 * s);

const TYRE = { x: 400, y: 392, r: 178 };
const ROAD_Y = TYRE.y + TYRE.r;
const V_PX = 300; // road speed on screen, px/s

export default {
  title: 'Grip and slip: why a locked wheel slides',
  kind: '2d',
  params: {
    slip: { label: 'Slip (your turn)', min: 0, max: 100, value: 15, step: 1, unit: '%' },
    road: { label: 'Road: dry · wet · snow', min: 0, max: 2, value: 1, step: 1 },
    tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'A rolling tyre grips', caption: 'The bit of tyre touching the road is, for that moment, standing still on it.', duration: 2 },
    { title: 'Brake a little: more grip', caption: 'The wheel turns a little slower than the car moves: that is slip. Grip rises to a peak at about 10–20% slip.', duration: 11.2 },
    { title: 'Brake too hard: the wheel locks', caption: '100% slip: the wheel has stopped, the tyre rubs over the road, and grip falls.', duration: 9 },
    { title: 'A sliding tyre cannot steer', caption: 'Sideways grip, which steers the car, almost disappears when the tyre slides.', duration: 9.8 },
    { title: 'The sweet spot', caption: 'Best braking is near the peak. ABS keeps each wheel there by easing off the brake whenever it starts to lock.', duration: 2 },
    { title: 'Your turn', caption: 'Drag the slip slider and change the road surface.', duration: 1 },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const W = ctx.W;

    // ---------------------------------------------------------------- road (moving) and tyre (turning)
    const roadG = ctx.g();
    ctx.rect(60, ROAD_Y, 560, 70, { fill: '#2a2e34' }, roadG);
    ctx.line(60, ROAD_Y, 620, ROAD_Y, { stroke: '#7d8794', width: 2 }, roadG);
    const dashes = ctx.g(roadG);
    for (let i = 0; i < 16; i++) ctx.rect(i * 100, ROAD_Y + 30, 50, 8, { fill: '#c9ced6', r: 2 }, dashes);
    // clip the dashes to the road
    const clipId = 'roadclip';
    const defs = ctx.el('defs', {}, ctx.svg);
    const cp = ctx.el('clipPath', { id: clipId }, defs);
    ctx.el('rect', { x: 60, y: ROAD_Y, width: 560, height: 70 }, cp);
    dashes.setAttribute('clip-path', `url(#${clipId})`);

    const tyreG = ctx.g();
    tyreG.setAttribute('transform', `translate(${TYRE.x},${TYRE.y})`);
    const spin = ctx.g(tyreG);
    ctx.circle(0, 0, TYRE.r, { fill: '#17191c', stroke: '#2f343b', width: 3 }, spin);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const b = ctx.rect(-9, -TYRE.r - 1, 18, 26, { fill: '#2b3037', r: 3 }, spin);
      b.setAttribute('transform', `rotate(${(a * 180) / Math.PI})`);
    }
    ctx.circle(0, 0, TYRE.r - 34, { fill: '#202328' }, spin);
    ctx.circle(0, 0, 100, { fill: ctx.metal('#c9ced6', '#7c838d') }, spin);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.circle(Math.cos(a) * 58, Math.sin(a) * 58, 13, { fill: '#5d646e' }, spin);
    }
    ctx.circle(0, 0, 26, { fill: '#3d434b' }, spin);
    // one bright tread block so the eye can follow the rotation
    const tag = ctx.rect(-9, -TYRE.r - 1, 18, 26, { fill: theme.accent, r: 3 }, spin);
    void tag;

    // contact patch and the scuffing that appears when it slides
    const patch = ctx.rect(TYRE.x - 46, ROAD_Y - 3, 92, 7, { fill: theme.ok, r: 3 });
    const smear = ctx.g();
    for (let i = 0; i < 7; i++) ctx.line(TYRE.x - 60 - i * 26, ROAD_Y + 6 + (i % 3) * 7, TYRE.x - 20 - i * 26, ROAD_Y + 6 + (i % 3) * 7, { stroke: '#e6e9ee', width: 2.5 }, smear);

    // arrows: car speed, wheel-edge speed, braking grip
    const carV = ctx.arrow(TYRE.x, 104, TYRE.x + 200, 104, { color: theme.flow, width: 6 });
    const carVText = ctx.text(TYRE.x, 82, 'Car speed', { size: 24, fill: theme.flow, anchor: 'middle' });
    const rimV = ctx.arrow(TYRE.x, TYRE.y - TYRE.r - 26, TYRE.x + 200, TYRE.y - TYRE.r - 26, { color: theme.accent, width: 6 });
    const rimVText = ctx.text(TYRE.x, TYRE.y - TYRE.r - 48, 'Speed of the tyre’s edge', { size: 22, fill: theme.accent, anchor: 'middle' });
    const grip = ctx.arrow(TYRE.x, ROAD_Y + 46, TYRE.x - 200, ROAD_Y + 46, { color: theme.force, width: 8 });
    const gripText = ctx.text(TYRE.x - 10, ROAD_Y + 100, 'Braking grip', { size: 24, fill: theme.force, anchor: 'end' });

    // ---------------------------------------------------------------- the two grips as bars
    const barX = [640, 735], barTop = 210, barH = 330, barW = 60;
    const bars = barX.map((x, i) => {
      ctx.rect(x, barTop, barW, barH, { fill: '#1d2228', stroke: '#2f3740', width: 2, r: 6 });
      const fill = ctx.rect(x, barTop + barH, barW, 0, { fill: i ? theme.flow : theme.force, r: 6 });
      ctx.text(x + barW / 2, barTop + barH + 34, i ? 'Steering' : 'Braking', { size: 20, fill: i ? theme.flow : theme.force, anchor: 'middle' });
      ctx.text(x + barW / 2, barTop + barH + 58, 'grip', { size: 20, fill: i ? theme.flow : theme.force, anchor: 'middle' });
      return fill;
    });

    // ---------------------------------------------------------------- the grip curves
    const plot = ctx.plot({ x: 930, y: 150, w: 580, h: 400, xDomain: [0, 100], yDomain: [0, 1.3], xLabel: 'Slip: how much slower the wheel turns than the car (%)', yLabel: 'Grip (friction coefficient μ)', ticks: 5 });
    const band = ctx.rect(plot.toX(8), 150, plot.toX(20) - plot.toX(8), 400, { fill: theme.ok, opacity: 0.16 }, plot.el);
    plot.el.insertBefore(band, plot.el.firstChild?.nextSibling ?? null);
    const bandText = ctx.text(plot.toX(14), 178, 'ABS zone', { size: 20, fill: theme.ok, anchor: 'middle', weight: 600 }, plot.el);
    const others = SURFACES.map(() => plot.series('#3d4650', 2));
    const curveX = plot.series(theme.force, 4);
    const curveY = plot.series(theme.flow, 4);
    const mX = plot.marker(theme.force);
    const mY = plot.marker(theme.flow);
    const legendX = ctx.text(930, 660, '— braking grip', { size: 22, fill: theme.force, weight: 600 });
    const legendY = ctx.text(1110, 660, '— sideways (steering) grip', { size: 22, fill: theme.flow, weight: 600 });
    const legend = ctx.text(930, 120, '', { size: 24, fill: theme.ink, weight: 600 });
    void legendX;
    const peakNote = ctx.callout(0, 0, 'Most grip', { dx: 60, dy: -70, steps: [1, 2, 3, 4, 5], color: theme.ok });
    const lockNote = ctx.callout(0, 0, 'Locked: less grip', { dx: -150, dy: -90, steps: [2, 3, 4, 5], color: theme.force });
    const steerNote = ctx.callout(0, 0, 'Sideways grip: almost none', { dx: -250, dy: -40, steps: [3, 4, 5], color: theme.flow });

    return { legendY, tyreG, spin, dashes, patch, smear, carV, carVText, rimV, rimVText, grip, gripText, bars, barTop, barH, plot, band, bandText, others, curveX, curveY, mX, mY, legend, peakNote, lockNote, steerNote, angle: 0, lastRoad: -1, W };
  },

  update(ctx, s, f) {
    const { theme } = ctx;
    const tech = f.params.tech >= 0.5;
    const roadI = Math.round(f.params.road);
    const surf = SURFACES[roadI];
    const c = surf.c;
    const peak = peakOf(c);

    // ---- slip for this step
    const ease = (x) => { const k = Math.min(Math.max(x, 0), 1); return k * k * (3 - 2 * k); };
    let slip;
    if (f.step === 0) slip = 0.02;
    else if (f.step === 1) slip = 0.02 + (peak.s - 0.02) * ease(f.t * 1.4);
    else if (f.step === 2) slip = peak.s + (1 - peak.s) * ease(f.t * 1.6);
    else if (f.step === 3) slip = 1;
    else if (f.step === 4) slip = 1 + (0.08 + 0.12 * (0.5 + 0.5 * Math.sin(f.time * 2 * Math.PI * 0.7)) - 1) * ease(f.t * 1.5); // eases off, then hunts round the peak
    else slip = f.params.slip / 100;
    const mx = muX(c, slip), my = muY(c, slip);

    // ---- curves (only redrawn when the road changes)
    if (s.lastRoad !== roadI) {
      s.lastRoad = roadI;
      SURFACES.forEach((o, i) => (i === roadI ? s.others[i].set([]) : s.others[i].fn((x) => muX(o.c, x / 100), 200)));
      s.curveX.fn((x) => muX(c, x / 100), 300);
      s.curveY.fn((x) => muY(c, x / 100), 300);
    }
    const showSide = f.visible([3, 4, 5]);
    s.curveY.el.setAttribute('opacity', showSide);
    s.mX.set(slip * 100, mx, tech ? `μ = ${mx.toFixed(2)}` : '');
    s.mY.set(slip * 100, my, tech ? `μ = ${my.toFixed(2)}` : '');
    s.mY.opacity = showSide;
    s.legend.textContent = surf.name;
    s.legendY.setAttribute('opacity', showSide);
    const bandK = f.visible([4, 5]);
    s.band.setAttribute('opacity', 0.16 * bandK);
    s.bandText.setAttribute('opacity', bandK);
    s.peakNote.moveTo(s.plot.toX(peak.s * 100), s.plot.toY(peak.mu));
    s.lockNote.moveTo(s.plot.toX(100), s.plot.toY(muX(c, 1)));
    s.steerNote.moveTo(s.plot.toX(100), s.plot.toY(muY(c, 1)));

    // ---- the tyre: road moves at the car's speed, tyre edge at (1 - slip) of it
    const rimSpeed = V_PX * (1 - slip);
    s.angle += (rimSpeed / 178) * f.dt; // (cosmetic: speed changes between steps)
    s.spin.setAttribute('transform', `rotate(${((s.angle * 180) / Math.PI) % 360})`);
    s.dashes.setAttribute('transform', `translate(${-((V_PX * f.time) % 100)},0)`);
    const slide = Math.min(Math.max((slip - 0.35) / 0.5, 0), 1);
    s.smear.setAttribute('opacity', slide * (0.55 + 0.25 * Math.sin(f.time * 40)));
    s.patch.setAttribute('fill', slide > 0.5 ? theme.force : theme.ok);

    // arrows scaled from the numbers (200 px = car speed; 200 px = grip 1.0)
    s.carV.set(TYRE.x - 100, 104, TYRE.x + 100, 104);
    const rimL = 200 * (1 - slip);
    s.rimV.set(TYRE.x - 100, TYRE.y - TYRE.r - 26, TYRE.x - 100 + Math.max(rimL, 2), TYRE.y - TYRE.r - 26);
    s.rimV.opacity = rimL > 4 ? 1 : 0;
    s.rimVText.textContent = tech ? `Tyre edge speed ωr = ${Math.round(50 * (1 - slip))} km/h` : rimL > 4 ? 'Speed of the tyre’s edge' : 'Tyre edge: not moving (locked)';
    s.carVText.textContent = tech ? 'Car speed v = 50 km/h' : 'Car speed';
    const gL = 200 * mx;
    s.grip.set(TYRE.x, 646, TYRE.x - Math.max(gL, 2), 646);
    s.gripText.textContent = tech ? `Braking force = μN, μ = ${mx.toFixed(2)}` : 'Braking grip';
    // bars, full height = grip 1.3
    const bx = (i, v, op = 1) => {
      const h = (s.barH * Math.min(v, 1.3)) / 1.3;
      s.bars[i].setAttribute('y', s.barTop + s.barH - h);
      s.bars[i].setAttribute('height', h);
      s.bars[i].setAttribute('opacity', op);
    };
    bx(0, mx);
    bx(1, my, 0.35 + 0.65 * showSide);

    // ---- HUD
    const hud = ctx.hud;
    hud.value('road', 'Road', surf.name);
    hud.value('slip', tech ? 'Slip $s$' : 'Slip', Math.round(slip * 100), '%', 0);
    if (tech) {
      hud.math('sdef', 's = \\dfrac{v - \\omega r}{v}');
      hud.math('mu', '\\mu(s) = c_1\\left(1 - e^{-c_2 s}\\right) - c_3 s');
      hud.value('mux', 'Braking $\\mu$', mx, '', 2);
      hud.value('decel', 'Deceleration $\\mu g$', mx * 9.81, 'm/s²', 1);
      hud.value('muy', 'Steering $\\mu$', my, '', 2);
      hud.remove('gripPct');
    } else {
      ['sdef', 'mu', 'mux', 'decel', 'muy'].forEach((k) => hud.remove(k));
      hud.value('gripPct', 'Braking grip', Math.round((mx / peak.mu) * 100), '% of best', 0);
    }
  },
};
