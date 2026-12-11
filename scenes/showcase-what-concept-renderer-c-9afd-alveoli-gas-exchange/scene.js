// Alveoli: gas exchange in the lungs (Class 10–11 "Breathing and exchange of gases")
// Three zoom levels in one continuous camera move:
//   A  airway tree in the lungs (trachea → bronchi → bronchioles → air sacs)
//   B  one cluster of alveoli like a bunch of grapes, wrapped in capillaries
//   C  one alveolus in section with a capillary hugging its wall: O2 in, CO2 out
// One breathing cycle (breath()) drives inflation, inhaled air and exhaled CO2.

// ------------------------------------------------------------------ constants
const DEOXY = { wall: '#4a66b6', cell: '#8aa4ff', core: '#3a52b0', blood: '#2f4ea8', light: '#8fb2ff' };
const OXY = { wall: '#c23a50', cell: '#ff6b6b', core: '#a3202d', blood: '#c0162f', light: '#ff8c8c' };
const O2_MIST = '#8fe3ff';
const CO2_MIST = '#c9a7ff';
const AIR_MIST = '#cdefff';
const AIRWAY = '#e2aeb0';
const RING = '#f4e7d7';
const T_BREATH = 5; // s per breath (12 breaths / min)

// zoom targets
const CB = [840, 540]; // centre of the grape cluster in view B
const CC = [780, 430]; // centre of the alveolus in view C
const ZOOM_AB = 9;
const ZOOM_BC = 4;

// view C geometry
const R_IN = 222; // air space radius
const R_WALL = 238; // outer edge of the alveolar wall
const CAP_W = 62; // capillary outer width
const CAP_LUMEN = 50;
const R_CAP = R_WALL + CAP_W / 2 - 2; // capillary centre-line radius (walls fused)

const ss = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);
const rnd = (i, s = 1) => fract(Math.sin(i * 12.9898 + s * 78.233) * 43758.5453);
const polar = (r, deg) => [CC[0] + r * Math.cos((deg * Math.PI) / 180), CC[1] + r * Math.sin((deg * Math.PI) / 180)];
const mix = (a, b, k) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p, s) => (p >> s) & 255;
  const m = (s) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * k);
  return `#${((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, '0')}`;
};

function breath(time, offset) {
  const p = fract(time / T_BREATH + offset);
  return { p, vb: 0.5 - 0.5 * Math.cos(2 * Math.PI * p), inhale: p < 0.5 };
}

function circlePts(r, n = 14, wobble = 0.04, seed = 1) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + wobble * (rnd(i, seed) - 0.5) * 2);
    return [rr * Math.cos(a), rr * Math.sin(a)];
  });
}

// sample a path once so per-frame lookups are cheap
function sampler(pathEl, n = 400) {
  const L = pathEl.getTotalLength();
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const p = pathEl.getPointAtLength((i / n) * L);
    return [p.x, p.y];
  });
  return {
    L,
    at(u) {
      const x = Math.min(Math.max(u, 0), 1) * n;
      const i = Math.min(Math.floor(x), n - 1);
      const k = x - i;
      const a = pts[i];
      const b = pts[i + 1];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, ang];
    },
    pts,
  };
}

export default {
  title: 'Alveoli: gas exchange in the lungs',
  kind: '2d',
  steps: [
    {
      title: 'Airways branch into tiny air sacs',
      caption: 'Air enters through the trachea (windpipe), which splits into two bronchi. These branch again and again into fine bronchioles, and each bronchiole ends in a cluster of tiny air sacs called alveoli.',
      duration: 1.2,
    },
    {
      title: 'A cluster of alveoli',
      caption: 'Zooming in on one bronchiole: it ends in a bunch of alveoli, like grapes on a stalk. A dense net of blood capillaries covers every sac. With each breath the alveoli gently inflate and deflate.',
      duration: 2.8,
    },
    {
      title: 'One alveolus and its capillaries',
      caption: 'Inside one alveolus. Its wall and the capillary wall are each only one thin cell thick, so air and blood are less than a thousandth of a millimetre apart. Red blood cells squeeze through the capillary in single file.',
      duration: 2.8,
    },
    {
      title: 'Oxygen diffuses into the blood',
      caption: 'Inhaled air in the alveolus has more oxygen than the blood arriving from the body. O₂ diffuses across the thin wall into the red blood cells, where haemoglobin picks it up, so the cells turn from deoxygenated (blue) to oxygenated (red).',
      duration: 2.2,
    },
    {
      title: 'Carbon dioxide diffuses out and is breathed out',
      caption: 'Blood from the body carries more CO₂ than the air in the alveolus, so CO₂ diffuses the other way, out of the blood into the alveolus, and leaves the body when we breathe out.',
      duration: 2.2,
    },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const emboss = ctx.emboss({ strength: 0.6, blur: 6 });
    const embossSoft = ctx.emboss({ strength: 0.45, blur: 3 });
    const inner = ctx.innerShadow({ blur: 14, opacity: 0.45 });

    // ================================================================ VIEW A: airway tree
    const viewA = ctx.g();
    const A = ctx.g(viewA); // breathing group

    // the airway tree (generated, deterministic)
    const BR = [
      { len: 190, w: 46, spread: 0 },
      { len: 128, w: 30, spread: 30 },
      { len: 88, w: 20, spread: 25 },
      { len: 58, w: 13, spread: 22 },
    ];
    const segs = [];
    const terminals = [];
    const grow = (x, y, ang, d, sign) => {
      const b = BR[d];
      const a = (ang * Math.PI) / 180;
      const ex = x + Math.sin(a) * b.len;
      const ey = y + Math.cos(a) * b.len;
      const bend = b.len * 0.07 * sign;
      const mid = [(x + ex) / 2 + Math.cos(a) * bend, (y + ey) / 2 - Math.sin(a) * bend];
      segs.push({ pts: [[x, y], mid, [ex, ey]], w: b.w, d });
      if (d < 3) {
        const s2 = BR[d + 1].spread;
        const clamp = (v) => Math.min(Math.max(v, -100), 100);
        grow(ex, ey, clamp(ang - s2), d + 1, -1);
        grow(ex, ey, clamp(ang + s2), d + 1, 1);
      } else terminals.push([ex, ey, a]);
    };
    const CARINA = [800, 372];
    grow(CARINA[0], CARINA[1], -44, 0, 1);
    grow(CARINA[0], CARINA[1], 44, 0, -1);

    // lungs behind the tree
    const lungL = [[600, 176], [668, 200], [716, 262], [744, 360], [758, 480], [764, 600], [756, 720], [730, 800], [660, 790], [560, 758], [450, 762], [340, 800], [262, 812], [236, 720], [244, 580], [282, 440], [350, 320], [440, 230], [530, 184]];
    const lungR = lungL.map(([x, y]) => [1600 - x, y]);
    const lungFill = ctx.gradient([[0, '#f6b8c2', 0.5], [0.7, '#c0617a', 0.42], [1, '#7a2c45', 0.38]], { cx: 0.45, cy: 0.4, r: 0.8 });
    ctx.blob(lungL, { fill: lungFill, stroke: '#e08a9c', 'stroke-width': 2, 'stroke-opacity': 0.5, filter: emboss }, A);
    ctx.blob(lungR, { fill: lungFill, stroke: '#e08a9c', 'stroke-width': 2, 'stroke-opacity': 0.5, filter: emboss }, A);

    // trachea with cartilage rings
    const trachea = ctx.vessel([[800, 128], [800, 250], [800, 380]], { width: 78, color: AIRWAY }, A);
    for (let y = 150; y <= 338; y += 24) {
      ctx.path(`M764,${y} Q800,${y + 10} 836,${y}`, { stroke: RING, width: 8, round: true, opacity: 0.9 }, A);
    }
    // branches: thin first, thick on top; air-sac clusters on the twig ends
    const sacFill = ctx.gradient([[0, '#ffd6dc'], [0.6, '#e88a9c'], [1, '#a3445c']], { cx: 0.38, cy: 0.35, r: 0.75 });
    for (let d = 3; d >= 0; d--) {
      segs.filter((s) => s.d === d).forEach((s) => ctx.vessel(s.pts, { width: s.w, color: AIRWAY }, A));
      if (d === 3) {
        terminals.forEach(([x, y, a], ti) => {
          const cx = x + Math.sin(a) * 12;
          const cy = y + Math.cos(a) * 12;
          for (let k = 0; k < 7; k++) {
            const aa = (k / 7) * Math.PI * 2 + ti;
            const rr = k === 0 ? 0 : 10;
            ctx.circle(cx + Math.cos(aa) * rr * (k ? 1 : 0), cy + Math.sin(aa) * rr * (k ? 1 : 0), 8 + 2 * rnd(k, ti), { fill: sacFill, filter: embossSoft }, A);
          }
          terminals[ti].c = [cx, cy];
        });
      }
    }
    // air moving in and out of the airways (tidal mist, driven by the breath volume)
    const iL = segs.findIndex((sg) => sg.d === 0 && sg.pts[2][0] < 800);
    const iR = segs.findIndex((sg) => sg.d === 0 && sg.pts[2][0] > 800);
    const airPath = (i) => [[800, 140], [800, 260], CARINA, segs[i].pts[1], segs[i].pts[2], segs[i + 1].pts[1], segs[i + 1].pts[2]];
    const airA = [iL, iR].map((i) => ctx.gas(airPath(i), { color: AIR_MIST, count: 16, size: 11, spread: 10 }, A));

    // the cluster we zoom into: lowest twig on the right lung
    const PA = terminals.filter((t) => t[0] > 800).reduce((a, b) => (b.c[1] > a.c[1] ? b : a)).c;
    const ringA = ctx.circle(PA[0], PA[1], 30, { stroke: theme.accent, width: 3, dash: '7 6' }, viewA);

    // view A callouts
    const leftBronchus = segs.find((s) => s.d === 0);
    const bronchiole = segs.filter((s) => s.d === 2 && s.pts[0][0] < 800)[0];
    const leftTerm = terminals.filter((t) => t[0] < 800).reduce((a, b) => (b.c[0] < a.c[0] ? b : a)).c;
    const cA = [
      ctx.callout(836, 200, 'Trachea (windpipe)', { dx: 120, dy: -40, steps: [0], color: theme.ink }, viewA),
      ctx.callout(leftBronchus.pts[1][0], leftBronchus.pts[1][1], 'Bronchus', { dx: -170, dy: -120, steps: [0], color: theme.ink }, viewA),
      ctx.callout(bronchiole.pts[1][0], bronchiole.pts[1][1], 'Bronchiole', { dx: -150, dy: -60, steps: [0], color: theme.ink }, viewA),
      ctx.callout(leftTerm[0] - 8, leftTerm[1], 'Alveoli (air sacs)', { dx: -80, dy: 80, steps: [0], color: theme.accent }, viewA),
      ctx.callout(PA[0] + 28, PA[1] + 10, 'zoom in', { dx: 70, dy: 40, steps: [0], color: theme.accent }, viewA),
      ctx.callout(1270, 470, 'Lung', { dx: 90, dy: -80, steps: [0], color: theme.inkDim }, viewA),
    ];

    // ================================================================ VIEW B: grape cluster
    const viewB = ctx.g();
    // deoxygenated arteriole in, oxygenated venule out (behind the sacs)
    const ARTERIOLE = [[250, 820], [420, 770], [560, 700], [660, 640], [720, 600]];
    const VENULE = [[960, 610], [1080, 640], [1200, 700], [1330, 760], [1480, 800]];
    const tubeB = (pts, w, kind) => {
      ctx.vessel(pts, { width: w, color: kind.wall }, viewB);
      return ctx.liquid(pts, { width: w * 0.62, color: kind.blood, light: kind.light }, viewB);
    };
    const artLiquid = tubeB(ARTERIOLE, 36, DEOXY);
    const venLiquid = tubeB(VENULE, 36, OXY);
    // terminal bronchiole and alveolar ducts
    const BRONCH_B = [[300, 150], [440, 250], [570, 350], [690, 450], [780, 520]];
    ctx.vessel(BRONCH_B, { width: 52, color: AIRWAY }, viewB);
    const airB = ctx.gas(BRONCH_B, { color: AIR_MIST, count: 16, size: 15, spread: 14 }, viewB);
    [[330, 172], [400, 222], [470, 272], [540, 322]].forEach(([x, y]) => {
      ctx.path(`M${x - 16},${y + 22} Q${x + 2},${y + 14} ${x + 16},${y - 20}`, { stroke: RING, width: 6, round: true, opacity: 0.75 }, viewB);
    });
    ctx.vessel([[700, 460], [760, 440], [840, 420]], { width: 26, color: AIRWAY }, viewB);
    ctx.vessel([[740, 500], [800, 580], [840, 640]], { width: 26, color: AIRWAY }, viewB);

    // alveoli: [x, y, r]
    const SACS = [
      [760, 400, 58], [850, 380, 60], [940, 420, 56], [700, 470, 54],
      [810, 460, 64], [910, 490, 62], [1000, 500, 52], [690, 560, 58],
      [780, 560, 66], [880, 590, 64], [975, 590, 58], [740, 660, 58],
      [840, 670, 62], [935, 680, 56],
    ].sort((a, b) => a[1] - b[1]);
    const alvFill = ctx.gradient([[0, '#ffe0e4'], [0.45, '#f0a3b0'], [0.85, '#c8647c'], [1, '#93405a']], { cx: 0.36, cy: 0.32, r: 0.78 });
    const sacsB = SACS.map(([x, y, r], i) => {
      const g = ctx.g(viewB);
      ctx.blob(circlePts(r, 14, 0.05, i + 3), { fill: alvFill, filter: emboss, stroke: '#7d3048', 'stroke-width': 1.5, 'stroke-opacity': 0.6 }, g);
      // dense capillary mesh over the sac: blood colour shifts blue → red across the cluster,
      // and lighter surges travel through it so it reads as blood flowing, not a drawn net
      const k = Math.min(Math.max((x - 680) / 330, 0), 1);
      const col = mix('#3f5fc0', '#c8243c', k);
      const lite = mix(col, '#ffffff', 0.5);
      let dH = '';
      let dV = '';
      for (let j = -2; j <= 2; j++) {
        const yy = j * r * 0.34;
        const half = Math.sqrt(Math.max(r * r - yy * yy, 0)) * 0.9;
        const pts = Array.from({ length: 7 }, (_, q) => [-half + (2 * half * q) / 6, yy + Math.sin(q * 1.9 + i + j) * r * 0.08]);
        dH += ctx.spline(pts, false) + ' ';
      }
      for (let j = -2; j <= 2; j++) {
        const xx = j * r * 0.3;
        const half = Math.sqrt(Math.max(r * r - xx * xx, 0)) * 0.88;
        const pts = Array.from({ length: 6 }, (_, q) => [xx + Math.sin(q * 2.3 + i + j) * r * 0.08, -half + (2 * half * q) / 5]);
        dV += ctx.spline(pts, false) + ' ';
      }
      ctx.path(dH + dV, { stroke: '#5a1f33', width: 6, round: true, opacity: 0.35 }, g);
      ctx.path(dH + dV, { stroke: col, width: 4, round: true, opacity: 0.9 }, g);
      const surge = ctx.path(dH, { stroke: lite, width: 2.6, round: true, opacity: 0.85, 'stroke-dasharray': '9 22' }, g);
      return { g, x, y, r, surge };
    });
    const PB = [840, 670]; // the front sac we zoom into
    const ringB = ctx.circle(PB[0], PB[1], 74, { stroke: theme.accent, width: 3, dash: '8 7' }, viewB);

    const cB = [
      ctx.callout(500, 296, 'Bronchiole', { dx: 60, dy: -90, steps: [1], color: theme.ink }, viewB),
      ctx.callout(1000, 500, 'Alveolus (air sac)', { dx: 150, dy: -110, steps: [1], color: theme.ink }, viewB),
      ctx.callout(960, 420, 'Capillary network', { dx: 160, dy: -150, steps: [1], color: OXY.cell }, viewB),
      ctx.callout(420, 770, 'Deoxygenated blood in', { dx: -30, dy: -110, steps: [1], color: DEOXY.cell }, viewB),
      ctx.callout(1420, 785, 'Oxygenated blood out', { dx: -10, dy: -170, steps: [1], color: OXY.cell }, viewB),
      ctx.callout(PB[0] + 70, PB[1] + 30, 'zoom in', { dx: 90, dy: 50, steps: [1], color: theme.accent }, viewB),
    ];

    // ================================================================ VIEW C: one alveolus in section
    const viewC = ctx.g();
    const C = ctx.g(viewC); // breathing group

    // capillary centre-line: comes down on the left, hugs the bottom, rises on the right
    const capPts = [
      polar(R_CAP + 150, 200), polar(R_CAP + 70, 185),
      ...[170, 150, 130, 110, 90, 70, 50, 30, 10].map((a) => polar(R_CAP, a)),
      polar(R_CAP + 70, -5), polar(R_CAP + 150, -20),
    ];
    const capD = ctx.spline(capPts, false);
    // capillary sampling: where does it touch the alveolus?
    const capPath = ctx.path(capD, { stroke: 'none' }, C);
    const cap = sampler(capPath);
    let u0 = 1;
    let u1 = 0;
    cap.pts.forEach(([x, y], i) => {
      if (Math.hypot(x - CC[0], y - CC[1]) < R_CAP + 6) {
        u0 = Math.min(u0, i / 400);
        u1 = Math.max(u1, i / 400);
      }
    });
    const uOx = u0 + 0.38 * (u1 - u0); // blood is fully loaded with O2 about a third of the way along the contact
    const xs = cap.pts.map((p) => p[0]);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const gx = (u) => (cap.at(u)[0] - xMin) / (xMax - xMin);

    ctx.path(capD, { stroke: '#b4566b', width: CAP_W, round: true, filter: emboss }, C);
    ctx.path(capD, { stroke: '#1a0d18', width: CAP_LUMEN, round: true, opacity: 0.6 }, C);
    // blood: one continuous liquid, blue where it arrives, red once it has picked up oxygen
    const capBlood = ctx.liquid(capPts, {
      width: CAP_LUMEN,
      color: DEOXY.blood,
      light: '#ffb3c0',
      gradient: [[0, DEOXY.blood], [gx(u0), DEOXY.blood], [gx(uOx), OXY.blood], [1, OXY.blood]],
    }, C);

    // alveolar wall (thin tissue ring) + air space
    const wallPts = circlePts(R_WALL, 18, 0.012, 7).map(([x, y]) => [CC[0] + x, CC[1] + y]);
    const airPts = circlePts(R_IN, 18, 0.012, 7).map(([x, y]) => [CC[0] + x, CC[1] + y]);
    ctx.blob(wallPts, { fill: ctx.gradient([[0, '#f6c3c9'], [1, '#d98595']]), filter: emboss }, C);
    const airFill = ctx.gradient([[0, '#3d5f80'], [0.7, '#2b4561'], [1, '#1d3048']], { cx: 0.5, cy: 0.42, r: 0.7 });
    // alveolar duct coming in from above
    const DUCT = [[780, 250], [776, 170], [800, 105], [850, 52], [910, -10]];
    ctx.vessel(DUCT, { width: 96, color: AIRWAY, lumen: '#2f4c6a' }, C);
    ctx.blob(airPts, { fill: airFill, filter: inner }, C);
    ctx.path(ctx.spline([[780, 214], [778, 190], [776, 170]], false), { stroke: '#2f4c6a', width: 59 }, C);
    // wall texture: fibrous connective tissue streaks and a thin shiny surfactant film on the inside
    ctx.blob(circlePts((R_IN + R_WALL) / 2, 18, 0.012, 7).map(([x, y]) => [CC[0] + x, CC[1] + y]), { stroke: '#fbe3e6', 'stroke-width': 1.6, 'stroke-dasharray': '18 9 4 9', opacity: 0.55 }, C);
    ctx.blob(circlePts(R_IN - 2, 18, 0.012, 7).map(([x, y]) => [CC[0] + x, CC[1] + y]), { stroke: '#e9f6ff', 'stroke-width': 2, opacity: 0.35 }, C);
    // capillaries cut across in the upper wall (the net continues round the whole sac)
    const capX = ctx.gradient([[0, '#d0475e'], [0.7, '#9a2038'], [1, '#6e1426']], { cx: 0.45, cy: 0.4, r: 0.6 });
    [200, 226, 314, 340].forEach((a) => {
      const [x, y] = polar(R_WALL - 1, a);
      const rot = `rotate(${a + 90} ${x} ${y})`;
      ctx.el('ellipse', { cx: x, cy: y, rx: 19, ry: 10, fill: '#e7a2b0', filter: embossSoft, transform: rot }, C);
      ctx.el('ellipse', { cx: x, cy: y, rx: 11, ry: 5, fill: capX, transform: rot }, C);
    });
    // squamous (flat) type I cell nuclei in the alveolar wall and capillary wall
    const nucleus = ctx.gradient([[0, '#b27fc4'], [1, '#6a3c80']]);
    [208, 300, 330, 160, 60].forEach((a) => {
      const [x, y] = polar((R_IN + R_WALL) / 2, a);
      ctx.el('ellipse', { cx: x, cy: y, rx: 17, ry: 5.5, fill: nucleus, transform: `rotate(${a + 90} ${x} ${y})` }, C);
    });
    [120, 40].forEach((a) => {
      const [x, y] = polar(R_CAP + CAP_W / 2 - 4, a);
      ctx.el('ellipse', { cx: x, cy: y, rx: 15, ry: 4.5, fill: nucleus, transform: `rotate(${a + 90} ${x} ${y})` }, C);
    });
    // rounded type II cells (make surfactant) bulging into the air space
    const t2Fill = ctx.gradient([[0, '#ffe3e6'], [0.7, '#eaa2b0'], [1, '#c77286']], { cx: 0.4, cy: 0.35, r: 0.7 });
    [235, 18].forEach((a) => {
      const [x, y] = polar(R_IN - 8, a);
      ctx.blob(circlePts(17, 10, 0.08, a).map(([px, py]) => [x + px * 1.25, y + py]), { fill: t2Fill, filter: embossSoft, transform: `rotate(${a + 90} ${x} ${y})` }, C);
      ctx.circle(x, y, 6, { fill: nucleus }, C);
    });
    // keep the duct mouth open over the wall details
    ctx.path(ctx.spline([[780, 222], [778, 190], [776, 170]], false), { stroke: '#2f4c6a', width: 59 }, C);

    // red blood cells (built as a blue and a red version that cross-fade)
    const blueFill = ctx.gradient([[0, '#2c3f8e'], [0.35, '#4f69c8'], [0.75, '#8aa4ff'], [1, '#5670c4']], { cx: 0.5, cy: 0.5, r: 0.5 });
    const redFill = ctx.gradient([[0, '#8a1b28'], [0.35, '#cf3a48'], [0.75, '#ff6b6b'], [1, '#c23a46']], { cx: 0.5, cy: 0.5, r: 0.5 });
    const cellG = ctx.g(C);
    const N_RBC = 17;
    const rbcs = Array.from({ length: N_RBC }, (_, i) => {
      const g = ctx.g(cellG);
      const make = (fill, rim) => {
        const v = ctx.g(g);
        ctx.el('ellipse', { rx: 21, ry: 16, fill, stroke: rim, 'stroke-width': 1.2 }, v);
        ctx.el('ellipse', { cx: -5, cy: -6, rx: 8, ry: 3, fill: '#ffffff', opacity: 0.22 }, v);
        return v;
      };
      const blue = make(blueFill, '#2a3c86');
      const red = make(redFill, '#7d1622');
      return { g, blue, red, off: (rnd(i, 4) - 0.5) * 8, ph: rnd(i, 9) * 0.02, tilt: (rnd(i, 2) - 0.5) * 30 };
    });

    // ---- gases as soft mist
    // the air in the alveolus: slow swirling clouds (O2-rich air always; CO2 shown in step 5)
    const swirl = (r0, r1, a0, a1, cy) => Array.from({ length: 9 }, (_, i) => {
      const k = i / 8;
      const a = ((a0 + (a1 - a0) * k) * Math.PI) / 180;
      const r = r0 + (r1 - r0) * k;
      return [CC[0] + r * Math.cos(a), cy + r * Math.sin(a) * 0.85];
    });
    const airO2 = [
      ctx.gas(swirl(40, 150, -90, 250, CC[1] - 10), { color: O2_MIST, count: 16, size: 30, spread: 60 }, C),
      ctx.gas(swirl(150, 60, 90, 400, CC[1] + 10), { color: O2_MIST, count: 12, size: 26, spread: 50 }, C),
    ];
    const airCO2 = ctx.gas(swirl(160, 50, 60, -260, CC[1] + 20), { color: CO2_MIST, count: 14, size: 26, spread: 50 }, C);
    // diffusion across the wall: O2 out into the capillary (mostly where blood is still blue), CO2 in
    const thetaAt = (u) => {
      const [x, y] = cap.at(u);
      return (Math.atan2(y - CC[1], x - CC[0]) * 180) / Math.PI;
    };
    const o2Angles = [0.04, 0.14, 0.24, 0.34, 0.46, 0.6].map((k) => thetaAt(u0 + (u1 - u0) * k));
    const co2Angles = [0.08, 0.22, 0.36, 0.5, 0.64, 0.8].map((k) => thetaAt(u0 + (u1 - u0) * k));
    const difO2 = o2Angles.map((a) => ctx.gas([polar(R_IN - 80, a), polar(R_IN - 30, a + 1), polar(R_CAP + 8, a)], { color: O2_MIST, count: 9, size: 18, spread: 22 }, C));
    const difCO2 = co2Angles.map((a) => ctx.gas([polar(R_CAP - 4, a), polar(R_IN - 30, a - 1), polar(R_IN - 90, a)], { color: CO2_MIST, count: 9, size: 18, spread: 22 }, C));
    // tidal air in the duct: fresh air drawn in, CO2-rich air pushed out
    const DUCT_FLOW = [[905, -5], [850, 52], [800, 105], [776, 170], [780, 250], [776, 330], [760, 410]];
    const ductIn = ctx.gas(DUCT_FLOW, { color: O2_MIST, count: 16, size: 20, spread: 28 }, C);
    const ductOut = ctx.gas(DUCT_FLOW.slice().reverse(), { color: CO2_MIST, count: 16, size: 20, spread: 28 }, C);

    // arrows (step 3, 4)
    const arrO2 = ctx.arrow(0, 0, 1, 1, { color: theme.flow, width: 7 }, viewC);
    const arrCO2 = ctx.arrow(0, 0, 1, 1, { color: theme.violet, width: 7 }, viewC);
    const arrOut = ctx.arrow(0, 0, 1, 1, { color: theme.violet, width: 7 }, viewC);
    const [o2a, o2b] = [polar(R_IN - 95, 138), polar(R_CAP + 6, 138)];
    arrO2.set(o2a[0], o2a[1], o2b[0], o2b[1]);
    const [ca, cb] = [polar(R_CAP + 6, 62), polar(R_IN - 95, 62)];
    arrCO2.set(ca[0], ca[1], cb[0], cb[1]);
    arrOut.set(868, 250, 935, 150);

    // view C labels
    const cC = {
      air: ctx.callout(690, 300, 'Air space of the alveolus', { dx: -100, dy: -110, steps: [2], color: theme.flow }, viewC),
      wall: ctx.callout(polar(R_WALL - 6, -30)[0], polar(R_WALL - 6, -30)[1], 'Alveolar wall (one thin cell)', { dx: 60, dy: -100, steps: [2], color: '#f2b6c0' }, viewC),
      cap: ctx.callout(polar(R_CAP + 28, 150)[0], polar(R_CAP + 28, 150)[1], 'Capillary', { dx: -110, dy: 90, steps: [2], color: '#f2b6c0' }, viewC),
      rbc: ctx.callout(polar(R_CAP + 20, 38)[0], polar(R_CAP + 20, 38)[1], 'Red blood cell', { dx: 120, dy: 70, steps: [2, 3], color: OXY.cell }, viewC),
      duct: ctx.callout(806, 120, 'Air from the bronchiole', { dx: 140, dy: 30, steps: [2], color: theme.ink }, viewC),
      inB: ctx.callout(capPts[0][0], capPts[0][1] + 4, 'From the heart: low O₂', { dx: -40, dy: -60, steps: [3], color: DEOXY.cell }, viewC),
      outB: ctx.callout(capPts[capPts.length - 1][0], capPts[capPts.length - 1][1] + 4, 'To the heart: rich in O₂', { dx: 60, dy: 60, steps: [3], color: OXY.cell }, viewC),
      o2: ctx.callout(o2b[0] - 14, o2b[1] + 30, 'O₂ diffuses into the blood', { dx: 110, dy: 100, steps: [3], color: theme.flow }, viewC),
      co2: ctx.callout(ca[0] + 14, ca[1] + 28, 'CO₂ diffuses into the alveolus', { dx: 80, dy: 70, steps: [4], color: theme.violet }, viewC),
      out: ctx.callout(902, 200, 'Breathed out', { dx: 70, dy: 10, steps: [4], color: theme.violet }, viewC),
    };

    // legend + scale note (view C)
    const legend = ctx.g(viewC);
    const soft = ctx.el('filter', { id: 'alv-legend-blur', x: -1, y: -1, width: 3, height: 3 }, ctx.svg.querySelector('defs'));
    ctx.el('feGaussianBlur', { stdDeviation: 4 }, soft);
    const puff = (y, col) => [[-10, 2, 9], [0, -3, 11], [10, 2, 9]].forEach(([dx, dy, r]) => ctx.circle(106 + dx, y + dy, r, { fill: col, opacity: 0.55, filter: 'url(#alv-legend-blur)' }, legend));
    puff(700, O2_MIST);
    ctx.text(140, 700, 'oxygen gas (O₂)', { size: 22, fill: O2_MIST }, legend);
    puff(742, CO2_MIST);
    ctx.text(140, 742, 'carbon dioxide gas (CO₂)', { size: 22, fill: CO2_MIST }, legend);
    ctx.text(80, 796, 'not to scale · red blood cells enlarged', { size: 20, fill: theme.inkDim }, viewC);

    // ================================================================ titles
    ctx.text(80, 62, 'Alveoli: where air meets blood', { size: 40, weight: 700 });
    const subs = [
      ctx.text(80, 104, 'zoom 1 · the airways inside the lungs', { size: 22, fill: theme.inkDim }),
      ctx.text(80, 104, 'zoom 2 · the end of one bronchiole', { size: 22, fill: theme.inkDim }),
      ctx.text(80, 104, 'zoom 3 · one alveolus, cut open', { size: 22, fill: theme.inkDim }),
    ];
    const breathTxt = ctx.text(80, 140, '', { size: 22, weight: 600, fill: theme.flow });

    return { viewA, A, airA, viewB, viewC, C, sacsB, artLiquid, venLiquid, airB, ringA, ringB, PA, PB, cap, u0, u1, uOx, capBlood, rbcs, airO2, airCO2, difO2, difCO2, ductIn, ductOut, arrO2, arrCO2, arrOut, legend, subs, breathTxt, cA, cB, cC };
  },

  update(ctx, s, f) {
    const t = f.time;
    const zAB = f.track([0, 1, 1, 1, 1]);
    const zBC = f.track([0, 0, 1, 1, 1]);
    const { p, vb, inhale } = breath(t, f.track([0, 0, 0, 0, 0.5]));

    // ---- camera: continuous zoom A → B → C
    const zoomT = (P, Ctr, z, Z, from) => {
      const S = Math.pow(Z, z - from);
      const x = P[0] + (Ctr[0] - P[0]) * z;
      const y = P[1] + (Ctr[1] - P[1]) * z;
      return `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${S.toFixed(4)})`;
    };
    const tA = `${zoomT(s.PA, CB, zAB, ZOOM_AB, 0)} translate(${-s.PA[0]},${-s.PA[1]})`;
    const tBfromA = `${zoomT(s.PA, CB, zAB, ZOOM_AB, 1)} translate(${-CB[0]},${-CB[1]})`;
    const tBtoC = `${zoomT(s.PB, CC, zBC, ZOOM_BC, 0)} translate(${-s.PB[0]},${-s.PB[1]})`;
    const tCfromB = `${zoomT(s.PB, CC, zBC, ZOOM_BC, 1)} translate(${-CC[0]},${-CC[1]})`;
    s.viewA.setAttribute('transform', `${tBtoC} ${tA}`);
    s.viewB.setAttribute('transform', `${tBtoC} ${tBfromA}`);
    s.viewC.setAttribute('transform', tCfromB);
    const opA = 1 - ss(0.3, 0.75, zAB);
    const opB = ss(0.3, 0.75, zAB) * (1 - ss(0.3, 0.75, zBC));
    const opC = ss(0.3, 0.75, zBC);
    [[s.viewA, opA], [s.viewB, opB], [s.viewC, opC]].forEach(([g, o]) => {
      g.setAttribute('opacity', o.toFixed(3));
      g.setAttribute('visibility', o < 0.003 ? 'hidden' : 'visible');
    });
    s.subs[0].setAttribute('opacity', ss(0.4, 0.6, opA).toFixed(3));
    s.subs[1].setAttribute('opacity', ss(0.4, 0.6, opB).toFixed(3));
    s.subs[2].setAttribute('opacity', ss(0.4, 0.6, opC).toFixed(3));
    s.ringA.setAttribute('opacity', f.visible([0]).toFixed(3));
    s.ringB.setAttribute('opacity', f.visible([1]).toFixed(3));

    // breathing indicator
    const showBreath = Math.max(opB, opC);
    s.breathTxt.textContent = inhale ? 'breathing in ↓' : 'breathing out ↑';
    s.breathTxt.setAttribute('fill', inhale ? ctx.theme.flow : ctx.theme.violet);
    s.breathTxt.setAttribute('opacity', showBreath.toFixed(3));

    // ---- view A: lungs swell slightly
    const sA = 1 + 0.015 * vb;
    s.A.setAttribute('transform', `translate(800,520) scale(${sA.toFixed(4)}) translate(-800,-520)`);
    // tidal air: the mist slides in as the lungs fill and back out as they empty
    if (opA > 0.003) s.airA.forEach((g) => g.update(vb, 0.45, 0.85));

    // ---- view B: sacs inflate and deflate, blood flows
    if (opB > 0.003) {
      const k = 1 + 0.07 * vb;
      s.sacsB.forEach((a) => {
        const x = CB[0] + (a.x - CB[0]) * (1 + 0.03 * vb);
        const y = CB[1] + (a.y - CB[1]) * (1 + 0.03 * vb);
        a.g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${k.toFixed(4)})`);
        a.surge.setAttribute('stroke-dashoffset', (-t * 26).toFixed(1));
      });
      s.artLiquid.flow(t * 60, 1, 1, 0.6);
      s.venLiquid.flow(t * 60, 1, 1, 0.6);
      s.airB.update(vb, 0.5, 0.9);
    }

    // ---- view C
    if (opC < 0.003) {
      ctx.hud.clear();
      return;
    }
    const sC = 1 + 0.045 * vb;
    s.C.setAttribute('transform', `translate(${CC[0]},${CC[1]}) scale(${sC.toFixed(4)}) translate(${-CC[0]},${-CC[1]})`);

    // blood: the liquid and the red cells floating in it move together
    const CAP_SPEED = 0.045; // path-lengths per second
    s.capBlood.flow(t * CAP_SPEED * s.cap.L, 1, 1, 0.55);
    // red blood cells: single file, picking up O2 over the first third of the contact
    const N = s.rbcs.length;
    s.rbcs.forEach((c, i) => {
      const u = fract(i / N + c.ph + t * CAP_SPEED);
      const [x, y, a] = s.cap.at(u);
      const bob = c.off + Math.sin(t * 2.2 + i * 1.7) * 3;
      const nx = -Math.sin(a) * bob;
      const ny = Math.cos(a) * bob;
      const ox = ss(s.u0, s.uOx, u);
      c.g.setAttribute('transform', `translate(${(x + nx).toFixed(1)},${(y + ny).toFixed(1)}) rotate(${((a * 180) / Math.PI + c.tilt).toFixed(1)})`);
      c.g.setAttribute('opacity', Math.min(1, Math.min(u, 1 - u) * 14).toFixed(2));
      c.blue.setAttribute('opacity', (1 - ox).toFixed(3));
      c.red.setAttribute('opacity', ox.toFixed(3));
    });

    const o2On = f.visible([3, 4]) * (0.55 + 0.45 * f.visible([3]));
    const co2On = f.visible([4]);
    // alveolar air: O2-rich mist swirling slowly; CO2 mist joins it in step 5
    s.airO2.forEach((g, i) => g.update(t + i * 3, 0.035, 0.45 + 0.25 * f.visible([2, 3])));
    s.airCO2.update(t, 0.035, 0.75 * co2On);
    // diffusion across the wall (continuous: it happens whatever the breathing phase)
    s.difO2.forEach((g, i) => g.update(t + i * 0.7, 0.32, o2On));
    s.difCO2.forEach((g, i) => g.update(t + i * 0.7, 0.32, co2On));
    // tidal air in the duct: everything moves in on the in-breath and out on the out-breath.
    // fresh O2-rich air dominates while breathing in, CO2-rich air while breathing out.
    const airVel = Math.sin(2 * Math.PI * p); // > 0 breathing in
    s.ductIn.update(vb, 0.6, (0.3 + 0.7 * Math.max(airVel, 0)) * f.visible([2, 3, 4]));
    s.ductOut.update(-vb, 0.6, (0.3 + 0.7 * Math.max(-airVel, 0)) * co2On);

    s.arrO2.opacity = f.visible([3]) * 0.9;
    s.arrCO2.opacity = co2On * 0.9;
    s.arrOut.opacity = co2On * 0.9 * (inhale ? 0.35 : 1);
    s.legend.setAttribute('opacity', f.visible([3, 4]).toFixed(3));

    // ---- HUD: partial pressures (NCERT Class 11 values)
    if (f.step === 3) {
      ctx.hud.remove('c1');
      ctx.hud.remove('c2');
      ctx.hud.remove('n2');
      ctx.hud.value('o1', 'Alveolar air $p_{\\mathrm{O_2}}$', 104, 'mmHg', 0);
      ctx.hud.value('o2', 'Blood arriving $p_{\\mathrm{O_2}}$', 40, 'mmHg', 0);
      ctx.hud.note('n1', 'O₂ diffuses from high to low partial pressure.');
    } else if (f.step === 4) {
      ctx.hud.remove('o1');
      ctx.hud.remove('o2');
      ctx.hud.remove('n1');
      ctx.hud.value('c1', 'Blood arriving $p_{\\mathrm{CO_2}}$', 45, 'mmHg', 0);
      ctx.hud.value('c2', 'Alveolar air $p_{\\mathrm{CO_2}}$', 40, 'mmHg', 0);
      ctx.hud.note('n2', 'A small difference is enough: CO₂ dissolves about 20× more easily than O₂.');
    } else ctx.hud.clear();
  },
};
