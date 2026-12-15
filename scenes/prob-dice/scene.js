// Coins and dice: what a probability means, and why 7 is the most common total of two dice (Class 11).
//
// 1) The running fraction of heads settles towards 1/2 (law of large numbers). 2) 600 rolls of one die: about 100 each.
// 3) The 36 equally likely outcomes of two dice, coloured by total (diagonals). 4) The squares slide into piles by total:
// a triangle, 6 ways to make 7. 5) Thousands of real rolls grow towards that triangle. 6) Roll yourself, 1–3 dice.
// All the simulated rolls come from a seeded generator, and how many have been made is a function of the time spent
// in the step, so any frame can be shown on its own. The buttons in the last step add the teacher's own rolls.

const DUR = [7.4, 11.1, 8.7, 13.9, 12.5, 6.0, 5.3];
const GRID = { x: 150, y: 215, c: 70 };
const HIST = { x0: 700, base: 735, cw: 66, sq: 58 };
const hue = (sum, lo = 2, hi = 12) => `hsl(${Math.round(200 - ((sum - lo) / (hi - lo)) * 200)}, 72%, 60%)`;

// seeded random numbers (mulberry32)
const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// exact distribution of the total of k dice
const dist = (k) => {
  let d = [1];
  for (let i = 0; i < k; i++) {
    const n = new Array(d.length + 6).fill(0);
    d.forEach((p, j) => {
      for (let f = 1; f <= 6; f++) n[j + f] += p / 6;
    });
    d = n;
  }
  return d; // index = total
};

export default {
  title: 'Coins and dice: why 7?',
  kind: '2d',
  params: {
    dice: { label: 'Number of dice (last step)', min: 1, max: 3, step: 1, value: 2 },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The question', caption: 'Roll two dice and add. Which total comes up most often? Or are all totals equally likely?', duration: DUR[0] },
    { title: 'What does ½ mean?', caption: 'The fraction of heads jumps about at first, then settles closer and closer to ½.', duration: DUR[1] },
    { title: 'One die: ⅙ each', caption: '600 rolls: each face comes up about 100 times.', duration: DUR[2] },
    { title: 'Two dice: 36 equally likely pairs', caption: '6 × 6 = 36 outcomes. Colour each by its total: equal totals lie on diagonals.', duration: DUR[3] },
    { title: 'Pile them up by total', caption: '2 and 12: one way each. 7: six ways. P(7) = 6/36 = 1/6.', duration: DUR[4] },
    { title: 'Roll them for real', caption: 'Thousands of rolls grow towards the same triangle.', duration: DUR[5] },
    { title: 'Your turn', caption: 'Roll the dice yourself, or try one or three dice.', duration: DUR[6] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = { user: null };
    ctx.text(80, 70, 'Coins and dice: why 7?', { size: 40, weight: 700 });
    ctx.text(80, 112, 'Equally likely outcomes, and what probability means', { size: 24, fill: theme.inkDim });

    // ---------------------------------------------------------------- a die face (value set later)
    const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
    s.die = (x, y, size, parent) => {
      const g = ctx.g(parent);
      g.setAttribute('transform', `translate(${x},${y})`);
      ctx.rect(-size / 2, -size / 2, size, size, { fill: '#f4f1ea', stroke: '#1d2026', width: 2, r: size * 0.18 }, g);
      const pips = Array.from({ length: 6 }, () => ctx.circle(0, 0, size * 0.09, { fill: '#1d2026' }, g));
      return {
        g,
        set(v) {
          pips.forEach((p, i) => {
            const at = PIPS[v][i];
            p.setAttribute('opacity', at ? '1' : '0');
            if (at) {
              p.setAttribute('cx', String(at[0] * size * 0.27));
              p.setAttribute('cy', String(at[1] * size * 0.27));
            }
          });
        },
      };
    };

    // ---------------------------------------------------------------- question
    s.q = ctx.g();
    const d1 = s.die(640, 330, 120, s.q), d2 = s.die(800, 330, 120, s.q);
    d1.set(3);
    d2.set(4);
    ctx.text(960, 330, '= 7', { size: 60, weight: 800, fill: theme.ok }, s.q);
    ctx.rect(420, 470, 760, 160, { fill: 'rgba(255,181,71,0.08)', stroke: theme.accent, width: 2, r: 22 }, s.q);
    ctx.text(800, 525, 'Which total comes up most often?', { size: 36, weight: 700, anchor: 'middle' }, s.q);
    s.guess = ctx.text(800, 585, 'Guess first… 12? 6? all the same?', { size: 28, weight: 600, fill: theme.accent, anchor: 'middle' }, s.q);

    // ---------------------------------------------------------------- coin (step 2)
    s.coinG = ctx.g();
    s.coin = ctx.circle(300, 430, 110, { fill: '#e8c15a', stroke: '#9a7a2a', width: 6 }, s.coinG);
    s.coinFace = ctx.text(300, 434, 'H', { size: 110, weight: 800, fill: '#6b5220', anchor: 'middle' }, s.coinG);
    s.coinCount = ctx.text(300, 610, '', { size: 28, weight: 700, fill: theme.ink, anchor: 'middle' }, s.coinG);
    s.coinFrac = ctx.text(300, 655, '', { size: 34, weight: 800, fill: theme.accent, anchor: 'middle' }, s.coinG);
    s.coinPlot = ctx.plot({ x: 620, y: 220, w: 820, h: 480, xDomain: [0, 300], yDomain: [0, 1], xLabel: 'Number of flips', yLabel: 'Fraction of heads' }, s.coinG);
    s.coinHalf = s.coinPlot.series(theme.ok, 2);
    s.coinHalf.set([[0, 0.5], [300, 0.5]]);
    s.coinLine = s.coinPlot.series(theme.accent, 4);
    s.coinDot = s.coinPlot.marker(theme.accent);
    const fr = rng(11);
    s.coinSeq = Array.from({ length: 300 }, () => (fr() < 0.5 ? 1 : 0));

    // ---------------------------------------------------------------- one die (step 3)
    s.dieG = ctx.g();
    s.bigDie = s.die(300, 430, 170, s.dieG);
    s.dieCount = ctx.text(300, 610, '', { size: 28, weight: 700, fill: theme.ink, anchor: 'middle' }, s.dieG);
    s.dieBars = [];
    const DB = { x: 640, base: 700, w: 110 };
    for (let f = 1; f <= 6; f++) {
      const x = DB.x + (f - 1) * (DB.w + 20);
      const bar = ctx.rect(x, DB.base, DB.w, 0, { fill: theme.flow, r: 6 }, s.dieG);
      const lbl = ctx.text(x + DB.w / 2, DB.base - 20, '', { size: 24, weight: 700, fill: theme.ink, anchor: 'middle' }, s.dieG);
      const face = s.die(x + DB.w / 2, DB.base + 48, 56, s.dieG);
      face.set(f);
      s.dieBars.push({ bar, lbl, x });
    }
    ctx.line(DB.x - 10, DB.base, DB.x + 6 * (DB.w + 20), DB.base, { stroke: theme.inkDim, width: 2 }, s.dieG);
    s.dieExp = ctx.line(DB.x - 10, DB.base, DB.x + 6 * (DB.w + 20), DB.base, { stroke: theme.ok, width: 3, dash: '10 8' }, s.dieG);
    s.dieExpLbl = ctx.text(DB.x + 6 * (DB.w + 20) + 10, DB.base, '', { size: 22, weight: 700, fill: theme.ok }, s.dieG);
    s.DB = DB;
    const dr = rng(23);
    s.dieSeq = Array.from({ length: 600 }, () => 1 + Math.floor(dr() * 6));

    // ---------------------------------------------------------------- two dice: 6 × 6 grid and the piles
    s.twoG = ctx.g();
    for (let i = 1; i <= 6; i++) {
      ctx.text(GRID.x + (i - 0.5) * GRID.c, GRID.y - 26, String(i), { size: 26, weight: 800, fill: theme.flow, anchor: 'middle' }, s.twoG);
      ctx.text(GRID.x - 26, GRID.y + (i - 0.5) * GRID.c, String(i), { size: 26, weight: 800, fill: '#ff7a6b', anchor: 'middle' }, s.twoG);
    }
    ctx.text(GRID.x + 3 * GRID.c, GRID.y - 62, 'blue die', { size: 20, fill: theme.flow, anchor: 'middle' }, s.twoG);
    ctx.text(GRID.x - 60, GRID.y + 3 * GRID.c, 'red die', { size: 20, fill: '#ff7a6b', anchor: 'middle', transform: `rotate(-90 ${GRID.x - 60} ${GRID.y + 3 * GRID.c})` }, s.twoG);
    s.slots = []; // the grid frame stays behind when the squares move
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) s.slots.push(ctx.rect(GRID.x + c * GRID.c + 3, GRID.y + r * GRID.c + 3, GRID.c - 6, GRID.c - 6, { fill: 'none', stroke: 'rgba(255,255,255,0.12)', width: 1.5, r: 8 }, s.twoG));
    const height = {};
    s.squares = [];
    for (let r = 1; r <= 6; r++) {
      for (let c = 1; c <= 6; c++) {
        const sum = r + c;
        height[sum] = (height[sum] ?? 0) + 1;
        const g = ctx.g(s.twoG);
        ctx.rect(-HIST.sq / 2, -HIST.sq / 2, HIST.sq, HIST.sq, { fill: hue(sum), r: 8, stroke: 'rgba(0,0,0,0.3)', width: 1.5 }, g);
        ctx.text(0, 1, String(sum), { size: 24, weight: 800, fill: '#10141a', anchor: 'middle' }, g);
        const gx = GRID.x + (c - 0.5) * GRID.c, gy = GRID.y + (r - 0.5) * GRID.c;
        const hx = HIST.x0 + (sum - 2) * HIST.cw + HIST.cw / 2, hy = HIST.base - (height[sum] - 0.5) * (HIST.sq + 4);
        s.squares.push({ g, gx, gy, hx, hy, sum, order: r * 6 + c });
      }
    }
    for (let sum = 2; sum <= 12; sum++) {
      ctx.text(HIST.x0 + (sum - 2) * HIST.cw + HIST.cw / 2, HIST.base + 32, String(sum), { size: 24, weight: 800, fill: theme.ink, anchor: 'middle' }, s.twoG);
    }
    s.pileAxis = ctx.line(HIST.x0 - 8, HIST.base, HIST.x0 + 11 * HIST.cw + 8, HIST.base, { stroke: theme.inkDim, width: 2 }, s.twoG);
    s.ways = ctx.g(s.twoG);
    for (let sum = 2; sum <= 12; sum++) {
      const n = 6 - Math.abs(sum - 7);
      ctx.text(HIST.x0 + (sum - 2) * HIST.cw + HIST.cw / 2, HIST.base - n * (HIST.sq + 4) - 22, `${n}/36`, { size: 18, weight: 700, fill: theme.inkDim, anchor: 'middle' }, s.ways);
    }
    // frequency bars for real rolls (drawn over the outline of the pile)
    s.freqG = ctx.g();
    s.outline = ctx.path('', { stroke: theme.ok, width: 3, dash: '9 7', fill: 'none' }, s.freqG);
    s.bars = Array.from({ length: 16 }, () => ctx.rect(0, 0, 0, 0, { fill: theme.accent, opacity: 0.85, r: 4 }, s.freqG));
    s.barLbl = Array.from({ length: 16 }, () => ctx.text(0, 0, '', { size: 16, weight: 700, fill: theme.inkDim, anchor: 'middle' }, s.freqG));
    s.totLbl = Array.from({ length: 16 }, () => ctx.text(0, 0, '', { size: 22, weight: 800, fill: theme.ink, anchor: 'middle' }, s.freqG));
    s.rollCount = ctx.text(380, 720, '', { size: 30, weight: 800, fill: theme.accent, anchor: 'middle' }, s.twoG);
    s.sevenNote = ctx.text(380, 770, '', { size: 26, weight: 700, fill: theme.ok, anchor: 'middle' }, s.twoG);

    // ---------------------------------------------------------------- last step: your own dice
    s.userG = ctx.g();
    s.userDice = [0, 1, 2].map((k) => s.die(200 + k * 140, 330, 110, s.userG));
    s.userTotal = ctx.text(340, 460, '', { size: 44, weight: 800, fill: theme.ok, anchor: 'middle' }, s.userG);
    const roll = (times) => {
      const k = s.k ?? 2;
      if (!s.user || s.user.k !== k) s.user = { k, n: 0, counts: new Array(6 * k + 1).fill(0), last: null };
      for (let t = 0; t < times; t++) {
        const faces = Array.from({ length: k }, () => 1 + Math.floor(Math.random() * 6));
        s.user.counts[faces.reduce((a, b) => a + b, 0)]++;
        s.user.n++;
        s.user.last = faces;
      }
    };
    s.b1 = ctx.button(120, 540, 'Roll once', () => roll(1), { w: 180 }, s.userG);
    s.b100 = ctx.button(320, 540, 'Roll 100', () => roll(100), { w: 160 }, s.userG);
    s.b0 = ctx.button(120, 615, 'Start again', () => (s.user = null), { w: 200, color: theme.inkDim }, s.userG);
    return s;
  },

  update(ctx, s, f) {
    const { theme } = ctx;
    const step = f.step;
    const sec = f.t * DUR[step];
    const tech = f.params.tech >= 0.5;
    const sm = (a, b, x) => {
      const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
      return t * t * (3 - 2 * t);
    };
    if (s.stepWas !== step) {
      s.stepWas = step;
      s.t0 = f.time - sec;
    }
    const elapsed = Math.max(sec, f.time - s.t0); // keeps going after the narration has finished

    s.q.setAttribute('opacity', String(step === 0 ? sm(0.2, 1.0, sec) : 0));
    s.guess.setAttribute('opacity', String(sm(4.0, 5.0, sec)));

    // ---- coin
    s.coinG.setAttribute('opacity', step === 1 ? '1' : '0');
    if (step === 1) {
      const n = Math.min(300, Math.floor(2.6 * elapsed * elapsed));
      let h = 0;
      const pts = [];
      for (let i = 0; i < n; i++) {
        h += s.coinSeq[i];
        pts.push([i + 1, h / (i + 1)]);
      }
      s.coinLine.set(pts.length ? pts : [[0, 0.5]]);
      const fracH = n ? h / n : 0.5;
      s.coinDot.set(Math.max(n, 0.5), fracH, n ? fracH.toFixed(3) : '');
      s.coinFace.textContent = n && s.coinSeq[n - 1] ? 'H' : 'T';
      s.coinCount.textContent = `${h} heads in ${n} flips`;
      s.coinFrac.textContent = n ? `${h}/${n} = ${fracH.toFixed(3)}` : '';
    }

    // ---- one die
    s.dieG.setAttribute('opacity', step === 2 ? '1' : '0');
    if (step === 2) {
      const n = Math.min(600, Math.floor(8 * elapsed * elapsed));
      const counts = [0, 0, 0, 0, 0, 0, 0];
      for (let i = 0; i < n; i++) counts[s.dieSeq[i]]++;
      const k = 3.4; // px per roll
      s.dieBars.forEach(({ bar, lbl }, i) => {
        const hgt = counts[i + 1] * k;
        bar.setAttribute('y', String(s.DB.base - hgt));
        bar.setAttribute('height', String(hgt));
        lbl.setAttribute('y', String(s.DB.base - hgt - 20));
        lbl.textContent = String(counts[i + 1]);
      });
      const ey = s.DB.base - (n / 6) * k;
      s.dieExp.setAttribute('y1', String(ey));
      s.dieExp.setAttribute('y2', String(ey));
      s.dieExpLbl.setAttribute('y', String(ey));
      s.dieExpLbl.textContent = n ? `expected ${Math.round(n / 6)}` : '';
      s.dieCount.textContent = `${n} rolls`;
      if (n) s.bigDie.set(s.dieSeq[n - 1]);
    }

    // ---- two dice: grid (step 4), piles (step 5), real rolls (step 6)
    const two = step >= 3 && step <= 5;
    s.twoG.setAttribute('opacity', two ? String(step === 3 ? sm(0, 0.8, sec) : 1) : '0');
    const pile = step === 4 ? sm(1.0, 6.5, sec) : step === 5 ? 1 : 0;
    s.squares.forEach((q) => {
      const st = Math.min(Math.max(pile * 1.8 - (q.order / 42) * 0.8, 0), 1);
      const e = st * st * (3 - 2 * st);
      const appear = step === 3 ? sm(0.5 + (q.order / 42) * 4, 1.0 + (q.order / 42) * 4, sec) : 1;
      q.g.setAttribute('transform', `translate(${q.gx + (q.hx - q.gx) * e},${q.gy + (q.hy - q.gy) * e}) scale(${0.5 + 0.5 * appear})`);
      q.g.setAttribute('opacity', String(appear * (step === 5 ? 0.25 : 1)));
    });
    s.ways.setAttribute('opacity', String(step === 4 ? sm(7.0, 8.0, sec) : 0));
    s.pileAxis.setAttribute('opacity', step === 3 ? String(sm(6, 7, sec)) : '1');

    // ---- frequency bars: simulated (step 6) or the teacher's own (step 7)
    const last = step === 6;
    const k = last ? f.params.dice : 2;
    s.k = k;
    let counts = null, n = 0;
    if (step === 5) {
      n = Math.min(6000, Math.floor(20 * elapsed * elapsed));
      if (!s.sim || n < s.sim.n) s.sim = { n: 0, counts: new Array(13).fill(0), rng: rng(57) };
      while (s.sim.n < n) {
        const a = 1 + Math.floor(s.sim.rng() * 6), b = 1 + Math.floor(s.sim.rng() * 6);
        s.sim.counts[a + b]++;
        s.sim.n++;
      }
      counts = s.sim.counts;
    } else if (last) {
      if (s.user && s.user.k !== k) s.user = null;
      counts = s.user ? s.user.counts : new Array(6 * k + 1).fill(0);
      n = s.user ? s.user.n : 0;
    }
    s.freqG.setAttribute('opacity', step === 5 || last ? '1' : '0');
    s.userG.setAttribute('opacity', last ? '1' : '0');
    s.b1.visible = s.b100.visible = s.b0.visible = last;
    if (step === 5 || last) {
      const P = dist(k);
      const lo = k, hi = 6 * k, cols = hi - lo + 1;
      const x0 = last ? 640 : HIST.x0, wTot = last ? 800 : 11 * HIST.cw, cw = wTot / cols;
      const pMax = Math.max(...P);
      const scale = (last ? 430 : 6 * (HIST.sq + 4)) / pMax; // px per unit of probability: the outline's peak fills the height
      let d = '';
      for (let t = lo; t <= hi; t++) {
        const x = x0 + (t - lo) * cw, y = HIST.base - P[t] * scale;
        d += `${t === lo ? 'M' : 'L'}${x},${y} L${x + cw},${y} `;
      }
      s.outline.setAttribute('d', d + `L${x0 + cols * cw},${HIST.base}`);
      for (let i = 0; i < 16; i++) {
        const t = lo + i;
        const on = t <= hi;
        const frac = on && n ? counts[t] / n : 0;
        const h = frac * scale;
        const bx = x0 + i * cw + cw * 0.14;
        s.bars[i].setAttribute('x', String(bx));
        s.bars[i].setAttribute('width', String(on ? cw * 0.72 : 0));
        s.bars[i].setAttribute('y', String(HIST.base - h));
        s.bars[i].setAttribute('height', String(h));
        s.barLbl[i].setAttribute('x', String(bx + cw * 0.36));
        s.barLbl[i].setAttribute('y', String(HIST.base - Math.max(h, (P[t] ?? 0) * scale) - 16));
        s.barLbl[i].textContent = on && n ? String(counts[t]) : '';
        s.totLbl[i].setAttribute('x', String(bx + cw * 0.36));
        s.totLbl[i].setAttribute('y', String(HIST.base + 32));
        s.totLbl[i].textContent = last && on ? String(t) : '';
      }
      s.rollCount.textContent = step === 5 ? `${n} rolls` : '';
      s.sevenNote.textContent = step === 5 && n ? `7 came up ${counts[7]} times: ${(counts[7] / n).toFixed(3)} (1/6 = 0.167)` : '';
      if (last) {
        const faces = s.user?.last ?? [];
        s.userDice.forEach((d, i) => {
          d.g.setAttribute('opacity', i < k ? (faces[i] ? '1' : '0.25') : '0');
          d.set(faces[i] ?? 1);
        });
        s.userTotal.textContent = faces.length ? `total ${faces.reduce((a, b) => a + b, 0)}  ·  ${n} roll${n === 1 ? '' : 's'}` : 'Press Roll';
      }
    }

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step === 1) hud.math('p', 'P(H) = \\dfrac{\\text{favourable}}{\\text{total}} = \\dfrac{1}{2}');
    if (tech && (step === 4 || step === 5)) hud.math('p7', 'P(7) = \\dfrac{6}{36} = \\dfrac{1}{6}, \\quad P(2) = \\dfrac{1}{36}');
    if (tech && last) hud.note('d', `Green outline: exact probabilities for ${k} dice (6^${k} = ${6 ** k} outcomes)`);
  },
};
