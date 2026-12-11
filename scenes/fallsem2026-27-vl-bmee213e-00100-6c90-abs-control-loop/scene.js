// ABS — components, control loop and pressure-modulation phases (BMEE213E Module 5, slides 69–76)
// Top: the sense → decide → modulate loop (hand-placed flow diagram).
// Bottom: a synthetic but physically consistent ABS stop — vehicle speed, wheel speed and
// wheel-cylinder pressure vs time, with a phase ribbon and a modulator-state panel.
// Everything is posed from a time cursor tc that is a pure function of (step, f.t).

// ---------- the synthetic ABS stop (one pure model) ----------
const V0 = 80;          // km/h at brake application
const DECEL = 20;       // km/h per s  (≈ 5.6 m/s² ≈ 0.57 g, a wet road)
const CYCLE = 0.25;     // s per control cycle → 4 Hz (source: 4–10 Hz; the slow end keeps phases wide enough to label)
const C0 = 0.12;        // s, first impending-lock detection
const T_MAX = 0.75;     // plot time axis
const T_END = 0.74;     // cursor end (third cycle, low-pressure hold)
const P_SCALE = 0.4;    // pressure (bar) → plot units (right axis 0–250 bar)

// wheel-cylinder pressure keyframes [t, bar] — build, hold, reduce, hold, stepped re-apply (slide 76)
const PK = [[0, 0], [C0, 90]];
// slip = vehicle speed − wheel speed (km/h)
const SK = [[0, 0], [0.06, 1], [0.10, 4], [C0, 9]];
// named phase spans written on the ribbon: [t0, t1, name]
const SPANS = [[0, C0, 'build-up']];
for (let c = C0; c < T_MAX + CYCLE; c += CYCLE) {
  PK.push([c + 0.04, 90], [c + 0.10, 40], [c + 0.16, 40], [c + 0.19, 62], [c + 0.22, 62], [c + 0.25, 90]);
  SK.push([c + 0.03, 14], [c + 0.06, 15], [c + 0.09, 12], [c + 0.16, 3], [c + 0.20, 1.5], [c + 0.23, 4], [c + 0.25, 9]);
  SPANS.push([c, c + 0.04, 'hold'], [c + 0.04, c + 0.10, 'reduce'], [c + 0.10, c + 0.16, 'hold'], [c + 0.16, c + 0.25, 'build-up']);
}

function interp(K, t, smooth) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) {
    if (t <= K[i][0]) {
      const [t0, a] = K[i - 1];
      const [t1, b] = K[i];
      let u = (t - t0) / (t1 - t0 || 1);
      if (smooth) u = u * u * (3 - 2 * u);
      return a + (b - a) * u;
    }
  }
  return K[K.length - 1][1];
}
const vehicle = (t) => V0 - DECEL * t;
const pressure = (t) => interp(PK, t, false);
const wheel = (t) => vehicle(t) - interp(SK, t, true);
const lockedWheel = (t) => Math.max(0, V0 * (1 - t / 0.25)); // without ABS: wheel locks in 0.25 s

// phase from the pressure slope: 'build' | 'hold' | 'reduce'
function phaseAt(t) {
  for (let i = 1; i < PK.length; i++) {
    if (t < PK[i][0]) {
      const d = PK[i][1] - PK[i - 1][1];
      return d > 0 ? 'build' : d < 0 ? 'reduce' : 'hold';
    }
  }
  return 'hold';
}

// ---------- hand-placed loop diagram (same look and behaviour as ctx.flowchart) ----------
function buildLoop(ctx, { nodes, edges }) {
  const NW = 250, NH = 92, EDGE = '#5b6875';
  const edgeLayer = ctx.g();
  const nodeLayer = ctx.g();
  const mk = ctx.el('marker', { id: 'abs-loop-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, ctx.svg.querySelector('defs'));
  ctx.el('path', { d: 'M0,0 L10,5 L0,10 z', fill: EDGE }, mk);
  const N = new Map();
  for (const n of nodes) {
    const g = ctx.g(nodeLayer);
    const box = ctx.rect(n.x - NW / 2, n.y - NH / 2, NW, NH, { r: 14, fill: '#161c23', stroke: n.color, width: 2.5 }, g);
    ctx.text(n.x, n.y - 14, n.label, { size: 25, weight: 600, anchor: 'middle' }, g);
    ctx.text(n.x, n.y + 20, n.sub, { size: 19, anchor: 'middle', fill: ctx.theme.inkDim }, g);
    N.set(n.id, { g, box, color: n.color, a: 0 });
  }
  const E = new Map();
  for (const e of edges) {
    const d = e.pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
    const g = ctx.g(edgeLayer);
    const path = ctx.path(d, { stroke: EDGE, width: 3, 'marker-end': 'url(#abs-loop-arrow)' }, g);
    if (e.label) ctx.text(e.lx, e.ly, e.label, { size: 19, fill: ctx.theme.inkDim, anchor: e.anchor ?? 'start' }, g);
    let len = 0;
    for (let i = 1; i < e.pts.length; i++) len += Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]);
    const src = N.get(e.key.split('>')[0]);
    const dots = ctx.dots(path, { count: Math.min(Math.max(Math.round(len / 40), 2), 16), r: 6, color: src.color }, edgeLayer);
    E.set(e.key, { g, dots, a: 0 });
  }
  const mix = (a, b, k) => {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const m = (sh) => Math.round(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * k);
    return `#${((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, '0')}`;
  };
  return {
    node(id, a) { N.get(id).a = a; },
    edge(key, a) { const e = E.get(key); if (e) e.a = a; },
    update(f) {
      const any = [...N.values()].some((n) => n.a > 0.01);
      for (const n of N.values()) {
        n.g.setAttribute('opacity', (any ? 0.35 + 0.65 * n.a : 1).toFixed(3));
        n.box.setAttribute('fill', n.a > 0.01 ? mix('#161c23', n.color, 0.22 * n.a) : '#161c23');
        n.box.setAttribute('stroke-width', String(2.5 + 2 * n.a));
        n.box.style.filter = n.a > 0.01 ? `drop-shadow(0 0 ${(14 * n.a).toFixed(1)}px ${n.color})` : '';
        n.a = 0;
      }
      for (const e of E.values()) {
        e.g.setAttribute('opacity', (any ? 0.35 + 0.65 * e.a : 1).toFixed(3));
        e.dots.update(f.time, 0.35, e.a);
        e.a = 0;
      }
    },
  };
}

// time cursor per step: [start, end]
const T_DET = C0 - 0.001; // just before the ECU acts
const CURSOR = [[0, 0], [0, 0], [0, 0.08], [0.08, T_DET], [T_DET, C0 + 0.155], [C0 + 0.155, T_END]];

export default {
  title: 'ABS — control loop and pressure modulation',
  kind: '2d',
  steps: [
    { title: 'Purpose: stop without locking the wheels', caption: 'In a panic stop a wheel can lock in a fraction of a second. A locked wheel skids, cannot steer and flat-spots the tyre. ABS detects the impending lock and modulates brake pressure to avoid it.', duration: 2 },
    { title: 'Components: sensors, ECU, modulator', caption: 'A speed sensor reads a toothed pole wheel at each wheel. The ECU compares wheel speeds with the vehicle speed. The hydraulic modulator, between master cylinder and wheel cylinders, carries out its commands with solenoid valves.', duration: 1.8 },
    { title: 'Phase 1: pressure build-up', caption: 'No current flows through the solenoid. The inlet valve is open and the outlet valve is held shut by its spring, so master-cylinder pressure passes straight to the wheel cylinder.', duration: 2.5 },
    { title: 'Impending lock detected', caption: 'The wheel slows faster than the vehicle can: slip grows. The ECU sees the wheel deceleration cross its threshold and calculates a reference speed for the vehicle.', duration: 2 },
    { title: 'Phase 2 and 3: hold, then reduce', caption: 'Hold: the inlet closes and pressure stays constant. Reduce: the solenoid is fully energised, the outlet opens, and fluid flows to the accumulator. The return pump sends it back to the master cylinder. The wheel spins back up.', duration: 4 },
    { title: 'The cycle repeats 4–10 times per second', caption: 'Pressure is re-applied in steps until the wheel nears lock again. Here the cycle takes about 0.25 s, or 4 Hz. On a real road the rate depends on surface grip, from 4 to 10 cycles per second.', duration: 6 },
  ],

  async setup(ctx) {
    const { theme } = ctx;
    ctx.text(80, 62, 'Anti-lock braking system (ABS)', { size: 40, weight: 700 });
    ctx.text(80, 104, 'sense → decide → modulate, many times a second', { size: 22, fill: theme.inkDim });

    // ---------- the control loop ----------
    // Hand-placed so the loop reads as a ring: the hydraulic circuit goes round the outside
    // (MC → inlet → wheel cylinder → outlet → accumulator/pump → MC) and the
    // sensing/deciding path (sensor → ECU → valves) sits inside it. No crossings.
    // (ELK flattened this loop into one thin row with tiny text, so it is laid out by hand
    //  in the same visual style as ctx.flowchart.)
    const flow = buildLoop(ctx, {
      nodes: [
        { id: 'mc', x: 300, y: 175, label: 'Master cylinder', sub: 'driver’s pressure', color: theme.force },
        { id: 'inlet', x: 720, y: 175, label: 'Inlet valve', sub: 'open at 0 A', color: theme.ok },
        { id: 'wc', x: 1250, y: 175, label: 'Wheel cylinder', sub: 'brake on the wheel', color: theme.force },
        { id: 'sensor', x: 1250, y: 302, label: 'Wheel speed sensor', sub: 'pole wheel + pickup', color: theme.accent },
        { id: 'ecu', x: 720, y: 302, label: 'ECU', sub: 'compares wheel speeds', color: theme.violet },
        { id: 'outlet', x: 1250, y: 429, label: 'Outlet valve', sub: 'closed at 0 A', color: theme.ok },
        { id: 'pump', x: 300, y: 429, label: 'Accumulator + pump', sub: 'return to master cyl.', color: theme.flow },
      ],
      edges: [
        { key: 'mc>inlet', pts: [[425, 175], [595, 175]] },
        { key: 'inlet>wc', pts: [[845, 175], [1125, 175]] },
        { key: 'wc>sensor', pts: [[1250, 221], [1250, 256]], label: 'wheel speed', lx: 1264, ly: 238 },
        { key: 'sensor>ecu', pts: [[1125, 302], [845, 302]], label: 'speed signal', lx: 985, ly: 284, anchor: 'middle' },
        { key: 'ecu>inlet', pts: [[720, 256], [720, 221]] },
        { key: 'ecu>outlet', pts: [[720, 348], [720, 365], [1190, 365], [1190, 383]], label: 'solenoid command', lx: 955, ly: 382, anchor: 'middle' },
        { key: 'wc>outlet', pts: [[1375, 175], [1450, 175], [1450, 429], [1375, 429]] },
        { key: 'outlet>pump', pts: [[1125, 429], [425, 429]] },
        { key: 'pump>mc', pts: [[300, 383], [300, 221]], label: 'return flow', lx: 314, ly: 302 },
      ],
    });
    // the modulator = inlet + outlet valves + accumulator/pump (named in step 2)
    ctx.callout(845, 210, 'Modulator: solenoid valves', { dx: 30, dy: 28, steps: [1], color: theme.ok });

    // ---------- the trace ----------
    const PX = 170, PY = 552, PW = 880, PH = 206;
    const plot = ctx.plot({ x: PX, y: PY, w: PW, h: PH, xDomain: [0, T_MAX], yDomain: [0, 100], xLabel: 'Time after brake application (s)', yLabel: 'Speed (km/h)', ticks: 5 });
    // right axis for pressure: plot units / P_SCALE
    for (let i = 0; i <= 5; i++) {
      const yv = i * 20;
      ctx.text(PX + PW + 10, plot.toY(yv), String(Math.round(yv / P_SCALE)), { size: 18, fill: theme.force, mono: true, opacity: 0.85 });
    }
    const pl = ctx.text(0, 0, 'Pressure (bar)', { size: 22, anchor: 'middle', fill: theme.force, opacity: 0.85 });
    pl.setAttribute('transform', `translate(${PX + PW + 72},${PY + PH / 2}) rotate(90)`);

    // phase ribbon above the plot, with the phase names written on it
    const RY = PY - 40, RH = 30;
    ctx.rect(PX, RY, PW, RH, { fill: '#1b222b', r: 4 });
    const phaseColor = { build: theme.force, hold: theme.violet, reduce: theme.flow };
    const ribbon = [];
    for (let i = 1; i < PK.length; i++) {
      const t0 = PK[i - 1][0], t1 = PK[i][0];
      if (t0 >= T_MAX) break;
      const ph = phaseAt((t0 + t1) / 2);
      const r = ctx.rect(plot.toX(t0), RY, 0, RH, { fill: phaseColor[ph] });
      ribbon.push({ r, t0, t1 });
    }
    // thin dark separators between named spans so neighbouring labels read as separate blocks
    const spanLabels = [];
    for (const [t0, t1, name] of SPANS) {
      if (t0 >= T_MAX) break;
      const tEnd = Math.min(t1, T_MAX);
      const sep = ctx.line(plot.toX(t0), RY, plot.toX(t0), RY + RH, { stroke: '#0b0e12', width: 2, round: false });
      const txt = ctx.text((plot.toX(t0) + plot.toX(tEnd)) / 2, RY + RH / 2 + 1, name, { size: 20, weight: 700, anchor: 'middle', fill: '#0b0e12' });
      spanLabels.push({ t0, tEnd, sep, txt, need: name.length * 9.5 + 4 });
    }
    // legend — bottom-right, under the state panel (keeps the space above the chart clear)
    const legend = [
      ['Vehicle speed', theme.ink, 1170, 778],
      ['Wheel speed', theme.accent, 1360, 778],
      ['Pressure (right axis)', theme.force, 1170, 808],
    ];
    for (const [name, col, lx, ly] of legend) {
      ctx.line(lx, ly, lx + 30, ly, { stroke: col, width: 4 });
      ctx.text(lx + 38, ly, name, { size: 20, fill: theme.inkDim });
    }

    const vehLine = plot.series(theme.ink, 3);
    vehLine.fn(vehicle, 100);
    const lockLine = plot.series(theme.force, 3);
    lockLine.fn(lockedWheel, 200);
    // dashed: the 'without ABS' locked-wheel curve
    const plotPaths = plot.el.querySelectorAll('path');
    plotPaths[plotPaths.length - 1].setAttribute('stroke-dasharray', '10 8');
    const presLine = plot.series(theme.force, 3.5);
    const wheelLine = plot.series(theme.accent, 4);

    // cursor
    const cur = ctx.g();
    ctx.line(0, PY, 0, PY + PH, { stroke: theme.inkDim, width: 2, dash: '5 6' }, cur);
    const curW = ctx.circle(0, 0, 8, { fill: theme.accent, stroke: '#0b0e12', width: 3 });
    const curP = ctx.circle(0, 0, 7, { fill: theme.force, stroke: '#0b0e12', width: 3 });

    // cycle-period dimension (step 5)
    const dimG = ctx.g();
    const dy = plot.toY(93);
    const d0 = C0 + CYCLE, d1 = C0 + 2 * CYCLE;
    ctx.line(plot.toX(d0), dy - 12, plot.toX(d0), dy + 12, { stroke: theme.ok, width: 2 }, dimG);
    ctx.line(plot.toX(d1), dy - 12, plot.toX(d1), dy + 12, { stroke: theme.ok, width: 2 }, dimG);
    ctx.line(plot.toX(d0), dy, plot.toX(d1), dy, { stroke: theme.ok, width: 2 }, dimG);
    ctx.text(plot.toX(d0) - 14, dy, 'one cycle ≈ 0.25 s  →  4 Hz', { size: 22, weight: 600, fill: theme.ok, anchor: 'end' }, dimG);

    // callouts on the plot
    ctx.callout(plot.toX(0.25), plot.toY(0), 'Without ABS: wheel locks (0 km/h)', { dx: 60, dy: -46, steps: [0], color: theme.force });
    ctx.callout(plot.toX(T_DET), plot.toY(wheel(T_DET)), 'Slip grows → impending lock', { dx: 90, dy: 70, steps: [3], color: theme.accent });


    // ---------- modulator-state panel ----------
    const BX = 1150, BY = PY - 40, BW = 370, BH = 236;
    const panel = ctx.g();
    ctx.rect(BX, BY, BW, BH, { fill: '#121820', stroke: '#2a3440', width: 2, r: 14 }, panel);
    ctx.text(BX + 20, BY + 28, 'Modulator state', { size: 22, weight: 700, fill: theme.inkDim }, panel);
    const phaseTxt = ctx.text(BX + 20, BY + 68, '', { size: 29, weight: 700 }, panel);
    const rows = ['Solenoid current', 'Inlet valve', 'Outlet valve', 'Return pump'];
    const vals = rows.map((r, i) => {
      const y = BY + 112 + i * 34;
      ctx.text(BX + 20, y, r, { size: 21, fill: theme.inkDim }, panel);
      return ctx.text(BX + BW - 20, y, '', { size: 21, weight: 700, anchor: 'end' }, panel);
    });

    return { flow, plot, vehLine, lockLine, presLine, wheelLine, cur, curW, curP, ribbon, spanLabels, dimG, panel, phaseTxt, vals, phaseColor, lockPath: plotPaths[plotPaths.length - 1] };
  },

  update(ctx, s, f) {
    const { flow, plot, theme } = { ...s, theme: ctx.theme };
    const [a, b] = CURSOR[f.step];
    const tc = a + (b - a) * f.t;
    const ph = phaseAt(tc);
    const live = f.step >= 2 ? 1 : 0;

    // ---- traces revealed up to tc ----
    const ptsW = [], ptsP = [];
    const n = Math.max(1, Math.ceil(tc / 0.004));
    for (let i = 0; i <= n; i++) {
      const t = (tc * i) / n;
      ptsW.push([t, wheel(t)]);
      ptsP.push([t, pressure(t) * P_SCALE]);
    }
    s.wheelLine.set(tc > 0 ? ptsW : []);
    s.presLine.set(tc > 0 ? ptsP : []);
    s.lockPath.setAttribute('opacity', String(f.visible([0])));
    for (const r of s.ribbon) {
      const w = Math.max(0, Math.min(tc, r.t1) - r.t0);
      r.r.setAttribute('width', String(plot.toX(r.t0 + w) - plot.toX(r.t0)));
    }
    // a phase name appears once enough of its span has been drawn to hold the word
    for (const L of s.spanLabels) {
      const shown = plot.toX(Math.min(tc, L.tEnd)) - plot.toX(L.t0);
      L.txt.setAttribute('opacity', shown >= L.need ? '1' : '0');
      L.sep.setAttribute('opacity', tc > L.t0 && L.t0 > 0 ? '1' : '0');
    }
    const cx = plot.toX(tc);
    s.cur.setAttribute('transform', `translate(${cx},0)`);
    s.cur.setAttribute('opacity', String(live));
    s.curW.setAttribute('cx', cx); s.curW.setAttribute('cy', plot.toY(wheel(tc)));
    s.curP.setAttribute('cx', cx); s.curP.setAttribute('cy', plot.toY(pressure(tc) * P_SCALE));
    s.curW.setAttribute('opacity', String(live));
    s.curP.setAttribute('opacity', String(live));
    s.dimG.setAttribute('opacity', String(f.visible([5]) * Math.min(1, Math.max(0, (tc - (C0 + 2 * CYCLE)) / 0.05))));

    // ---- panel ----
    s.panel.setAttribute('opacity', String(f.visible([2, 3, 4, 5])));
    const label = { build: 'PRESSURE BUILD-UP', hold: 'PRESSURE HOLD', reduce: 'PRESSURE REDUCTION' }[ph];
    s.phaseTxt.textContent = label;
    s.phaseTxt.setAttribute('fill', s.phaseColor[ph]);
    const st = {
      build: [['0 A (off)', theme.inkDim], ['OPEN', theme.ok], ['CLOSED', theme.inkDim], ['idle', theme.inkDim]],
      hold: [['half', theme.violet], ['CLOSED', theme.inkDim], ['CLOSED', theme.inkDim], ['idle', theme.inkDim]],
      reduce: [['full', theme.flow], ['CLOSED', theme.inkDim], ['OPEN', theme.ok], ['returning fluid', theme.flow]],
    }[ph];
    s.vals.forEach((v, i) => { v.textContent = st[i][0]; v.setAttribute('fill', st[i][1]); });

    // ---- loop lighting ----
    const N = {}, E = {};
    const setN = (id, v) => { N[id] = Math.max(N[id] ?? 0, v); };
    const setE = (k, v) => { E[k] = Math.max(E[k] ?? 0, v); };
    // step 1: components
    const v1 = f.visible([1]);
    ['sensor', 'ecu', 'inlet', 'outlet', 'pump'].forEach((id) => setN(id, v1));
    ['sensor>ecu', 'ecu>inlet', 'ecu>outlet'].forEach((k) => setE(k, v1));
    // steps 2–5: driven by the phase at the cursor
    const vl = f.visible([2, 3, 4, 5]);
    if (vl > 0) {
      setN('wc', vl);
      if (f.step >= 3) { setN('sensor', vl * 0.9); setN('ecu', vl * 0.9); setE('wc>sensor', vl); setE('sensor>ecu', vl); }
      if (ph === 'build') {
        setN('mc', vl); setN('inlet', vl);
        setE('mc>inlet', vl); setE('inlet>wc', vl);
      } else if (ph === 'hold') {
        setN('inlet', vl); setN('outlet', vl);
        if (f.step >= 3) setE('ecu>inlet', vl);
      } else {
        setN('outlet', vl); setN('pump', vl); setN('mc', vl * 0.8);
        setE('ecu>inlet', vl); setE('ecu>outlet', vl);
        setE('wc>outlet', vl); setE('outlet>pump', vl); setE('pump>mc', vl);
      }
    }
    if (f.step === 3) { setN('sensor', 1); setN('ecu', 1); }
    for (const [id, v] of Object.entries(N)) flow.node(id, v);
    for (const [k, v] of Object.entries(E)) flow.edge(k, v);
    flow.update(f);
  },
};
