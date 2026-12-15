// The Galton board: coin flips → Pascal's triangle → binomial → bell curve (Class 11–12, statistics).
//
// Each ball bounces right with probability p at each of R rows; its bin is the number of rights. The number of paths
// to bin k is ᴿCₖ (Pascal's triangle again), so P(bin k) = ᴿCₖ pᵏ (1−p)ᴿ⁻ᵏ. With many rows the pile approaches the
// normal curve with mean Rp and standard deviation √(Rp(1−p)).
// Balls are released at a steady rate; ball k's path comes from a seeded generator, so the board at any moment is a
// function of the time spent in the step (any frame can be shown on its own).

const DUR = [10.4, 8.9, 13.4, 7.4, 11.5, 6.6];
const TOP = [720, 205];
const BIN_BASE = 790;
const ONE_PATH = [1, 0, 1, 1, 0, 1];
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
const choose = (n, k) => Math.round(fact(n) / (fact(k) * fact(n - k)));
const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export default {
  title: 'The Galton board: from coin flips to the bell curve',
  kind: '2d',
  params: {
    rows: { label: 'Rows of pegs (last step)', min: 2, max: 14, step: 1, value: 10 },
    p: { label: 'Chance of bouncing right (last step)', min: 0.2, max: 0.8, step: 0.05, value: 0.5, unit: '' },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The question', caption: 'Drop balls through rows of pegs; at each peg a ball bounces left or right. Where do they land, and what shape does the pile make?', duration: DUR[0] },
    { title: 'One ball = six coin flips', caption: 'Left or right at each of 6 rows: the path is a string of L’s and R’s.', duration: DUR[1] },
    { title: 'Count the paths', caption: 'Paths to each peg add up like Pascal’s triangle. Paths to the bins: 1, 6, 15, 20, 15, 6, 1 out of 64.', duration: DUR[2] },
    { title: 'Many balls', caption: 'Every path is equally likely, so the pile grows into the shape of the path counts.', duration: DUR[3] },
    { title: 'More rows: the bell curve', caption: 'With more rows the pile becomes the smooth normal curve, which appears whenever many small random effects add up.', duration: DUR[4] },
    { title: 'Your turn', caption: 'Change the rows, or tilt the pegs so balls go right more often. Press Start again to clear the pile.', duration: DUR[5] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = { resetAt: 0 };
    ctx.text(80, 70, 'The Galton board', { size: 40, weight: 700 });
    ctx.text(80, 112, 'From coin flips to the bell curve', { size: 24, fill: theme.inkDim });

    s.board = ctx.g();
    s.build = (R) => {
      while (s.board.firstChild) s.board.removeChild(s.board.firstChild);
      const sx = Math.min(78, 820 / (R + 1)), sy = Math.min(62, 400 / R);
      const binTop = TOP[1] + R * sy + 8;
      s.geo = { R, sx, sy, binTop };
      s.pegs = [];
      for (let r = 0; r < R; r++) for (let j = 0; j <= r; j++) {
        const x = TOP[0] + (j - r / 2) * sx, y = TOP[1] + r * sy;
        const peg = ctx.circle(x, y, Math.max(3.5, Math.min(7, sx / 10)), { fill: '#aab4bf' }, s.board);
        const num = ctx.text(x, y - 18, String(choose(r, j)), { size: Math.max(12, Math.min(20, sx / 3.6)), weight: 800, fill: theme.accent, anchor: 'middle', opacity: 0 }, s.board);
        s.pegs.push({ peg, num, r, j, x, y });
      }
      // bins
      for (let k = 0; k <= R + 1; k++) {
        const x = TOP[0] + (k - (R + 1) / 2) * sx;
        ctx.line(x, binTop, x, BIN_BASE, { stroke: '#56606d', width: 2.5 }, s.board);
      }
      ctx.line(TOP[0] - ((R + 1) / 2) * sx, BIN_BASE, TOP[0] + ((R + 1) / 2) * sx, BIN_BASE, { stroke: '#56606d', width: 3 }, s.board);
      s.bars = Array.from({ length: R + 1 }, () => ctx.rect(0, 0, 0, 0, { fill: theme.flow, opacity: 0.9, r: 4 }, s.board));
      s.binNums = Array.from({ length: R + 1 }, (_, k) => ctx.text(TOP[0] + (k - R / 2) * sx, BIN_BASE + 26, '', { size: Math.max(12, Math.min(22, sx / 3.4)), weight: 800, fill: theme.accent, anchor: 'middle' }, s.board));
      s.outline = ctx.path('', { stroke: theme.ok, width: 3, dash: '8 6', fill: 'none' }, s.board);
      s.bell = ctx.path('', { stroke: '#ff7a6b', width: 4, fill: 'none' }, s.board);
      s.pathLine = ctx.path('', { stroke: theme.accent, width: 4, fill: 'none', round: true }, s.board);
      s.balls = Array.from({ length: 110 }, () => ctx.circle(0, 0, Math.max(4, Math.min(9, sx / 8)), { fill: '#ffd166', stroke: '#8a6a20', width: 1.5, opacity: 0 }, s.board));
      s.funnel = ctx.path(`M${TOP[0] - 60},${TOP[1] - 70} L${TOP[0] - 12},${TOP[1] - 30} M${TOP[0] + 60},${TOP[1] - 70} L${TOP[0] + 12},${TOP[1] - 30}`, { stroke: '#56606d', width: 4, round: true }, s.board);
    };
    // where a ball is, given its path and how far it has fallen (rows, fractional)
    s.ballAt = (bits, u) => {
      const { R, sx, sy, binTop } = s.geo;
      if (u <= 0) return [TOP[0], TOP[1] - 40 + 30 * (1 + u)];
      if (u >= R) {
        const k = bits.reduce((a, b) => a + b, 0);
        return [TOP[0] + (k - R / 2) * sx, binTop + (u - R) * 200];
      }
      const r = Math.floor(u), f = u - r;
      let k = 0;
      for (let i = 0; i < r; i++) k += bits[i];
      const x0 = TOP[0] + (k - r / 2) * sx, y0 = TOP[1] + r * sy - 12;
      const x1 = TOP[0] + (k + bits[r] - (r + 1) / 2) * sx, y1 = TOP[1] + (r + 1) * sy - 12;
      return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - Math.sin(Math.PI * f) * sy * 0.35];
    };

    s.word = ctx.text(1200, 300, '', { size: 46, weight: 800, fill: theme.accent, mono: true });
    s.wordNote = ctx.text(1200, 360, '', { size: 26, weight: 700, fill: theme.inkDim });
    s.side = ctx.text(1200, 300, '', { size: 28, weight: 700, fill: theme.ink });
    s.side2 = ctx.text(1200, 345, '', { size: 26, weight: 600, fill: theme.inkDim });
    s.q = ctx.g();
    ctx.rect(1110, 260, 440, 230, { fill: 'rgba(255,181,71,0.08)', stroke: theme.accent, width: 2, r: 22 }, s.q);
    ctx.text(1330, 320, 'Where will they land?', { size: 30, weight: 700, anchor: 'middle' }, s.q);
    ctx.text(1330, 365, 'What shape is the pile?', { size: 30, weight: 700, anchor: 'middle' }, s.q);
    s.guess = ctx.text(1330, 440, 'Guess first…', { size: 26, weight: 600, fill: theme.accent, anchor: 'middle' }, s.q);
    s.btn = ctx.button(1200, 520, 'Start again', () => (s.resetAt = s.elapsed ?? 0), { w: 210 });
    s.key = '';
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
      s.resetAt = 0;
    }
    const elapsed = Math.max(sec, f.time - s.t0);
    s.elapsed = elapsed;
    const last = step === 5;
    const R = last ? f.params.rows : step === 4 ? 12 : 6;
    const p = last ? f.params.p : 0.5;
    const key = `${R}`;
    if (key !== s.key) {
      s.key = key;
      s.build(R);
    }
    if (last && s.pWas !== p) s.resetAt = elapsed; // a new tilt starts a new pile
    s.pWas = p;
    const { sx, binTop } = s.geo;

    s.q.setAttribute('opacity', String(step === 0 ? sm(0.4, 1.2, sec) : 0));
    s.guess.setAttribute('opacity', String(sm(6.5, 7.5, sec)));
    s.btn.visible = last;

    // ---- Pascal numbers on the pegs (step 3)
    const pas = step === 2 ? sm(0.5, 7.0, sec) * R : -1;
    s.pegs.forEach((pg) => pg.num.setAttribute('opacity', pg.r < pas ? '1' : '0'));

    // ---- balls
    s.balls.forEach((b) => b.setAttribute('opacity', '0'));
    s.pathLine.setAttribute('d', '');
    const counts = new Array(R + 1).fill(0);
    let landed = 0;
    if (step === 0 || step === 1) {
      // one ball, slowly (step 2), or waiting at the top (step 1)
      const u = step === 1 ? (sec - 1.0) / 0.95 : -1;
      const [x, y] = s.ballAt(ONE_PATH, Math.min(u, R + 0.25));
      s.balls[0].setAttribute('cx', String(x));
      s.balls[0].setAttribute('cy', String(Math.min(y, BIN_BASE - 10)));
      s.balls[0].setAttribute('opacity', '1');
      if (step === 1) {
        let d = `M${TOP[0]},${TOP[1] - 12}`;
        const done = Math.max(0, Math.min(Math.floor(u), R));
        let k = 0;
        for (let r = 0; r < done; r++) {
          k += ONE_PATH[r];
          d += ` L${TOP[0] + (k - (r + 1) / 2) * sx},${s.geo.sy * (r + 1) + TOP[1] - 12}`;
        }
        s.pathLine.setAttribute('d', d);
        s.word.textContent = ONE_PATH.slice(0, done).map((b) => (b ? 'R' : 'L')).join(' ');
        s.wordNote.textContent = done === R ? '4 rights → bin 4' : '';
      }
    } else if (step >= 3) {
      const rate = step === 3 ? 30 : step === 4 ? 70 : 60;
      const fallTime = 0.11 * R + 0.6;
      const tRun = elapsed - s.resetAt;
      const released = Math.max(0, Math.floor(tRun * rate));
      let pool = 0;
      const seed = step * 1000 + R * 31 + Math.round(p * 100);
      if (!s.paths || s.paths.seed !== seed) s.paths = { seed, list: [] };
      while (s.paths.list.length < released) {
        const r = rng(seed * 7919 + s.paths.list.length);
        s.paths.list.push(Array.from({ length: R }, () => (r() < p ? 1 : 0)));
      }
      for (let k = 0; k < released; k++) {
        const bits = s.paths.list[k];
        const age = tRun - k / rate;
        const u = age / 0.11;
        if (age >= fallTime) {
          counts[bits.reduce((a, b) => a + b, 0)]++;
          landed++;
        } else if (pool < s.balls.length) {
          const [x, y] = s.ballAt(bits, u - 1);
          const b = s.balls[pool++];
          b.setAttribute('cx', x.toFixed(1));
          b.setAttribute('cy', Math.min(y, BIN_BASE - 8).toFixed(1));
          b.setAttribute('opacity', '1');
        }
      }
    }

    // ---- pile, the exact binomial outline, and the bell curve
    const P = Array.from({ length: R + 1 }, (_, k) => choose(R, k) * Math.pow(p, k) * Math.pow(1 - p, R - k));
    const pMax = Math.max(...P);
    const H = BIN_BASE - binTop - 10;
    const grow = Math.min(1, landed / 150);
    s.bars.forEach((b, k) => {
      const h = landed ? (counts[k] / landed / pMax) * H * grow : 0;
      b.setAttribute('x', String(TOP[0] + (k - R / 2) * sx - sx * 0.38));
      b.setAttribute('width', String(sx * 0.76));
      b.setAttribute('y', String(BIN_BASE - h));
      b.setAttribute('height', String(h));
    });
    const outlineOn = (step === 3 && sec > 3) || step >= 4;
    if (outlineOn) {
      let d = '';
      P.forEach((q, k) => {
        const x = TOP[0] + (k - R / 2) * sx - sx / 2, y = BIN_BASE - (q / pMax) * H;
        d += `${k ? 'L' : 'M'}${x},${y} L${x + sx},${y} `;
      });
      s.outline.setAttribute('d', d);
    } else s.outline.setAttribute('d', '');
    if ((step === 4 && sec > 4) || last) {
      const mu = R * p, sd = Math.sqrt(R * p * (1 - p));
      let d = '';
      for (let i = 0; i <= 120; i++) {
        const k = -0.5 + ((R + 1) * i) / 120;
        const dens = Math.exp(-((k - mu) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
        d += `${i ? 'L' : 'M'}${TOP[0] + (k - R / 2) * sx},${BIN_BASE - (dens / pMax) * H}`;
      }
      s.bell.setAttribute('d', d);
    } else s.bell.setAttribute('d', '');

    // ---- bin labels: path counts (step 3), counts (later)
    s.binNums.forEach((t, k) => {
      if (step === 2) t.textContent = sec > 7.5 ? String(choose(R, k)) : '';
      else if (step >= 3 && R <= 12) t.textContent = String(counts[k]);
      else t.textContent = '';
    });

    // ---- side text
    s.word.setAttribute('opacity', step === 1 ? '1' : '0');
    s.wordNote.setAttribute('opacity', step === 1 ? '1' : '0');
    s.side.textContent = '';
    s.side2.textContent = '';
    if (step === 2 && sec > 7.5) {
      s.side.textContent = `${2 ** R} paths in all`;
      s.side2.textContent = `middle bin: 20 of 64 = ${(20 / 64).toFixed(2)}`;
    }
    if (step >= 3) {
      s.side.textContent = `${landed} balls`;
      s.side2.textContent = step === 4 && sec > 4 ? 'red: the normal (bell) curve' : outlineOn ? 'green: exact chance for each bin' : '';
    }

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 2) {
      hud.math('b', 'P(k) = {}^{n}C_{k}\\, p^{k} (1-p)^{n-k}');
      if (step >= 4) {
        hud.value('mu', 'Mean $\\mu = np$', R * p, '', 2);
        hud.value('sd', 'Spread $\\sigma = \\sqrt{np(1-p)}$', Math.sqrt(R * p * (1 - p)), '', 2);
      }
    }
  },
};
