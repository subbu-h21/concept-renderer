// Permutations: 5 friends in 5 chairs = 5! = 120; in 3 chairs = 5 × 4 × 3 = 60 = ⁵P₃ (Class 11).
//
// Chairs fill one at a time, with dashed lines from everyone still standing to the chair being filled ("k choices").
// Step 4 lays out all 120 seatings, grouped by who takes the first chair. The last step has sliders for friends and
// chairs and a Shuffle button that seats them in a random order.

const DUR = [8.0, 4.9, 11.7, 13.0, 13.3, 8.9];
const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const COLS = ['#4f9cec', '#ff7a6b', '#5ee39b', '#ffd166', '#c9a7ff', '#f4a261', '#2ec4b6'];
const CX = 800, CHAIR_Y = 330, WAIT_Y = 640;
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));

export default {
  title: 'Five friends, five chairs: permutations',
  kind: '2d',
  params: {
    n: { label: 'Friends n (last step)', min: 2, max: 7, step: 1, value: 5 },
    r: { label: 'Chairs r (last step)', min: 1, max: 7, step: 1, value: 3 },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The question', caption: '5 friends, a row of 5 chairs. In how many different orders can they sit? Guess first.', duration: DUR[0] },
    { title: 'First chair: 5 choices', caption: 'Anyone can take the first chair.', duration: DUR[1] },
    { title: '4, then 3, then 2, then 1', caption: 'Each person who sits leaves one fewer choice: 5 × 4 × 3 × 2 × 1.', duration: DUR[2] },
    { title: 'All 120 of them', caption: 'Every possible seating, grouped by who sits first: 5 blocks of 24. 5 × 4 × 3 × 2 × 1 is written 5! (5 factorial).', duration: DUR[3] },
    { title: 'Only 3 chairs', caption: '5 choices, then 4, then 3: stop multiplying when the chairs run out. 60 = ⁵P₃.', duration: DUR[4] },
    { title: 'Your turn', caption: 'Change the friends and chairs, and press Shuffle to seat them in a random order.', duration: DUR[5] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = { shuffle: null, shuffleAt: -10 };
    ctx.text(80, 70, 'Five friends, five chairs', { size: 40, weight: 700 });
    ctx.text(80, 112, 'Permutations: how many orders?', { size: 24, fill: theme.inkDim });

    // ---------------------------------------------------------------- chairs (up to 7), drawn as a seat with a back
    s.chairs = Array.from({ length: 7 }, () => {
      const g = ctx.g();
      ctx.rect(-48, -70, 96, 16, { fill: '#7a5a3e', r: 5 }, g);
      ctx.rect(-42, -56, 10, 52, { fill: '#6a4c34', r: 3 }, g);
      ctx.rect(32, -56, 10, 52, { fill: '#6a4c34', r: 3 }, g);
      ctx.rect(-52, -6, 104, 18, { fill: '#8d6a4a', r: 6 }, g);
      ctx.rect(-46, 12, 9, 56, { fill: '#5a4030', r: 3 }, g);
      ctx.rect(37, 12, 9, 56, { fill: '#5a4030', r: 3 }, g);
      const num = ctx.text(0, 100, '', { size: 22, weight: 700, fill: theme.inkDim, anchor: 'middle' }, g);
      return { g, num };
    });
    s.choiceLines = ctx.g();
    s.lines = Array.from({ length: 7 }, () => ctx.line(0, 0, 0, 0, { stroke: theme.accent, width: 2.5, dash: '8 8', opacity: 0 }, s.choiceLines));
    s.choiceLabel = ctx.text(0, 0, '', { size: 30, weight: 800, fill: theme.accent, anchor: 'middle' });

    // ---------------------------------------------------------------- friends
    s.people = NAMES.map((nm, i) => {
      const g = ctx.g();
      ctx.circle(0, 0, 36, { fill: COLS[i], stroke: 'rgba(0,0,0,0.35)', width: 2 }, g);
      ctx.text(0, 2, nm, { size: 30, weight: 800, fill: '#10141a', anchor: 'middle' }, g);
      return g;
    });
    s.waitLabel = ctx.text(CX, WAIT_Y + 80, 'still standing', { size: 22, fill: theme.inkDim, anchor: 'middle' });

    // ---------------------------------------------------------------- the product being built, and the answer
    s.product = ctx.text(CX, 790, '', { size: 40, weight: 800, fill: theme.ok, anchor: 'middle' });

    // ---------------------------------------------------------------- question card
    s.qCard = ctx.g();
    ctx.rect(420, 440, 760, 150, { fill: 'rgba(255,181,71,0.08)', stroke: theme.accent, width: 2, r: 22 }, s.qCard);
    ctx.text(800, 490, 'In how many orders can they sit?', { size: 36, weight: 700, anchor: 'middle' }, s.qCard);
    s.guess = ctx.text(800, 548, 'Guess first…  25?  50?', { size: 28, weight: 600, fill: theme.accent, anchor: 'middle' }, s.qCard);

    // ---------------------------------------------------------------- all 120 seatings (step 4)
    const perms = [];
    const permute = (arr, pre) => {
      if (!arr.length) return perms.push(pre);
      arr.forEach((x, i) => permute([...arr.slice(0, i), ...arr.slice(i + 1)], [...pre, x]));
    };
    permute([0, 1, 2, 3, 4], []);
    s.all = ctx.g();
    for (let b = 0; b < 5; b++) ctx.rect(150 + b * 268 - 18, 186, 262, 516, { fill: 'rgba(255,255,255,0.035)', stroke: 'rgba(255,255,255,0.1)', r: 14 }, s.all);
    s.mini = perms.map((p, k) => {
      const block = p[0];
      const within = k % 24;
      const bx = 150 + block * 268, by = 200;
      const x = bx + (within % 3) * 84, y = by + Math.floor(within / 3) * 64;
      const g = ctx.g(s.all);
      ctx.rect(x - 6, y - 12, 78, 24, { fill: 'rgba(255,255,255,0.04)', r: 8 }, g);
      p.forEach((who, j) => ctx.circle(x + 6 + j * 15, y, 6.5, { fill: COLS[who] }, g));
      return g;
    });
    for (let b = 0; b < 5; b++) {
      ctx.text(150 + b * 268 + 120, 165, `${NAMES[b]} first: 24`, { size: 22, weight: 700, fill: COLS[b], anchor: 'middle' }, s.all);
    }
    s.allTotal = ctx.text(CX, 760, '5! = 5 × 4 × 3 × 2 × 1 = 120', { size: 40, weight: 800, fill: theme.ok, anchor: 'middle' }, s.all);

    // ---------------------------------------------------------------- shuffle button (last step)
    s.btn = ctx.button(120, 700, 'Shuffle', () => {
      const n = s.lastN ?? 5;
      const order = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      s.shuffle = order;
      s.shuffleAt = performance.now() / 1000;
    }, { w: 180 });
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
    const n = last ? f.params.n : 5;
    const r = last ? Math.min(f.params.r, f.params.n) : step === 4 ? 3 : 5;
    s.lastN = n;
    if (last && s.lastStep !== 5) s.shuffle = null; // a fresh start each time the step is entered
    s.lastStep = step;

    // ---- who sits where, and when (seconds into the step): fill chairs left to right in name order
    // step 2: chair 1 at 3.0 s; step 3: chairs 2–5 every 2.2 s; step 5: chairs 1–3 every 2.6 s
    let seatTimes = [];
    if (step === 1) seatTimes = [3.0];
    else if (step === 2) seatTimes = [-1, 1.6, 3.8, 6.0, 8.2];
    else if (step === 4) seatTimes = [2.0, 4.6, 7.2];
    else if (last) seatTimes = Array.from({ length: r }, () => -1);
    const order = last && s.shuffle && s.shuffle.length === n ? s.shuffle : Array.from({ length: n }, (_, i) => i);
    const filling = step === 1 || step === 2 || step === 4;
    const chairX = (j) => CX + (j - (r - 1) / 2) * 150;
    const waitX = (i) => CX + (i - (n - 1) / 2) * 120;
    const now = performance.now() / 1000;
    const shuffleK = last ? sm(0, 0.8, now - s.shuffleAt) : 1;

    // chairs
    const showChairs = step !== 3 ? (step === 0 ? sm(0, 0.8, sec) : 1) : 1 - sm(0, 0.8, sec);
    s.chairs.forEach((c, j) => {
      const on = j < r && (step !== 0 || j < 5);
      c.g.setAttribute('transform', `translate(${on ? chairX(j) : -500},${CHAIR_Y})`);
      c.g.setAttribute('opacity', String(on ? showChairs : 0));
      c.num.textContent = on && step !== 0 ? `chair ${j + 1}` : '';
    });

    // people
    let seatedCount = 0;
    const showPeople = step === 3 ? 1 - sm(0, 0.8, sec) : 1;
    s.people.forEach((g, i) => {
      if (i >= n) {
        g.setAttribute('opacity', '0');
        return;
      }
      const slot = order.indexOf(i); // chair this person gets (if < r)
      let k = 0;
      if (slot < r && slot < seatTimes.length) {
        const t0 = seatTimes[slot];
        k = t0 < 0 ? 1 : sm(t0, t0 + 0.8, sec);
        if (last && s.shuffle) k = shuffleK;
      }
      if (k > 0.99) seatedCount++;
      const x0 = waitX(i), y0 = WAIT_Y;
      const x1 = slot < r ? chairX(slot) : x0, y1 = CHAIR_Y - 40;
      const hop = Math.sin(Math.PI * k) * 60;
      g.setAttribute('transform', `translate(${x0 + (x1 - x0) * k},${y0 + (y1 - y0) * k - hop})`);
      g.setAttribute('opacity', String(showPeople));
    });

    // choice lines: from everyone still standing to the next chair
    const nextChair = filling ? seatTimes.findIndex((t0) => t0 >= 0 && sec < t0 + 0.8) : -1;
    const lineOn = nextChair >= 0 ? sm(Math.max(seatTimes[nextChair] - 1.4, 0), Math.max(seatTimes[nextChair] - 0.9, 0.3), sec) * (1 - sm(seatTimes[nextChair] + 0.1, seatTimes[nextChair] + 0.5, sec)) : 0;
    const standing = Array.from({ length: n }, (_, i) => i).filter((i) => order.indexOf(i) >= nextChair);
    s.lines.forEach((ln, i) => {
      const who = standing[i];
      if (who === undefined || nextChair < 0) return ln.setAttribute('opacity', '0');
      ln.setAttribute('x1', String(waitX(who)));
      ln.setAttribute('y1', String(WAIT_Y - 36));
      ln.setAttribute('x2', String(chairX(nextChair)));
      ln.setAttribute('y2', String(CHAIR_Y + 70));
      ln.setAttribute('opacity', String(lineOn));
    });
    if (nextChair >= 0) {
      s.choiceLabel.textContent = `${standing.length} choice${standing.length === 1 ? '' : 's'}`;
      s.choiceLabel.setAttribute('x', String(chairX(nextChair)));
      s.choiceLabel.setAttribute('y', String(CHAIR_Y - 120));
    }
    s.choiceLabel.setAttribute('opacity', String(nextChair >= 0 ? Math.max(lineOn, 0) : 0));
    s.waitLabel.setAttribute('opacity', step === 3 || step === 0 ? '0' : '0.8');

    // product so far
    const factors = [];
    for (let j = 0; j < r; j++) factors.push(n - j);
    let shown = factors.length;
    if (filling) shown = seatTimes.filter((t0) => t0 < 0 || sec > t0 - 0.9).length;
    const value = factors.slice(0, shown).reduce((p, x) => p * x, 1);
    let prod = shown ? factors.slice(0, shown).join(' × ') : '';
    if (step === 2 && shown === 5 && sec > 9.2) prod += ` = ${value}`;
    if (step === 4 && shown === 3 && sec > 8.4) prod += ` = ${value}`;
    if (last) prod += ` = ${value}`;
    s.product.textContent = step === 0 || step === 3 ? '' : prod;

    // question card, all 120
    s.qCard.setAttribute('opacity', String(step === 0 ? sm(0.4, 1.2, sec) : 0));
    s.guess.setAttribute('opacity', String(sm(4.5, 5.5, sec)));
    s.all.setAttribute('opacity', String(step === 3 ? sm(0.4, 1.2, sec) : 0));
    if (step === 3) {
      const shownMini = Math.floor(sm(0.8, 6.5, sec) * 120);
      s.mini.forEach((m, k) => m.setAttribute('opacity', k < shownMini ? '1' : '0'));
      s.allTotal.setAttribute('opacity', String(sm(6.5, 7.5, sec)));
    }
    s.btn.visible = last;

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && (step === 2 || step === 3)) hud.math('f', 'n! = n\\,(n-1)\\,(n-2)\\cdots 2\\cdot 1');
    if (tech && (step === 4 || last)) {
      hud.math('p', '{}^{n}P_{r} = n(n-1)\\cdots(n-r+1) = \\dfrac{n!}{(n-r)!}');
      hud.value('v', `$^{${n}}P_{${r}}$ = ${n}! / ${n - r}!`, fact(n) / fact(n - r), '', 0);
    }
  },
};
