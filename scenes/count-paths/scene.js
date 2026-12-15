// Shortest routes on a street grid: 4 right and 3 up = ⁷C₃ = 35 (Class 11, combinations / JEE).
//
// Routes as strings of R and U; counting by adding at each corner (ways to reach a corner = from the left + from below),
// which is Pascal's triangle tilted; and the choose-number reason: pick which 3 of the 7 moves are "up".
// The last step rebuilds the grid from the sliders and has a Random route button.

const DUR = [11.7, 7.3, 13.8, 6.0, 9.5, 5.7];
const AREA = { x: 260, y: 220, w: 760, h: 500 }; // where the grid lives
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
const choose = (n, r) => Math.round(fact(n) / (fact(r) * fact(n - r)));
const SUP = (n) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
const SUB = (n) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);
const ROUTES = ['RRRRUUU', 'URURURR', 'UUURRRR'];
const SLOT_DEMO = [[2, 4, 5], [0, 1, 2], [3, 5, 6]];
const ROUTE_COL = ['#4f9cec', '#ff7a6b', '#5ee39b'];

export default {
  title: 'How many routes to school?',
  kind: '2d',
  params: {
    w: { label: 'Blocks right (last step)', min: 1, max: 7, step: 1, value: 5 },
    h: { label: 'Blocks up (last step)', min: 1, max: 5, step: 1, value: 4 },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The question', caption: 'Arjun walks only right or up. School is 4 blocks right and 3 blocks up. How many shortest routes?', duration: DUR[0] },
    { title: 'Routes as words', caption: 'Every route is 4 R’s and 3 U’s, in some order.', duration: DUR[1] },
    { title: 'Add at every corner', caption: 'A corner can be reached only from the left or from below, so its number is the sum of those two. School: 35.', duration: DUR[2] },
    { title: 'It’s Pascal’s triangle', caption: 'Tilt the grid: each number is the sum of the two above it.', duration: DUR[3] },
    { title: 'Why ⁷C₃', caption: 'A route is 7 moves. Choose which 3 are up; the rest are right. ⁷C₃ = 35.', duration: DUR[4] },
    { title: 'Your turn', caption: 'Change the grid and press Random route.', duration: DUR[5] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = { random: null };
    ctx.text(80, 70, 'How many routes to school?', { size: 40, weight: 700 });
    ctx.text(80, 112, 'Grid paths, Pascal’s triangle and ⁿCᵣ', { size: 24, fill: theme.inkDim });

    s.gridG = ctx.g();
    s.build = (W, H) => {
      while (s.gridG.firstChild) s.gridG.removeChild(s.gridG.firstChild);
      const sp = Math.min(150, AREA.w / W, AREA.h / H);
      const x0 = AREA.x + (AREA.w - W * sp) / 2, y0 = AREA.y + AREA.h - (AREA.h - H * sp) / 2;
      const P = (i, j) => [x0 + i * sp, y0 - j * sp];
      // city blocks between the streets
      for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
        const [x, y] = P(i, j + 1);
        ctx.rect(x + 14, y + 14, sp - 28, sp - 28, { fill: '#2a313b', stroke: '#3a4350', width: 1.5, r: 10 }, s.gridG);
      }
      for (let i = 0; i <= W; i++) ctx.line(...P(i, 0), ...P(i, H), { stroke: '#56606d', width: 5, round: true }, s.gridG);
      for (let j = 0; j <= H; j++) ctx.line(...P(0, j), ...P(W, j), { stroke: '#56606d', width: 5, round: true }, s.gridG);
      // home and school
      const [hx, hy] = P(0, 0), [sx, sy] = P(W, H);
      ctx.path(`M${hx - 30},${hy + 26} L${hx - 30},${hy + 4} L${hx},${hy - 22} L${hx + 30},${hy + 4} L${hx + 30},${hy + 26} Z`, { fill: '#e0a458', stroke: '#1d2026', width: 2 }, s.gridG);
      ctx.text(hx, hy + 48, 'Home', { size: 22, weight: 700, fill: '#e0a458', anchor: 'middle' }, s.gridG);
      ctx.rect(sx - 34, sy - 30, 68, 50, { fill: '#4f9cec', stroke: '#1d2026', width: 2, r: 4 }, s.gridG);
      ctx.path(`M${sx - 40},${sy - 30} L${sx},${sy - 54} L${sx + 40},${sy - 30} Z`, { fill: '#3b7fc4', stroke: '#1d2026', width: 2 }, s.gridG);
      ctx.text(sx, sy - 76, 'School', { size: 22, weight: 700, fill: '#7dbbff', anchor: 'middle' }, s.gridG);
      // corner numbers
      s.nums = [];
      for (let i = 0; i <= W; i++) for (let j = 0; j <= H; j++) {
        const [x, y] = P(i, j);
        const g = ctx.g(s.gridG);
        const end = i === W && j === H;
        ctx.circle(x, y, end ? 30 : 22, { fill: end ? theme.ok : '#1b2027', stroke: end ? theme.ok : theme.accent, width: 2.5 }, g);
        ctx.text(x, y + 1, String(choose(i + j, i)), { size: choose(i + j, i) > 99 ? 17 : end ? 26 : 22, weight: 800, fill: end ? '#10141a' : theme.accent, anchor: 'middle' }, g);
        s.nums.push({ g, i, j, d: i + j });
      }
      s.routeEls = [0, 1, 2].map((k) => ctx.path('', { stroke: ROUTE_COL[k], width: 9, round: true, opacity: 0, fill: 'none' }, s.gridG));
      s.walker = ctx.circle(hx, hy, 15, { fill: '#ffffff', stroke: '#10141a', width: 3 }, s.gridG);
      s.P = P;
      s.W = W;
      s.H = H;
    };
    s.routeD = (word, upTo = 1) => {
      let i = 0, j = 0;
      let d = `M${s.P(0, 0).join(',')}`;
      const n = Math.round(word.length * upTo);
      for (let k = 0; k < n; k++) {
        if (word[k] === 'R') i++;
        else j++;
        d += ` L${s.P(i, j).join(',')}`;
      }
      return d;
    };
    s.walkAt = (word, u) => {
      const x = u * word.length;
      const k = Math.min(Math.floor(x), word.length - 1);
      let i = 0, j = 0;
      for (let q = 0; q < k; q++) word[q] === 'R' ? i++ : j++;
      const [ax, ay] = s.P(i, j);
      const [bx, by] = s.P(i + (word[k] === 'R' ? 1 : 0), j + (word[k] === 'U' ? 1 : 0));
      const t = Math.min(x - k, 1);
      return [ax + (bx - ax) * t, ay + (by - ay) * t];
    };

    // ---------------------------------------------------------------- right panel: route words / move slots
    s.words = ROUTES.map((w, k) => ctx.text(1120, 300 + k * 70, '', { size: 40, weight: 800, fill: ROUTE_COL[k], mono: true }));
    s.slotG = ctx.g();
    s.slots = Array.from({ length: 7 }, (_, k) => {
      const g = ctx.g(s.slotG);
      const bg = ctx.rect(1090 + k * 64, 380, 56, 70, { fill: 'rgba(255,255,255,0.05)', stroke: 'rgba(255,255,255,0.25)', width: 2, r: 10 }, g);
      const t = ctx.text(1118 + k * 64, 416, 'R', { size: 34, weight: 800, fill: theme.ink, anchor: 'middle', mono: true }, g);
      ctx.text(1118 + k * 64, 470, String(k + 1), { size: 18, fill: theme.inkDim, anchor: 'middle' }, g);
      return { bg, t };
    });
    s.slotTitle = ctx.text(1090, 330, '7 moves: choose 3 to be U', { size: 28, weight: 700, fill: theme.ink }, s.slotG);
    s.slotSum = ctx.text(1090, 540, '⁷C₃ = 35 ways to choose', { size: 34, weight: 800, fill: theme.ok }, s.slotG);

    // Pascal's triangle
    s.pascal = ctx.g();
    for (let row = 0; row <= 7; row++) {
      for (let k = 0; k <= row; k++) {
        const x = 1340 + (k - row / 2) * 54, y = 215 + row * 64;
        const inGrid = k <= 4 && row - k <= 3;
        ctx.text(x, y, String(choose(row, k)), { size: 24, weight: 800, fill: inGrid ? theme.accent : theme.inkDim, anchor: 'middle', opacity: inGrid ? 1 : 0.5 }, s.pascal);
      }
    }
    ctx.text(1340, 745, 'Each number = the two above it added', { size: 22, fill: theme.inkDim, anchor: 'middle' }, s.pascal);

    // question card and answers
    s.qCard = ctx.g();
    ctx.rect(1080, 300, 470, 260, { fill: 'rgba(255,181,71,0.08)', stroke: theme.accent, width: 2, r: 22 }, s.qCard);
    ctx.text(1315, 360, 'Only right or up.', { size: 30, weight: 700, anchor: 'middle' }, s.qCard);
    ctx.text(1315, 410, 'How many shortest', { size: 30, weight: 700, anchor: 'middle' }, s.qCard);
    ctx.text(1315, 450, 'routes to school?', { size: 30, weight: 700, anchor: 'middle' }, s.qCard);
    s.guess = ctx.text(1315, 515, 'Guess first…', { size: 26, weight: 600, fill: theme.accent, anchor: 'middle' }, s.qCard);
    s.answer = ctx.text(640, 800, '', { size: 34, weight: 800, fill: theme.ok, anchor: 'middle' });
    s.btn = ctx.button(1090, 620, 'Random route', () => {
      const word = Array.from({ length: s.W }, () => 'R').concat(Array.from({ length: s.H }, () => 'U'));
      for (let i = word.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [word[i], word[j]] = [word[j], word[i]];
      }
      s.random = word.join('');
      s.randomAt = performance.now() / 1000;
    }, { w: 230 });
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
    const last = step === 5;
    const W = last ? f.params.w : 4, H = last ? f.params.h : 3;
    const key = `${W}|${H}`;
    if (key !== s.key) {
      s.key = key;
      s.build(W, H);
      if (s.random && s.random.length !== W + H) s.random = null;
    }
    if (last && s.lastStep !== 5) s.random = null;
    s.lastStep = step;

    // ---- corner numbers: filled diagonal by diagonal in step 3, shown after; the school's number only at the end
    const fill = step === 2 ? sm(2.0, 11.0, sec) * (W + H + 1) : step >= 2 ? 99 : -1;
    s.nums.forEach((n) => n.g.setAttribute('opacity', n.d < fill ? '1' : '0'));

    // ---- routes
    s.routeEls.forEach((e) => e.setAttribute('opacity', '0'));
    s.words.forEach((t) => (t.textContent = ''));
    let walkWord = null, walkU = 0;
    if (step === 1) {
      ROUTES.forEach((w, k) => {
        const t0 = 0.4 + k * 2.2;
        const u = sm(t0, t0 + 1.8, sec);
        if (u <= 0) return;
        s.routeEls[k].setAttribute('d', s.routeD(w, u));
        s.routeEls[k].setAttribute('opacity', '0.85');
        s.words[k].textContent = w.slice(0, Math.round(w.length * u)).split('').join(' ');
        if (u < 1) {
          walkWord = w;
          walkU = u;
        }
      });
    } else if (step === 4) {
      const which = Math.min(Math.floor(sec / 3.0), 2);
      const ups = SLOT_DEMO[which];
      const word = Array.from({ length: 7 }, (_, k) => (ups.includes(k) ? 'U' : 'R')).join('');
      s.routeEls[which].setAttribute('d', s.routeD(word, 1));
      s.routeEls[which].setAttribute('opacity', '0.9');
      s.slots.forEach((sl, k) => {
        const up = ups.includes(k);
        sl.t.textContent = word[k];
        sl.t.setAttribute('fill', up ? ROUTE_COL[which] : theme.ink);
        sl.bg.setAttribute('stroke', up ? ROUTE_COL[which] : 'rgba(255,255,255,0.25)');
        sl.bg.setAttribute('stroke-width', up ? '4' : '2');
      });
      walkWord = word;
      walkU = sm(which * 3.0 + 0.3, which * 3.0 + 2.6, sec);
    } else if (last && s.random) {
      const u = sm(0, 2.0, performance.now() / 1000 - s.randomAt);
      s.routeEls[0].setAttribute('d', s.routeD(s.random, u));
      s.routeEls[0].setAttribute('opacity', '0.9');
      s.words[0].textContent = s.random.split('').join(' ');
      walkWord = s.random;
      walkU = u;
    }
    const [wx, wy] = walkWord ? s.walkAt(walkWord, walkU) : s.P(0, 0);
    s.walker.setAttribute('cx', String(wx));
    s.walker.setAttribute('cy', String(wy));
    if (last) s.words[0].setAttribute('font-size', String(W + H > 8 ? 30 : 40));

    s.slotG.setAttribute('opacity', String(step === 4 ? sm(0, 0.6, sec) : 0));
    s.pascal.setAttribute('opacity', String(step === 3 ? sm(0, 1.0, sec) : 0));
    s.qCard.setAttribute('opacity', String(step === 0 ? sm(0.6, 1.4, sec) : 0));
    s.guess.setAttribute('opacity', String(sm(8.5, 9.5, sec)));
    s.btn.visible = last;

    // ---- answer line
    let ans = '';
    if (step === 1 && sec > 6.6) ans = '4 R and 3 U, every time';
    if (step === 2 && sec > 11.2) ans = '35 shortest routes';
    if (step === 3 || step === 4) ans = '35 shortest routes';
    if (last) ans = `${W} right, ${H} up: ${SUP(W + H)}C${SUB(H)} = ${choose(W + H, H)} routes`;
    s.answer.textContent = ans;

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step === 2) hud.math('r', 'N(i, j) = N(i-1, j) + N(i, j-1)');
    if (tech && step === 3) hud.math('p', '{}^{n}C_{r} = {}^{n-1}C_{r-1} + {}^{n-1}C_{r}');
    if (tech && (step === 4 || last)) hud.math('c', '\\text{routes} = {}^{m+n}C_{n} = \\dfrac{(m+n)!}{m!\\,n!}');
  },
};
