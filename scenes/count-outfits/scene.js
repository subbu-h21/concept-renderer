// The multiplication principle: 3 shirts × 4 trousers = 12 outfits (Class 11, permutations and combinations).
//
// A tree that grows one choice at a time (shirt, then trousers, then shoes), the same outfits as a grid (area = product),
// and adding versus multiplying. The last step rebuilds the tree from the sliders.

const DUR = [10.3, 5.3, 10.6, 9.1, 7.6, 12.7, 7.7];
const SHIRT = ['#4f9cec', '#5ee39b', '#ff7a6b', '#c9a7ff', '#ffd166'];
const TROUSER = ['#33456b', '#8a6a4a', '#9aa3ad', '#e0c07a', '#5a8f6a'];
const SHOE = ['#f1f3f5', '#6b4a35', '#d8443c'];
const KURTA = ['#f4a261', '#2a9d8f'];
const TREE = { x0: 420, x1: 1240, yRoot: 205, y: [330, 500, 650], yNum: 715 };

export default {
  title: 'How many outfits? The multiplication principle',
  kind: '2d',
  params: {
    shirts: { label: 'Shirts (last step)', min: 1, max: 5, step: 1, value: 3 },
    trousers: { label: 'Trousers (last step)', min: 1, max: 5, step: 1, value: 4 },
    shoes: { label: 'Pairs of shoes (last step)', min: 1, max: 3, step: 1, value: 2 },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The question', caption: 'Riya has 3 shirts and 4 pairs of trousers. How many different outfits can she make? Guess first.', duration: DUR[0] },
    { title: 'First choice: a shirt', caption: '3 choices: the tree splits into 3 branches.', duration: DUR[1] },
    { title: 'Then trousers, for every shirt', caption: 'Each shirt branch splits into 4. Count the ends: 12 outfits. Three groups of four: 3 × 4.', duration: DUR[2] },
    { title: 'The same outfits in a grid', caption: 'Shirts down the side, trousers across the top: 3 rows of 4, the area of the rectangle.', duration: DUR[3] },
    { title: 'Add shoes: multiply again', caption: '2 pairs of shoes: each of the 12 outfits splits in two. 24.', duration: DUR[4] },
    { title: 'Add or multiply?', caption: 'Either / or (one top from shirts or kurtas): add. One choice after another (top, then trousers, then shoes): multiply.', duration: DUR[5] },
    { title: 'Your turn', caption: 'Change the numbers with the sliders. Outfits = product of the choices at each stage.', duration: DUR[6] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = {};

    // ---------------------------------------------------------------- icons (drawn around their centre, ~60 px tall at scale 1)
    const shirtD = 'M-20,-18 L-8,-24 Q0,-18 8,-24 L20,-18 L30,-4 L20,2 L17,-6 L17,24 L-17,24 L-17,-6 L-20,2 L-30,-4 Z';
    const trouserD = 'M-15,-24 L15,-24 L18,26 L5,26 L0,-2 L-5,26 L-18,26 Z';
    const shoeD = 'M-22,6 L-22,-6 Q-20,-10 -14,-10 L-6,-10 Q-2,-2 8,0 L18,2 Q24,4 24,10 L-22,10 Z';
    const kurtaD = 'M-18,-26 L-8,-30 Q0,-24 8,-30 L18,-26 L28,-10 L19,-5 L17,-12 L21,30 L-21,30 L-17,-12 L-19,-5 L-28,-10 Z';
    const icon = (d, color, x, y, sc, parent) => ctx.path(d, { fill: color, stroke: 'rgba(0,0,0,0.35)', width: 1.5, transform: `translate(${x},${y}) scale(${sc})` }, parent);
    const outfit = (si, ti, x, y, sc, parent, shoe = -1) => {
      const g = ctx.g(parent);
      icon(trouserD, TROUSER[ti], x, y + 22 * sc, sc * 0.95, g);
      icon(shirtD, SHIRT[si], x, y - 16 * sc, sc, g);
      if (shoe >= 0) icon(shoeD, SHOE[shoe], x + 2 * sc, y + 58 * sc, sc * 0.55, g);
      return g;
    };

    // ---------------------------------------------------------------- title and question
    ctx.text(80, 70, 'How many outfits?', { size: 40, weight: 700 });
    s.sub = ctx.text(80, 112, 'The multiplication principle', { size: 24, fill: theme.inkDim });

    // ---------------------------------------------------------------- wardrobe (left)
    s.wardrobe = ctx.g();
    const shelf = (y, title) => {
      ctx.text(90, y, title, { size: 22, weight: 600, fill: theme.inkDim }, s.wardrobe);
    };
    shelf(185, 'Shirts');
    shelf(330, 'Trousers');
    s.shoeShelf = ctx.g(s.wardrobe);
    ctx.text(90, 475, 'Shoes', { size: 22, weight: 600, fill: theme.inkDim }, s.shoeShelf);
    s.wShirts = SHIRT.map((c, i) => icon(shirtD, c, 115 + i * 58, 245, 0.9, s.wardrobe));
    s.wTrousers = TROUSER.map((c, i) => icon(trouserD, c, 115 + i * 58, 390, 0.9, s.wardrobe));
    s.wShoes = SHOE.map((c, i) => icon(shoeD, c, 118 + i * 66, 525, 1.05, s.shoeShelf));

    // ---------------------------------------------------------------- the tree (rebuilt when the counts change)
    s.tree = ctx.g();
    s.buildTree = (a, b, c, withShoes) => {
      while (s.tree.firstChild) s.tree.removeChild(s.tree.firstChild);
      const levels = [a, a * b, a * b * c];
      const nLeaf = withShoes ? levels[2] : levels[1];
      const xs = (n) => Array.from({ length: n }, (_, i) => TREE.x0 + ((i + 0.5) * (TREE.x1 - TREE.x0)) / n);
      const root = [(TREE.x0 + TREE.x1) / 2, TREE.yRoot];
      const edges = [[], [], []];
      const nodes = [[], [], []];
      const edgeG = ctx.g(s.tree);
      const nodeG = ctx.g(s.tree);
      const X = [xs(levels[0]), xs(levels[1]), xs(levels[2])];
      const scale = (n) => Math.max(0.28, Math.min(0.95, 640 / (n * 70)));
      ctx.circle(root[0], root[1], 10, { fill: theme.ink }, nodeG);
      ctx.text(root[0] + 18, root[1], 'Start', { size: 20, fill: theme.inkDim }, nodeG);
      for (let i = 0; i < levels[0]; i++) {
        edges[0].push({ el: ctx.line(root[0], root[1], X[0][i], TREE.y[0] - 32, { stroke: theme.inkDim, width: 2.5 }, edgeG), from: root, to: [X[0][i], TREE.y[0] - 32] });
        nodes[0].push(icon(shirtD, SHIRT[i], X[0][i], TREE.y[0], scale(levels[0]) * 1.2, nodeG));
      }
      for (let j = 0; j < levels[1]; j++) {
        const p = Math.floor(j / b);
        edges[1].push({ el: ctx.line(X[0][p], TREE.y[0] + 28, X[1][j], TREE.y[1] - 28, { stroke: theme.inkDim, width: 2 }, edgeG), from: [X[0][p], TREE.y[0] + 28], to: [X[1][j], TREE.y[1] - 28] });
        nodes[1].push(icon(trouserD, TROUSER[j % b], X[1][j], TREE.y[1], scale(levels[1]) * 1.1, nodeG));
      }
      if (withShoes) {
        for (let k = 0; k < levels[2]; k++) {
          const p = Math.floor(k / c);
          edges[2].push({ el: ctx.line(X[1][p], TREE.y[1] + 30, X[2][k], TREE.y[2] - 14, { stroke: theme.inkDim, width: 1.6 }, edgeG), from: [X[1][p], TREE.y[1] + 30], to: [X[2][k], TREE.y[2] - 14] });
          nodes[2].push(icon(shoeD, SHOE[k % c], X[2][k], TREE.y[2], Math.max(0.3, Math.min(0.8, 820 / (levels[2] * 52))), nodeG));
        }
      }
      // numbers under the leaves (only when there is room)
      const nums = [];
      const leafX = withShoes ? X[2] : X[1];
      const leafY = withShoes ? TREE.yNum : TREE.y[1] + 62;
      if (nLeaf <= 40) for (let k = 0; k < nLeaf; k++) nums.push(ctx.text(leafX[k], leafY, String(k + 1), { size: nLeaf > 24 ? 15 : 20, weight: 700, fill: theme.accent, anchor: 'middle' }, nodeG));
      s.treeParts = { edges, nodes, nums, nLeaf };
    };

    // ---------------------------------------------------------------- the grid (3 × 4)
    s.grid = ctx.g();
    const GX = 640, GY = 250, CELL = 118;
    for (let i = 0; i < 3; i++) icon(shirtD, SHIRT[i], GX - 70, GY + i * CELL + CELL / 2, 0.9, s.grid);
    for (let j = 0; j < 4; j++) icon(trouserD, TROUSER[j], GX + j * CELL + CELL / 2, GY - 52, 0.9, s.grid);
    s.cells = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 4; j++) {
        const cg = ctx.g(s.grid);
        ctx.rect(GX + j * CELL + 4, GY + i * CELL + 4, CELL - 8, CELL - 8, { fill: 'rgba(255,255,255,0.05)', stroke: 'rgba(255,255,255,0.18)', width: 1.5, r: 10 }, cg);
        outfit(i, j, GX + j * CELL + CELL / 2, GY + i * CELL + CELL / 2 - 4, 0.72, cg);
        s.cells.push(cg);
      }
    }
    s.gridLabelR = ctx.text(GX - 130, GY + 1.5 * CELL, '3 rows', { size: 24, weight: 700, fill: theme.accent, anchor: 'end' }, s.grid);
    s.gridLabelC = ctx.text(GX + 2 * CELL, GY - 110, '4 columns', { size: 24, weight: 700, fill: theme.accent, anchor: 'middle' }, s.grid);
    s.gridSum = ctx.text(GX + 2 * CELL, GY + 3 * CELL + 50, '3 × 4 = 12 outfits', { size: 34, weight: 800, fill: theme.ok, anchor: 'middle' }, s.grid);

    // ---------------------------------------------------------------- add or multiply (two panels)
    s.addMul = ctx.g();
    const pA = ctx.g(s.addMul), pB = ctx.g(s.addMul);
    ctx.rect(420, 180, 500, 560, { fill: 'rgba(255,255,255,0.04)', stroke: 'rgba(255,255,255,0.14)', r: 18 }, pA);
    ctx.text(670, 225, 'Either / or → ADD', { size: 30, weight: 800, fill: theme.flow, anchor: 'middle' }, pA);
    ctx.text(670, 270, 'One top: a shirt or a kurta', { size: 22, fill: theme.inkDim, anchor: 'middle' }, pA);
    for (let i = 0; i < 3; i++) icon(shirtD, SHIRT[i], 480 + i * 66, 400, 1.0, pA);
    ctx.text(690, 400, '+', { size: 48, weight: 800, fill: theme.ink, anchor: 'middle' }, pA);
    for (let i = 0; i < 2; i++) icon(kurtaD, KURTA[i], 760 + i * 70, 400, 1.0, pA);
    ctx.text(670, 520, '3 + 2 = 5 choices', { size: 36, weight: 800, fill: theme.flow, anchor: 'middle' }, pA);
    ctx.text(670, 580, 'You pick only ONE thing', { size: 22, fill: theme.inkDim, anchor: 'middle' }, pA);
    ctx.rect(980, 180, 520, 560, { fill: 'rgba(255,255,255,0.04)', stroke: 'rgba(255,255,255,0.14)', r: 18 }, pB);
    ctx.text(1240, 225, 'One after another → MULTIPLY', { size: 30, weight: 800, fill: theme.ok, anchor: 'middle' }, pB);
    ctx.text(1240, 270, 'A top, then trousers, then shoes', { size: 22, fill: theme.inkDim, anchor: 'middle' }, pB);
    icon(shirtD, SHIRT[0], 1080, 400, 1.0, pB);
    ctx.text(1140, 400, '×', { size: 44, weight: 800, fill: theme.ink, anchor: 'middle' }, pB);
    icon(trouserD, TROUSER[0], 1210, 400, 1.0, pB);
    ctx.text(1270, 400, '×', { size: 44, weight: 800, fill: theme.ink, anchor: 'middle' }, pB);
    icon(shoeD, SHOE[0], 1350, 405, 1.3, pB);
    ctx.text(1240, 520, '5 × 4 × 2 = 40 outfits', { size: 36, weight: 800, fill: theme.ok, anchor: 'middle' }, pB);
    ctx.text(1240, 580, 'Every choice is made, in turn', { size: 22, fill: theme.inkDim, anchor: 'middle' }, pB);
    s.panels = [pA, pB];

    // ---------------------------------------------------------------- the question card and the answer
    s.qCard = ctx.g();
    ctx.rect(470, 300, 760, 300, { fill: 'rgba(255,181,71,0.08)', stroke: theme.accent, width: 2, r: 22 }, s.qCard);
    ctx.text(850, 370, '3 shirts and 4 trousers.', { size: 38, weight: 700, anchor: 'middle' }, s.qCard);
    ctx.text(850, 430, 'How many different outfits?', { size: 38, weight: 700, anchor: 'middle' }, s.qCard);
    s.guess = ctx.text(850, 520, 'Guess first…  3 + 4 = 7 ?', { size: 30, weight: 600, fill: theme.accent, anchor: 'middle' }, s.qCard);
    s.answer = ctx.text(1240, 790, '', { size: 34, weight: 800, fill: theme.ok, anchor: 'end' });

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

    // ---- counts shown in this step
    const last = step === 6;
    const a = last ? f.params.shirts : 3;
    const b = last ? f.params.trousers : 4;
    const c = last ? f.params.shoes : 2;
    const withShoes = step === 4 || (last && c > 1);
    const key = `${a}|${b}|${c}|${withShoes}`;
    if (key !== s.key) {
      s.key = key;
      s.buildTree(a, b, c, withShoes);
    }

    // ---- what is visible
    const showTree = step === 1 || step === 2 || step === 4 || last;
    s.tree.setAttribute('opacity', showTree ? '1' : '0');
    s.grid.setAttribute('opacity', String(step === 3 ? sm(0, 0.8, sec) : 0));
    s.addMul.setAttribute('opacity', String(step === 5 ? sm(0, 0.8, sec) : 0));
    s.qCard.setAttribute('opacity', String(step === 0 ? sm(0, 0.6, sec) : 0));
    s.guess.setAttribute('opacity', String(sm(5.5, 6.5, sec)));
    s.wardrobe.setAttribute('opacity', step === 5 ? '0.25' : '1');
    s.shoeShelf.setAttribute('opacity', String(step >= 4 && step !== 5 && (!last || c > 0) ? 1 : 0.15));
    const unused = last ? '0.12' : '0';
    s.wShirts.forEach((e, i) => e.setAttribute('opacity', i < a ? '1' : unused));
    s.wTrousers.forEach((e, i) => e.setAttribute('opacity', i < b ? '1' : unused));
    s.wShoes.forEach((e, i) => e.setAttribute('opacity', i < (step >= 4 ? c : 0) ? '1' : unused));

    // ---- the tree grows: shirts (step 2), trousers (step 3), shoes (step 5); numbers count the leaves
    const k1 = step === 1 ? sm(0.5, 2.5, sec) : step >= 2 ? 1 : 0;
    const k2 = step === 2 ? sm(0.3, 3.0, sec) : step >= 4 ? 1 : 0;
    const k3 = step === 4 ? sm(1.0, 3.5, sec) : last ? 1 : 0;
    const grow = (list, nodes, k) => {
      list.forEach((e, i) => {
        // branches appear one after another within the level
        const ki = Math.min(Math.max(k * list.length - i * 0.6, 0) / 1.0, 1);
        const x2 = e.from[0] + (e.to[0] - e.from[0]) * ki;
        const y2 = e.from[1] + (e.to[1] - e.from[1]) * ki;
        e.el.setAttribute('x2', x2.toFixed(1));
        e.el.setAttribute('y2', y2.toFixed(1));
        e.el.setAttribute('opacity', ki > 0 ? '1' : '0');
        nodes[i]?.setAttribute('opacity', String(Math.min(Math.max(ki * 2 - 1, 0), 1)));
      });
    };
    const P = s.treeParts;
    grow(P.edges[0], P.nodes[0], k1);
    grow(P.edges[1], P.nodes[1], k2);
    grow(P.edges[2], P.nodes[2], k3);
    const countK = step === 2 ? sm(3.6, 6.4, sec) : step === 4 ? sm(3.6, 6.0, sec) : last ? 1 : 0;
    P.nums.forEach((n, i) => n.setAttribute('opacity', countK * P.nums.length > i ? '1' : '0'));

    // ---- the running answer at the bottom
    let ans = '';
    if (step === 1) ans = k1 > 0.9 ? '3 branches so far' : '';
    else if (step === 2) ans = countK > 0.98 ? '3 × 4 = 12 outfits' : '';
    else if (step === 4) ans = countK > 0.98 ? '3 × 4 × 2 = 24 outfits' : '';
    else if (last) ans = withShoes ? `${a} × ${b} × ${c} = ${a * b * c} outfits` : `${a} × ${b} = ${a * b} outfits`;
    s.answer.textContent = ans;
    s.answer.setAttribute('opacity', ans ? '1' : '0');

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 2 && step !== 5) {
      hud.math('mp', '\\text{ways} = m \\times n \\times p \\times \\cdots');
      hud.note('mp2', 'm ways to do the 1st thing, then n ways to do the 2nd, …');
    }
    if (tech && step === 5) hud.math('ad', '\\text{either/or: } m + n \\qquad \\text{and then: } m \\times n');
  },
};
