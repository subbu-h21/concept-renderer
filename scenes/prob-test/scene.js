// Conditional probability (Bayes) with natural frequencies: a 95% accurate test for a 1-in-100 disease (Class 12).
//
// 2000 people as dots: 20 ill; the test catches 19 of them (95%) and wrongly flags 5% of the 1980 healthy = 99. Of the
// 118 positives only 19 are ill: P(ill | positive) = 19/118 ≈ 16%. A second test: 18 of 23 ≈ 78%. The last step has
// sliders for how common the disease is and how accurate the test is.
// "95% accurate" is taken as both: 95% of ill people test positive (sensitivity) and 95% of healthy people test
// negative (specificity).

const DUR = [12.2, 6.1, 5.3, 8.0, 10.3, 14.2, 6.4];
const N = 2000, COLS = 50, SP = 15, GX = 125, GY = 200;
const HEALTHY = '#5d6878', ILL = '#ff5d5d';
const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const shuffled = (n, seed) => {
  const r = rng(seed), a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export default {
  title: 'You tested positive. How worried should you be?',
  kind: '2d',
  params: {
    prev: { label: 'How common: 1 in … (last step)', min: 10, max: 1000, step: 10, value: 100, unit: '' },
    acc: { label: 'Test accuracy (last step)', min: 80, max: 99.9, step: 0.1, value: 95, unit: '%' },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The question', caption: 'The test is 95% accurate. 1 person in 100 has the disease. You test positive: what is the chance you have it?', duration: DUR[0] },
    { title: '2000 people, 20 ill', caption: '1 in 100 of 2000 people: 20 are ill (red).', duration: DUR[1] },
    { title: 'The test catches 19 of the 20', caption: '95% of the ill test positive (ringed). One is missed.', duration: DUR[2] },
    { title: '99 false alarms', caption: '5% of the 1980 healthy people also test positive: 99 of them.', duration: DUR[3] },
    { title: 'Everyone who tested positive', caption: 'Only 19 of the 118 positives are ill: about 16%.', duration: DUR[4] },
    { title: 'Why, and what doctors do', caption: 'The healthy crowd is so big that its 5% of errors swamps the real cases. A second test: 18 of the 23 left are ill, about 78%.', duration: DUR[5] },
    { title: 'Your turn', caption: 'Change how common the disease is and how accurate the test is.', duration: DUR[6] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = {};
    ctx.text(80, 70, 'You tested positive. How worried should you be?', { size: 40, weight: 700 });
    ctx.text(80, 112, 'Conditional probability, counted with real people', { size: 24, fill: theme.inkDim });

    // people: grid position and box position; the order decides who is ill / a false alarm
    s.illOrder = shuffled(N, 5);
    s.fpOrder = shuffled(N, 9);
    s.missOrder = shuffled(N, 13);
    s.dotsG = ctx.g();
    s.dots = Array.from({ length: N }, (_, i) => {
      const x = GX + (i % COLS) * SP, y = GY + Math.floor(i / COLS) * SP;
      return { x, y, el: ctx.circle(x, y, 5.4, { fill: HEALTHY }, s.dotsG), ring: null };
    });
    s.ringG = ctx.g();
    s.rings = Array.from({ length: 900 }, () => ctx.circle(0, 0, 8.5, { fill: 'none', stroke: theme.accent, width: 2.5, opacity: 0 }, s.ringG));

    // frequency tree (right)
    s.tree = ctx.g();
    const node = (x, y, w, label, color) => {
      const g = ctx.g(s.tree);
      ctx.rect(x - w / 2, y - 34, w, 68, { fill: 'rgba(255,255,255,0.05)', stroke: color, width: 2, r: 12 }, g);
      const t = ctx.text(x, y + 1, label, { size: 24, weight: 700, fill: color, anchor: 'middle' }, g);
      return { g, t };
    };
    const edge = (x1, y1, x2, y2, label) => {
      const g = ctx.g(s.tree);
      ctx.line(x1, y1, x2, y2, { stroke: theme.inkDim, width: 2 }, g);
      ctx.text((x1 + x2) / 2 + (x2 > x1 ? 14 : -14), (y1 + y2) / 2, label, { size: 18, fill: theme.inkDim, anchor: x2 > x1 ? 'start' : 'end' }, g);
      return g;
    };
    s.tn = {
      all: node(1245, 220, 230, '2000 people', theme.ink),
      ill: node(1080, 380, 180, '20 ill', ILL),
      well: node(1410, 380, 220, '1980 healthy', '#9aa6b5'),
      tp: node(1010, 560, 150, '19 test +', theme.accent),
      fn: node(1160, 560, 140, '1 test −', theme.inkDim),
      fp: node(1330, 560, 150, '99 test +', theme.accent),
      tn: node(1490, 560, 160, '1881 test −', theme.inkDim),
    };
    s.te = {
      a: edge(1220, 254, 1100, 346, '1%'),
      b: edge(1270, 254, 1390, 346, '99%'),
      c: edge(1060, 414, 1020, 526, '95%'),
      d: edge(1100, 414, 1150, 526, '5%'),
      e: edge(1390, 414, 1340, 526, '5%'),
      f: edge(1430, 414, 1480, 526, '95%'),
    };

    // positives box
    s.box = ctx.g();
    ctx.rect(990, 190, 520, 420, { fill: 'rgba(255,181,71,0.05)', stroke: theme.accent, width: 2, r: 18 }, s.box);
    s.boxTitle = ctx.text(1250, 225, 'Everyone who tested positive', { size: 24, weight: 700, fill: theme.accent, anchor: 'middle' }, s.box);
    s.result = ctx.text(1250, 680, '', { size: 38, weight: 800, fill: theme.ok, anchor: 'middle' });
    s.result2 = ctx.text(1250, 730, '', { size: 24, weight: 600, fill: theme.inkDim, anchor: 'middle' });

    // question card
    s.q = ctx.g();
    ctx.rect(300, 330, 1000, 260, { fill: 'rgba(20,24,30,0.94)', stroke: theme.accent, width: 2, r: 22 }, s.q);
    ctx.text(800, 385, 'Test: 95% accurate.  Disease: 1 person in 100.', { size: 32, weight: 700, anchor: 'middle' }, s.q);
    ctx.text(800, 440, 'You test positive. Chance you are ill?', { size: 32, weight: 700, anchor: 'middle' }, s.q);
    s.guess = ctx.text(800, 520, 'Guess first…  95%?', { size: 30, weight: 600, fill: theme.accent, anchor: 'middle' }, s.q);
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
    const last = step === 6;
    const oneIn = last ? f.params.prev : 100;
    const acc = (last ? f.params.acc : 95) / 100;
    const ill = Math.round(N / oneIn);
    const tp = Math.round(ill * acc);
    const fp = Math.round((N - ill) * (1 - acc));
    const tp2 = Math.round(tp * acc), fp2 = Math.round(fp * (1 - acc));

    // ---- who is what (ill: first `ill` of illOrder; the missed one(s): among the ill by missOrder; false alarms among healthy by fpOrder)
    const isIll = new Uint8Array(N);
    for (let k = 0; k < ill; k++) isIll[s.illOrder[k]] = 1;
    const illList = s.missOrder.filter((i) => isIll[i]);
    const tpSet = new Set(illList.slice(0, tp));
    const fpList = s.fpOrder.filter((i) => !isIll[i]).slice(0, fp);
    const fpSet = new Set(fpList);
    // second test keeps tp2 of the true positives and fp2 of the false alarms
    const tp2Set = new Set(illList.slice(0, tp2));
    const fp2Set = new Set(fpList.slice(0, fp2));

    // ---- reveal timings
    const showIll = step === 0 ? 0 : step === 1 ? sm(1.0, 3.0, sec) : 1;
    const showTP = step < 2 ? 0 : step === 2 ? sm(0.5, 2.5, sec) : 1;
    const showFP = step < 3 ? 0 : step === 3 ? sm(1.0, 4.5, sec) : 1;
    const gather = step < 4 ? 0 : step === 4 ? sm(0.5, 4.0, sec) : 1;
    const retest = step === 5 ? sm(7.5, 10.5, sec) : 0;
    const dimRest = step >= 4 ? 0.25 : 1;

    // ---- positives' places in the box (ill first)
    const positives = [...illList.slice(0, tp), ...fpList];
    const bsp = Math.min(30, Math.floor(Math.sqrt((480 * 320) / Math.max(positives.length, 1))));
    const perRow = Math.floor(480 / bsp);
    const slot = new Map();
    positives.forEach((i, k) => slot.set(i, [1250 - ((perRow - 1) * bsp) / 2 + (k % perRow) * bsp, 270 + Math.floor(k / perRow) * bsp]));
    const grow = Math.max(1, Math.min(4, bsp / 2 - 6));

    // the 2000 dots only need redrawing when something about them has changed
    const key = [step, showIll, showTP, showFP, gather, retest, ill, tp, fp, step === 0 ? sm(0.5, 2.0, sec) : 1].map((v) => (+v).toFixed(3)).join('|');
    const redraw = key !== s.dotKey;
    s.dotKey = key;

    let r = 0;
    if (redraw) s.dots.forEach((d, i) => {
      const positive = tpSet.has(i) || fpSet.has(i);
      const col = isIll[i] && showIll > 0.5 ? ILL : HEALTHY;
      d.el.setAttribute('fill', col);
      let x = d.x, y = d.y, op = 1, rad = 5.4;
      if (positive && slot.has(i)) {
        const [bx, by] = slot.get(i);
        x += (bx - x) * gather;
        y += (by - y) * gather;
        rad = 5.4 + grow * gather;
        const keeps = tp2Set.has(i) || fp2Set.has(i);
        if (!keeps) op = 1 - 0.85 * retest;
      } else op = step >= 4 ? 1 - (1 - dimRest) * sm(0, 1, step === 4 ? sec : 9) : 1;
      if (step === 0) op = 0.25 + 0.75 * sm(0.5, 2.0, sec);
      d.el.setAttribute('cx', x.toFixed(1));
      d.el.setAttribute('cy', y.toFixed(1));
      d.el.setAttribute('r', rad.toFixed(1));
      d.el.setAttribute('opacity', String(op));
      // ring marks a positive test
      const ringOn = ((tpSet.has(i) ? showTP : 0) + (fpSet.has(i) ? showFP : 0)) * (1 - gather); // inside the box every dot is positive: colour alone tells ill from healthy
      if (ringOn > 0 && r < s.rings.length) {
        const ring = s.rings[r++];
        ring.setAttribute('cx', x.toFixed(1));
        ring.setAttribute('cy', y.toFixed(1));
        ring.setAttribute('r', (rad + 3).toFixed(1));
        ring.setAttribute('opacity', String(Math.min(ringOn, 1) * op));
      }
    });
    if (redraw) for (; r < s.rings.length; r++) s.rings[r].setAttribute('opacity', '0');

    // ---- frequency tree (steps 2–4) and box (5+)
    const tOp = step >= 1 && step <= 3 ? 1 : step === 4 ? 1 - sm(0, 0.6, sec) : 0;
    s.tree.setAttribute('opacity', String(tOp));
    const show = (n, v) => n.g.setAttribute('opacity', String(v));
    show(s.tn.all, step >= 1 ? 1 : 0);
    show(s.tn.ill, showIll);
    show(s.tn.well, showIll);
    s.te.a.setAttribute('opacity', String(showIll));
    s.te.b.setAttribute('opacity', String(showIll));
    show(s.tn.tp, showTP);
    show(s.tn.fn, showTP);
    s.te.c.setAttribute('opacity', String(showTP));
    s.te.d.setAttribute('opacity', String(showTP));
    show(s.tn.fp, showFP);
    show(s.tn.tn, showFP);
    s.te.e.setAttribute('opacity', String(showFP));
    s.te.f.setAttribute('opacity', String(showFP));
    s.box.setAttribute('opacity', String(step >= 4 ? gather : 0));
    s.q.setAttribute('opacity', String(step === 0 ? sm(1.5, 2.3, sec) : 0));
    s.guess.setAttribute('opacity', String(sm(8.5, 9.5, sec)));

    // ---- the answer
    const p1 = tp / Math.max(tp + fp, 1), p2 = tp2 / Math.max(tp2 + fp2, 1);
    s.result.textContent = '';
    s.result2.textContent = '';
    if (step === 4 && sec > 4.5) s.result.textContent = `${tp} of ${tp + fp} are ill ≈ ${Math.round(p1 * 100)}%`;
    if (step === 5) {
      s.result.textContent = retest > 0.5 ? `Positive twice: ${tp2} of ${tp2 + fp2} ≈ ${Math.round(p2 * 100)}%` : `${tp} of ${tp + fp} are ill ≈ ${Math.round(p1 * 100)}%`;
      s.result2.textContent = retest > 0.5 ? 'Second test: the false alarms mostly drop out' : 'The healthy crowd is huge: its 5% swamps the real cases';
    }
    if (last) {
      s.result.textContent = `${tp} of ${tp + fp} positives are ill ≈ ${(p1 * 100).toFixed(p1 < 0.1 ? 1 : 0)}%`;
      s.result2.textContent = `${ill} ill, ${N - ill} healthy · ${fp} false alarms`;
    }
    s.boxTitle.textContent = retest > 0.5 ? 'Positive on both tests' : 'Everyone who tested positive';

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 4) {
      hud.math('b', 'P(D\\mid +) = \\dfrac{P(+\\mid D)\\,P(D)}{P(+\\mid D)P(D) + P(+\\mid \\bar D)P(\\bar D)}');
      const pd = 1 / oneIn;
      const exact = (acc * pd) / (acc * pd + (1 - acc) * (1 - pd));
      hud.value('ex', 'Exact $P(D\\mid +)$', exact * 100, '%', 1);
    }
  },
};
