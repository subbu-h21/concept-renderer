// Braking force, stopping distance and braking efficiency (BMEE213E Module 5, slides 7, 9, 11–16, 25)
//
// Notation follows the slides:
//   m vehicle mass (kg), U initial braking speed (km/h), V = U/3.6 (m/s),
//   s braking (stopping) distance (m), F average braking force (N), η braking efficiency (%).
//   Slide 11:  F s = ½ m V²            →  F = m V² / 2s
//   Slide 12:  s = U²/2g ≈ 0.004 U²     (U in km/h, 100 % efficiency)
//   Slide 15:  s = U²/2gη  →  η = 0.4 U² / s  %
//   Slide 9:   total = reaction (≈0.75 s) + system lag (≈0.4 s) + braking distance
// The 0.004 / 0.4 constants of the slides are used throughout so the numericals
// come out exactly as in class (14.4 m, 72 %). The exact constant is 1/(2·9.81·3.6²) = 0.00393.

const G = 9.81;
const LAG = 0.4; // s, pedal → brakes applied at the wheels (slide 9)

/** Everything from the slide equations. eta is a fraction (1 = 100 %). kR = 1 includes reaction + lag. */
function solve({ m, U, eta, tr, kR }) {
  const V = U / 3.6;
  const s = (0.004 * U * U) / eta; // braking distance, slide 12/15
  const KE = 0.5 * m * V * V; // slide 11
  const F = KE / s; // average braking force
  const a = (V * V) / (2 * s); // uniform retardation
  const t1 = tr * kR;
  const t2 = t1 + LAG * kR;
  const dr = V * t1;
  const dl = V * LAG * kR;
  const tb = (2 * s) / V;
  return { V, s, KE, F, a, t1, t2, dr, dl, tb, total: dr + dl + s, T: t2 + tb, m, U, eta };
}

/** Position, speed and phase of a car `tau` seconds after the event starts. */
function kin(L, tau) {
  if (tau < L.t1) return { x: L.V * tau, v: L.V, phase: 'reacting' };
  if (tau < L.t2) return { x: L.dr + L.V * (tau - L.t1), v: L.V, phase: 'system lag' };
  if (tau < L.t2 + L.tb) {
    const tt = tau - L.t2;
    return { x: L.dr + L.dl + L.V * tt - 0.5 * L.a * tt * tt, v: Math.max(L.V - L.a * tt, 0), phase: 'braking' };
  }
  return { x: L.total, v: 0, phase: 'stopped' };
}

// layout
const X0 = 250; // start position of the front bumper (px)
const TRACK = 1180; // px available for the longest stop
const ROAD = 425; // main lane road surface y
const ROAD2 = 256; // comparison lane road surface y
const PL = { x: 150, y: 632, w: 480, h: 138 }; // plot box
const YMAX = 120; // m, distance plot range

const PHASE_COLOR = { reacting: '#b392ff', 'system lag': '#9fb0c4', braking: '#ff5d5d', stopped: '#5ee39b' };

export default {
  title: 'Braking force, stopping distance and braking efficiency',
  kind: '2d',
  params: {
    m: { label: 'Vehicle mass m', min: 500, max: 3000, step: 50, value: 800, unit: 'kg' },
    U: { label: 'Initial speed U', min: 10, max: 120, step: 1, value: 60, unit: 'km/h' },
    eta: { label: 'Braking efficiency η', min: 20, max: 100, step: 1, value: 72, unit: '%' },
    tr: { label: 'Driver reaction time', min: 0.3, max: 2, step: 0.05, value: 0.75, unit: 's' },
  },
  steps: [
    { title: 'Kinetic energy becomes work: Fs = ½mV²', caption: 'To stop the car, the brakes must do work equal to its kinetic energy. Watch the KE bar drain while the work-done bar fills — they always add up to ½mV².', duration: 1.5 },
    { title: 'Average braking force F = mV²/2s', caption: 'For the same kinetic energy, a shorter stopping distance needs a proportionally larger force: F × s is fixed. Move the efficiency slider to slide along the curve.', duration: 1.5 },
    { title: 'Minimum stopping distance at 100 %: s = U²/2g ≈ 0.004U²', caption: 'With perfect brakes (η = 100 %, i.e. μ = 1) the retardation is g. The upper car travels at half the speed: it stops in one quarter of the distance — distance goes with U².', duration: 2 },
    { title: 'Braking efficiency η = 0.4U²/s %', caption: 'Real brakes give less retardation than g, so the car needs a longer distance. η = F/W: the braking force as a percentage of the vehicle weight.', duration: 1.8 },
    { title: 'Total distance = reaction + system lag + braking', caption: 'Before any braking, the car covers ground at full speed while the driver reacts (≈ 0.75 s) and the system responds (≈ 0.4 s). These grow only with U, braking grows with U².', duration: 2 },
    { title: 'Numerical 1: 800 kg at 36 km/h, stopped in 20 m', caption: 'V = 10 m/s, so KE = ½ × 800 × 10² = 40 kJ. Spread over 20 m, the average braking force is 40 000 / 20 = 2000 N.', duration: 1.8 },
    { title: 'Numericals 2 & 3: 60 km/h — ideal vs real brakes', caption: 'Ideal brakes stop from 60 km/h in 0.004 × 60² = 14.4 m. If a real car needs 20 m, its efficiency is 0.4 × 60² / 20 = 72 %.', duration: 1.8 },
  ],

  setup(ctx) {
    const { theme } = ctx;
    ctx.text(80, 70, 'Braking force & stopping distance', { size: 40, weight: 700 });
    const sub = ctx.text(80, 112, '', { size: 24, fill: theme.accent, weight: 600 });

    // ---- roads ----
    const lane2 = ctx.g();
    const mkRoad = (y, parent) => {
      ctx.rect(60, y, 1420, 26, { fill: '#161c23' }, parent);
      ctx.line(60, y, 1480, y, { stroke: '#56606b', width: 4 }, parent);
    };
    mkRoad(ROAD2, lane2);
    mkRoad(ROAD, ctx.root);
    // start line (brake event begins here)
    ctx.line(X0, ROAD - 6, X0, ROAD + 30, { stroke: theme.inkDim, width: 2, dash: '4 4' });

    // distance ticks (metres) under the main road
    const ticks = [];
    for (let i = 0; i < 16; i++) {
      const ln = ctx.line(0, ROAD + 26, 0, ROAD + 36, { stroke: theme.inkDim, width: 2 });
      const tx = ctx.text(0, ROAD + 50, '', { size: 18, anchor: 'middle', fill: theme.inkDim, mono: true });
      ticks.push({ ln, tx });
    }

    // ---- distance split bar ----
    const BY = ROAD + 72;
    const segR = ctx.rect(X0, BY, 0, 26, { fill: theme.violet, r: 4 });
    const segL = ctx.rect(X0, BY, 0, 26, { fill: '#9fb0c4', r: 4 });
    const segB = ctx.rect(X0, BY, 0, 26, { fill: theme.force, r: 4 });
    const tR = ctx.text(0, BY + 50, '', { size: 21, anchor: 'middle', fill: theme.violet, weight: 600 });
    const tL = ctx.text(0, BY + 80, '', { size: 21, anchor: 'middle', fill: '#9fb0c4', weight: 600 });
    const tB = ctx.text(0, BY + 50, '', { size: 21, anchor: 'middle', fill: theme.force, weight: 600 });
    const tTot = ctx.text(0, BY + 13, '', { size: 22, fill: theme.ok, weight: 700, mono: true });
    // comparison lane bar
    const seg2 = ctx.rect(X0, ROAD2 + 34, 0, 14, { fill: theme.ok, r: 4, opacity: 0.8 }, lane2);
    const t2 = ctx.text(0, ROAD2 + 41, '', { size: 20, fill: theme.ok, weight: 600, mono: true }, lane2);

    // ---- cars ----
    const mkCar = (parent, ghost) => {
      const g = ctx.g(parent);
      const body = ctx.g(g);
      const stroke = ghost ? theme.ok : '#7fa7cf';
      ctx.path('M-175,-24 L-175,-56 Q-173,-66 -160,-68 L-128,-70 L-100,-100 L-52,-100 L-24,-70 L-8,-66 Q2,-62 2,-50 L2,-24 Z', { fill: ghost ? '#16261e' : '#2b3a4a', stroke, width: 3 }, body);
      ctx.path('M-120,-73 L-97,-95 L-56,-95 L-34,-73 Z', { fill: '#141c25', stroke, width: 2 }, body);
      ctx.line(-77, -95, -77, -73, { stroke, width: 3 }, body);
      const wheels = [];
      for (const wx of [-138, -40]) {
        const w = ctx.g(g);
        ctx.circle(0, 0, 22, { fill: '#15181c', stroke: '#3c444d', width: 7 }, w);
        ctx.line(-12, 0, 12, 0, { stroke: '#8a949e', width: 3 }, w);
        ctx.line(0, -12, 0, 12, { stroke: '#8a949e', width: 3 }, w);
        wheels.push({ w, wx });
      }
      const label = ctx.text(-86, -110, '', { size: 22, anchor: 'middle', weight: 700, mono: true }, g);
      return { g, body, wheels, label };
    };
    const car2 = mkCar(lane2, true);
    const car = mkCar(ctx.root, false);
    const Farrow = ctx.arrow(0, 0, 0, 0, { color: theme.force });
    const Ftext = ctx.text(0, 0, 'F', { size: 26, weight: 700, fill: theme.force, anchor: 'end' });

    ctx.callout(X0 + 2, ROAD + 6, 'Brakes applied', { dx: -30, dy: 52, steps: [0, 1] });
    const cStop = ctx.callout(0, 0, 'Car stops', { dx: 30, dy: 86, steps: [0, 1] });

    // ---- plots ----
    const plotA = ctx.plot({ ...PL, xDomain: [0, 100], yDomain: [0, 30], yLabel: 'F (kN)', ticks: 5 });
    ctx.text(PL.x - 70, 604, 'Average braking force F vs braking distance s (m)', { size: 22, fill: theme.inkDim }, plotA.el);
    const curveA = plotA.series(theme.force, 4);
    const dotA = plotA.marker(theme.accent);

    const plotB = ctx.plot({ ...PL, xDomain: [0, 120], yDomain: [0, YMAX], yLabel: 'distance (m)', ticks: 6 });
    ctx.text(PL.x - 70, 604, 'Distance vs initial speed U (km/h)', { size: 22, fill: theme.inkDim }, plotB.el);
    const curve100 = plotB.series(theme.ok, 4);
    const curveEta = plotB.series(theme.force, 4);
    const curveTot = plotB.series(theme.violet, 4);
    const legend = {
      ok: ctx.text(PL.x + 16, PL.y + 18, '— braking, η = 100 %', { size: 20, fill: theme.ok, weight: 600 }, plotB.el),
      eta: ctx.text(PL.x + 16, PL.y + 44, '', { size: 20, fill: theme.force, weight: 600 }, plotB.el),
      tot: ctx.text(PL.x + 16, PL.y + 70, '— total incl. reaction + lag', { size: 20, fill: theme.violet, weight: 600 }, plotB.el),
    };
    const dotB = plotB.marker(theme.accent);
    const dotB2 = plotB.marker(theme.ok);

    // ---- worked numericals ----
    const mkPanel = (lines) => {
      const g = ctx.g();
      lines.forEach(([txt, col, w], i) => ctx.text(90, 612 + i * 38, txt, { size: 23, fill: col ?? theme.ink, weight: w ?? 500 }, g));
      return g;
    };
    const num1 = mkPanel([
      ['Numerical 1 — m = 800 kg, U = 36 km/h (V = 10 m/s), s = 20 m', theme.accent, 700],
      ['(a)  KE = ½mV² = ½ × 800 × 10²  =  40 000 J = 40 kJ'],
      ['(b)  F = mV²/2s = 40 000 / 20  =  2000 N'],
      ['Check: η = 0.4 × 36² / 20 ≈ 26 %  — weak braking', theme.inkDim],
      ['Same 20 m from 72 km/h (2×U) would need 4× F = 8000 N', theme.inkDim],
    ]);
    const num23 = mkPanel([
      ['Numerical 2 — U = 60 km/h, ideal brakes (η = 100 %)', theme.ok, 700],
      ['s = 0.004 U² = 0.004 × 60²  =  14.4 m'],
      ['Numerical 3 — U = 60 km/h, stops in s = 20 m', theme.force, 700],
      ['η = 0.4 U² / s = 0.4 × 60² / 20  =  72 %'],
      ['Check: 14.4 m / 20 m = 0.72 — same answer', theme.inkDim],
    ]);

    // ---- energy panel ----
    const EX = 760;
    const EW = 480;
    const energy = ctx.g();
    ctx.text(EX, 640, 'Kinetic energy ½mv²', { size: 22, fill: theme.ink }, energy);
    const keVal = ctx.text(EX + EW, 640, '', { size: 22, anchor: 'end', fill: theme.accent, mono: true, weight: 600 }, energy);
    ctx.rect(EX, 658, EW, 28, { fill: '#1b2229', r: 6 }, energy);
    const keBar = ctx.rect(EX, 658, EW, 28, { fill: theme.accent, r: 6 }, energy);
    ctx.text(EX, 724, 'Work done by brakes F·x  (→ heat)', { size: 22, fill: theme.ink }, energy);
    const wVal = ctx.text(EX + EW, 724, '', { size: 22, anchor: 'end', fill: theme.force, mono: true, weight: 600 }, energy);
    ctx.rect(EX, 742, EW, 28, { fill: '#1b2229', r: 6 }, energy);
    const wBar = ctx.rect(EX, 742, 0, 28, { fill: theme.force, r: 6 }, energy);

    return { sub, lane2, ticks, segR, segL, segB, tR, tL, tB, tTot, seg2, t2, car, car2, Farrow, Ftext, cStop, plotA, curveA, dotA, plotB, curve100, curveEta, curveTot, legend, dotB, dotB2, num1, num23, keVal, keBar, wVal, wBar, EX, EW, lastStep: -1 };
  },

  update(ctx, s, f) {
    const { theme } = ctx;
    const P = f.params;
    // effective inputs per step: steps 5 and 6 are the numerical presets
    const eta1 = 0.4 * 36 * 36 / 20 / 100; // Numerical 1: implied efficiency for 20 m at 36 km/h
    const m = f.track([P.m, P.m, P.m, P.m, P.m, 800, 800]);
    const U = f.track([P.U, P.U, P.U, P.U, P.U, 36, 60]);
    const eta = f.track([P.eta, P.eta, 100, P.eta, P.eta, eta1 * 100, 72]) / 100;
    const kR = f.track([0, 0, 0, 0, 1, 0, 0]);
    const main = solve({ m, U, eta, tr: P.tr, kR });
    // comparison lane: half speed at 100 % (step 2) / Numerical 2 (step 6)
    const U2 = f.step === 6 ? 60 : P.U / 2;
    const ghost = solve({ m, U: U2, eta: 1, tr: P.tr, kR: 0 });
    const g2 = f.visible([2, 6]);

    // ---- scale & clock ----
    const D = Math.max(main.total, g2 > 0.01 ? ghost.total : 0, 5);
    const pxm = TRACK / (D * 1.12);
    const period = Math.max(main.T, g2 > 0.01 ? ghost.T : 0) + 1.6;
    const tau = f.time % period;

    // ticks
    const nice = [1, 2, 5, 10, 20, 25, 50, 100];
    const stepM = nice.find((n) => (D * 1.12) / n <= 9) ?? 100;
    s.ticks.forEach((tk, i) => {
      const xm = i * stepM;
      const px = X0 + xm * pxm;
      const on = px <= X0 + TRACK + 1;
      const last = on && X0 + (i + 1) * stepM * pxm > X0 + TRACK + 1;
      tk.ln.setAttribute('x1', String(px));
      tk.ln.setAttribute('x2', String(px));
      tk.tx.setAttribute('x', String(px));
      tk.tx.textContent = on ? (last ? `${xm} m` : String(xm)) : '';
      tk.ln.setAttribute('opacity', on ? '1' : '0');
    });

    // ---- cars ----
    const poseCar = (c, L, k, tag) => {
      const front = X0 + k.x * pxm;
      c.g.setAttribute('transform', `translate(${front.toFixed(1)},0)`);
      const dive = k.phase === 'braking' ? Math.min(1, L.a / G) * 2.2 : 0; // nose dive, exaggerated
      c.body.setAttribute('transform', `rotate(${dive.toFixed(2)},-40,-22)`);
      for (const { w, wx } of c.wheels) w.setAttribute('transform', `translate(${wx},-22) rotate(${((k.x / 0.3) * 57.3) % 360})`);
      c.label.textContent = `${tag}${(k.v * 3.6).toFixed(0)} km/h · ${k.phase}`;
      c.label.setAttribute('fill', PHASE_COLOR[k.phase]);
      return front;
    };
    const k = kin(main, tau);
    const front = poseCar(s.car, main, k, f.step === 6 ? 'Num 3: ' : f.step === 2 ? 'U: ' : '');
    s.car.g.setAttribute('transform', `translate(${front.toFixed(1)},${ROAD})`);
    const kg = kin(ghost, tau);
    const front2 = poseCar(s.car2, ghost, kg, f.step === 6 ? 'Num 2: ' : 'U/2: ');
    s.car2.g.setAttribute('transform', `translate(${front2.toFixed(1)},${ROAD2})`);
    s.lane2.setAttribute('opacity', String(g2));

    // braking force on the tyres, opposing motion (scaled 7 px per kN)
    const fLen = Math.min(Math.max((main.F / 1000) * 7, 30), 220);
    const fOn = k.phase === 'braking' ? 1 : 0;
    // drawn in the road strip, starting under the front tyre contact
    s.Farrow.set(front - 40, ROAD + 13, front - 40 - fLen, ROAD + 13);
    s.Farrow.opacity = fOn;
    s.Ftext.setAttribute('x', String(front - 52 - fLen));
    s.Ftext.setAttribute('y', String(ROAD + 13));
    s.Ftext.setAttribute('opacity', String(fOn));
    s.cStop.moveTo(X0 + main.total * pxm, ROAD + 6);

    // ---- distance split bar ----
    const xr = X0 + main.dr * pxm;
    const xl = xr + main.dl * pxm;
    const xb = xl + main.s * pxm;
    s.segR.setAttribute('width', String(Math.max(xr - X0, 0)));
    s.segL.setAttribute('x', String(xr));
    s.segL.setAttribute('width', String(Math.max(xl - xr, 0)));
    s.segB.setAttribute('x', String(xl));
    s.segB.setAttribute('width', String(Math.max(xb - xl, 0)));
    const rOn = kR > 0.02;
    let lxR = (X0 + xr) / 2;
    let lxB = (xl + xb) / 2;
    if (rOn) {
      lxR = Math.max(lxR, X0 + 60);
      lxB = Math.max(lxB, lxR + 250);
    }
    s.tR.setAttribute('x', String(lxR));
    s.tR.textContent = `Reaction ${main.dr.toFixed(1)} m`;
    s.tR.setAttribute('opacity', String(kR));
    s.tL.setAttribute('x', String(Math.max((xr + xl) / 2, X0 + 60)));
    s.tL.textContent = `Lag ${main.dl.toFixed(1)} m`;
    s.tL.setAttribute('opacity', String(kR));
    s.tB.setAttribute('x', String(lxB));
    s.tB.textContent = `Braking s = ${main.s.toFixed(1)} m`;
    s.tTot.setAttribute('x', String(xb + 12));
    s.tTot.textContent = rOn ? `= ${main.total.toFixed(1)} m` : '';
    s.seg2.setAttribute('width', String(ghost.s * pxm));
    s.t2.setAttribute('x', String(X0 + ghost.s * pxm + 12));
    s.t2.textContent = `s = ${ghost.s.toFixed(1)} m`;

    // ---- energy bars (main car) ----
    const keNow = 0.5 * main.m * k.v * k.v;
    const frac = main.KE > 0 ? keNow / main.KE : 0;
    s.keBar.setAttribute('width', String(s.EW * frac));
    s.wBar.setAttribute('width', String(s.EW * (1 - frac)));
    s.keVal.textContent = `${(keNow / 1000).toFixed(1)} kJ`;
    s.wVal.textContent = `${((main.KE - keNow) / 1000).toFixed(1)} kJ`;

    // ---- plots ----
    const showA = f.visible([0, 1]);
    const showB = f.visible([2, 3, 4]);
    s.plotA.el.setAttribute('opacity', String(showA));
    s.plotB.el.setAttribute('opacity', String(showB));
    s.num1.setAttribute('opacity', String(f.visible([5])));
    s.num23.setAttribute('opacity', String(f.visible([6])));

    const clipPts = (fn, x0, x1, ymax, n = 100) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        const y = fn(x);
        if (y <= ymax && y >= 0) pts.push([x, y]);
      }
      return pts;
    };
    s.curveA.set(clipPts((sv) => main.KE / sv / 1000, 1, 100, 30, 160));
    const inA = main.s <= 100 && main.F / 1000 <= 30;
    s.dotA.set(Math.min(main.s, 100), Math.min(main.F / 1000, 30), `${(main.F / 1000).toFixed(2)} kN`);
    s.dotA.opacity = inA ? 1 : 0;

    const etaP = P.eta / 100;
    s.curve100.set(clipPts((u) => 0.004 * u * u, 0, 120, YMAX));
    const etaVis = f.visible([3, 4]);
    s.curveEta.set(etaVis > 0.01 ? clipPts((u) => (0.004 * u * u) / etaP, 0, 120, YMAX) : []);
    s.legend.eta.textContent = `— braking, η = ${P.eta.toFixed(0)} %`;
    s.legend.eta.setAttribute('opacity', String(etaVis));
    const totVis = f.visible([4]);
    s.curveTot.set(totVis > 0.01 ? clipPts((u) => (u / 3.6) * (P.tr + LAG) + (0.004 * u * u) / etaP, 0, 120, YMAX) : []);
    s.legend.tot.setAttribute('opacity', String(totVis));
    const yB = f.step === 4 ? main.total : main.s;
    s.dotB.set(Math.min(U, 120), Math.min(yB, YMAX), `${yB.toFixed(1)} m`);
    s.dotB.opacity = yB <= YMAX ? 1 : 0;
    s.dotB2.set(P.U / 2, 0.004 * (P.U / 2) ** 2, `${(0.004 * (P.U / 2) ** 2).toFixed(1)} m`);
    s.dotB2.opacity = f.visible([2]);

    s.sub.textContent = [
      'Braking only: brakes applied at the start line',
      'Same energy, shorter distance → bigger force',
      'Perfect brakes, η = 100 % — compare U and U/2',
      `Real brakes, η = ${P.eta.toFixed(0)} %`,
      'Driver reaction + system lag + braking',
      'Preset: m = 800 kg, U = 36 km/h, s = 20 m',
      'Preset: Num 2 (upper lane) vs Num 3 (lower lane)',
    ][f.step];

    // ---- HUD ----
    if (s.lastStep !== f.step) {
      ctx.hud.clear();
      s.lastStep = f.step;
    }
    const hud = ctx.hud;
    if (f.step === 0) {
      hud.math('eq', 'F\\,s = \\tfrac{1}{2} m V^2');
      hud.value('ke', 'Kinetic energy ½mV²', main.KE / 1000, 'kJ', 1);
      hud.value('s', 'Braking distance s', main.s, 'm', 1);
      hud.value('F', 'Average braking force F', main.F, 'N', 0);
    } else if (f.step === 1) {
      hud.math('eq', 'F = \\dfrac{m V^2}{2 s}');
      hud.value('F', 'Braking force F', main.F / 1000, 'kN', 2);
      hud.value('s', 'Braking distance s', main.s, 'm', 1);
      hud.value('w', 'F as % of weight W', (main.F / (main.m * G)) * 100, '%', 0);
    } else if (f.step === 2) {
      hud.math('eq', 's = \\dfrac{U^2}{2g} \\approx 0.004\\,U^2');
      hud.value('s1', `s at ${P.U.toFixed(0)} km/h`, main.s, 'm', 1);
      hud.value('s2', `s at ${(P.U / 2).toFixed(0)} km/h`, ghost.s, 'm', 1);
      hud.value('r', 'Ratio (2× speed)', main.s / ghost.s, '×', 1);
    } else if (f.step === 3) {
      hud.math('eq', '\\eta = \\dfrac{0.4\\,U^2}{s}\\,\\%');
      hud.value('e', 'Efficiency η', eta * 100, '%', 0);
      hud.value('s', 'Braking distance s', main.s, 'm', 1);
      hud.value('s0', 's if η were 100 %', 0.004 * U * U, 'm', 1);
      hud.value('a', 'Retardation', main.a / G, 'g', 2);
    } else if (f.step === 4) {
      hud.math('eq', 'd = U t_r + U t_s + \\dfrac{0.4\\,U^2}{\\eta}');
      hud.value('r', 'Reaction', main.dr, 'm', 1);
      hud.value('l', 'System lag', main.dl, 'm', 1);
      hud.value('b', 'Braking', main.s, 'm', 1);
      hud.value('t', 'Total', main.total, 'm', 1);
    } else if (f.step === 5) {
      hud.math('eq', 'F = \\dfrac{m V^2}{2 s}');
      hud.value('ke', 'KE', main.KE / 1000, 'kJ', 1);
      hud.value('F', 'Average braking force F', main.F, 'N', 0);
      hud.note('n', 'Preset values — sliders apply in steps 1–5.');
    } else {
      hud.math('eq', '\\eta = \\dfrac{0.4\\,U^2}{s}\\,\\%');
      hud.value('s2', 'Num 2: s at η = 100 %', ghost.s, 'm', 1);
      hud.value('e3', 'Num 3: η for s = 20 m', main.eta * 100, '%', 0);
      hud.note('n', 'Preset values — sliders apply in steps 1–5.');
    }
    if (f.step <= 4 && eta < 0.3) hud.note('w', 'η below 30 %: brakes badly worn or road very slippery.');
    else hud.remove('w');
  },
};
