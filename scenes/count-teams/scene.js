// Combinations: why ⁵C₃ = ⁵P₃ / 3! (Class 11).
//
// The 60 ordered lists of 3 players out of 5 are drawn as tiles. One team (A, B, C) is shown hiding in 6 of them, then
// every tile slides into its team's bundle: 10 bundles of 6. Then 5C3 = 5C2 (who sits out), handshakes as pairs
// (6C2 = 15), and a last step that lists the teams for any n and r.

const DUR = [7.9, 8.4, 9.9, 13.2, 8.8, 11.1, 8.9];
const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const FULL = ['Asha', 'Bilal', 'Chen', 'Divya', 'Esha'];
const COLS = ['#4f9cec', '#ff7a6b', '#5ee39b', '#ffd166', '#c9a7ff', '#f4a261', '#2ec4b6'];
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
const choose = (n, r) => fact(n) / (fact(r) * fact(n - r));

export default {
  title: 'Picking a team: combinations',
  kind: '2d',
  params: {
    n: { label: 'Players n (last step)', min: 3, max: 7, step: 1, value: 5 },
    r: { label: 'Team size r (last step)', min: 1, max: 7, step: 1, value: 3 },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The question', caption: 'Five players, a team of three. How many different teams?', duration: DUR[0] },
    { title: 'If order mattered: 60 lists', caption: 'Captain, vice-captain, keeper: 5 × 4 × 3 = 60 ordered lists.', duration: DUR[1] },
    { title: 'One team hides in 6 lists', caption: 'A-B-C and C-A-B are the same team. The team {A, B, C} appears in 6 lists.', duration: DUR[2] },
    { title: 'Bundle them: 60 ÷ 6 = 10', caption: 'Every team appears 3! = 6 times (the orders of its 3 players), so the 60 lists fall into 10 bundles.', duration: DUR[3] },
    { title: 'Ten teams, and who sits out', caption: 'Choosing 3 to play is choosing 2 to sit out: ⁵C₃ = ⁵C₂ = 10.', duration: DUR[4] },
    { title: 'Handshakes', caption: 'Six people, each shakes every other hand once. A handshake is a pair: ⁶C₂ = 15.', duration: DUR[5] },
    { title: 'Your turn', caption: 'Change the group and the team size: teams = ordered lists ÷ orders of each team.', duration: DUR[6] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = {};
    ctx.text(80, 70, 'Picking a team', { size: 40, weight: 700 });
    ctx.text(80, 112, 'Combinations: when order doesn’t matter', { size: 24, fill: theme.inkDim });

    const tile = (members, parent, big = false) => {
      const g = ctx.g(parent);
      const r = big ? 17 : 13, gap = big ? 38 : 29;
      const w = gap * members.length + 14;
      const bg = ctx.rect(-w / 2, -r - 7, w, 2 * r + 14, { fill: 'rgba(255,255,255,0.06)', stroke: 'rgba(255,255,255,0.16)', width: 1.4, r: 12 }, g);
      members.forEach((m, j) => {
        const x = -w / 2 + 7 + gap / 2 + j * gap;
        ctx.circle(x, 0, r, { fill: COLS[m] }, g);
        ctx.text(x, 1, NAMES[m], { size: big ? 20 : 16, weight: 800, fill: '#10141a', anchor: 'middle' }, g);
      });
      return { g, bg };
    };

    // ---------------------------------------------------------------- players (question)
    s.players = ctx.g();
    FULL.forEach((nm, i) => {
      const x = 400 + i * 200;
      ctx.circle(x, 300, 46, { fill: COLS[i], stroke: 'rgba(0,0,0,0.3)', width: 2 }, s.players);
      ctx.text(x, 302, NAMES[i], { size: 36, weight: 800, fill: '#10141a', anchor: 'middle' }, s.players);
      ctx.text(x, 375, nm, { size: 24, fill: theme.inkDim, anchor: 'middle' }, s.players);
    });
    ctx.rect(420, 470, 760, 150, { fill: 'rgba(255,181,71,0.08)', stroke: theme.accent, width: 2, r: 22 }, s.players);
    ctx.text(800, 520, 'A team of 3: how many different teams?', { size: 34, weight: 700, anchor: 'middle' }, s.players);
    s.guess = ctx.text(800, 578, 'Guess first…  5 × 4 × 3 = 60?', { size: 28, weight: 600, fill: theme.accent, anchor: 'middle' }, s.players);

    // ---------------------------------------------------------------- the 60 ordered lists
    const teams = [];
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 5; c++) teams.push([a, b, c]);
    const lists = [];
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (let c = 0; c < 5; c++) if (a !== b && b !== c && a !== c) lists.push([a, b, c]);
    const teamOf = (l) => teams.findIndex((t) => t.every((m) => l.includes(m)));
    const seen = new Array(10).fill(0);
    s.layer = ctx.g();
    s.lists = lists.map((l, k) => {
      const t = tile(l, s.layer);
      const team = teamOf(l);
      const within = seen[team]++;
      // grid position: 10 across, 6 down
      const gx = 240 + (k % 10) * 124, gy = 215 + Math.floor(k / 10) * 82;
      // bundle position: 5 bundles across, 2 rows; inside a bundle, 2 across and 3 down
      const bx = 190 + (team % 5) * 270, by = 220 + Math.floor(team / 5) * 270;
      const ix = bx + (within % 2) * 112 - 56 + 70, iy = by + Math.floor(within / 2) * 56;
      return { ...t, l, team, gx, gy, ix, iy, abc: team === 0 };
    });
    s.bundleBoxes = ctx.g();
    s.layer.parentNode.insertBefore(s.bundleBoxes, s.layer);
    s.teamTiles = teams.map((t, i) => {
      const bx = 190 + (i % 5) * 270 + 70, by = 220 + Math.floor(i / 5) * 270;
      ctx.rect(bx - 125, by - 36, 250, 200, { fill: 'rgba(94,227,155,0.06)', stroke: 'rgba(94,227,155,0.35)', width: 1.6, r: 16 }, s.bundleBoxes);
      const tt = tile(t, s.layer, true);
      tt.g.setAttribute('transform', `translate(${bx},${by + 40})`);
      const out = [0, 1, 2, 3, 4].filter((m) => !t.includes(m));
      const so = ctx.text(bx, by + 110, `sits out: ${out.map((m) => NAMES[m]).join(' ')}`, { size: 20, fill: theme.inkDim, anchor: 'middle' }, s.layer);
      return { ...tt, so };
    });
    s.bundleText = ctx.text(800, 790, '60 lists ÷ 6 orders each = 10 teams', { size: 38, weight: 800, fill: theme.ok, anchor: 'middle' });
    s.abcNote = ctx.text(800, 760, 'A-B-C · A-C-B · B-A-C · B-C-A · C-A-B · C-B-A: one team, 6 lists', { size: 30, weight: 700, fill: theme.accent, anchor: 'middle' });
    s.listCount = ctx.text(800, 760, '5 × 4 × 3 = 60 ordered lists', { size: 36, weight: 800, fill: theme.flow, anchor: 'middle' });

    // ---------------------------------------------------------------- handshakes
    s.hands = ctx.g();
    const HC = [800, 455], HR = 240;
    const pos = Array.from({ length: 6 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
      return [HC[0] + HR * Math.cos(a), HC[1] + HR * Math.sin(a)];
    });
    s.shakeLines = [];
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) s.shakeLines.push(ctx.line(pos[i][0], pos[i][1], pos[j][0], pos[j][1], { stroke: theme.accent, width: 3, opacity: 0 }, s.hands));
    pos.forEach(([x, y], i) => {
      ctx.circle(x, y, 38, { fill: COLS[i], stroke: 'rgba(0,0,0,0.3)', width: 2 }, s.hands);
      ctx.text(x, y + 1, NAMES[i], { size: 30, weight: 800, fill: '#10141a', anchor: 'middle' }, s.hands);
    });
    s.shakeCount = ctx.text(1250, 455, '', { size: 56, weight: 800, fill: theme.accent, anchor: 'middle' }, s.hands);
    s.shakeSum = ctx.text(800, 790, '', { size: 34, weight: 800, fill: theme.ok, anchor: 'middle' }, s.hands);

    // ---------------------------------------------------------------- last step: teams for any n, r (rebuilt on change)
    s.free = ctx.g();
    s.buildFree = (n, r) => {
      while (s.free.firstChild) s.free.removeChild(s.free.firstChild);
      const combos = [];
      const rec = (start, pre) => {
        if (pre.length === r) return combos.push(pre);
        for (let m = start; m < n; m++) rec(m + 1, [...pre, m]);
      };
      rec(0, []);
      const per = r <= 3 ? 8 : r <= 5 ? 6 : 4;
      const cw = 1240 / per;
      combos.forEach((c, k) => {
        const t = tile(c, s.free);
        t.g.setAttribute('transform', `translate(${180 + cw / 2 + (k % per) * cw},${200 + Math.floor(k / per) * 58})`);
      });
      s.freeCount = combos.length;
    };
    s.freeText = ctx.text(800, 800, '', { size: 34, weight: 800, fill: theme.ok, anchor: 'middle' });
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

    s.players.setAttribute('opacity', String(step === 0 ? sm(0.2, 1.0, sec) : 0));
    s.guess.setAttribute('opacity', String(sm(4.5, 5.5, sec)));

    // ---- the 60 tiles: appear (step 2), highlight A-B-C (step 3), bundle (step 4), give way to team tiles (step 5)
    const listsOn = step >= 1 && step <= 4;
    s.layer.setAttribute('opacity', listsOn ? '1' : '0');
    const appear = step === 1 ? sm(0.3, 4.5, sec) : 1;
    const bundle = step === 3 ? sm(4.0, 9.0, sec) : step >= 4 ? 1 : 0;
    s.lists.forEach((t, k) => {
      const stag = Math.min(Math.max(bundle * 1.6 - (k / 60) * 0.6, 0), 1);
      const e = stag * stag * (3 - 2 * stag);
      const x = t.gx + (t.ix - t.gx) * e, y = t.gy + (t.iy - t.gy) * e;
      t.g.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
      let op = k < appear * 60 ? 1 : 0;
      if (step === 2) op = t.abc ? 1 : 1 - 0.8 * sm(1.5, 2.5, sec);
      if (step === 4) op = 1 - sm(0, 1.2, sec);
      t.g.setAttribute('opacity', String(op));
      const glow = (step === 2 || (step === 3 && sec < 3)) && t.abc;
      t.bg.setAttribute('stroke', glow ? theme.accent : 'rgba(255,255,255,0.16)');
      t.bg.setAttribute('stroke-width', glow ? '3' : '1.4');
    });
    s.bundleBoxes.setAttribute('opacity', String(step === 3 ? sm(4.0, 6.0, sec) : step === 4 ? 1 : 0));
    s.teamTiles.forEach((t) => {
      const o = step === 4 ? sm(0.6, 1.6, sec) : 0;
      t.g.setAttribute('opacity', String(o));
      t.so.setAttribute('opacity', String(step === 4 ? sm(3.0, 4.0, sec) : 0));
    });
    s.listCount.setAttribute('opacity', String(step === 1 ? sm(4.0, 5.0, sec) : 0));
    s.abcNote.setAttribute('opacity', String(step === 2 ? sm(2.5, 3.5, sec) : 0));
    s.bundleText.textContent = step === 4 ? '⁵C₃ = ⁵C₂ = 10 teams' : '60 lists ÷ 6 orders each = 10 teams';
    s.bundleText.setAttribute('opacity', String(step === 3 ? sm(9.0, 10.0, sec) : step === 4 ? 1 : 0));

    // ---- handshakes
    s.hands.setAttribute('opacity', String(step === 5 ? sm(0, 0.8, sec) : 0));
    const shown = step === 5 ? Math.floor(sm(3.5, 8.5, sec) * 15 + 1e-6) : 0;
    s.shakeLines.forEach((ln, i) => ln.setAttribute('opacity', i < shown ? '0.85' : '0'));
    s.shakeCount.textContent = shown ? String(shown) : '';
    s.shakeSum.textContent = shown === 15 ? '6 × 5 ÷ 2 = ⁶C₂ = 15 handshakes' : '';

    // ---- last step
    const last = step === 6;
    const n = f.params.n, r = Math.min(f.params.r, n);
    const key = `${n}|${r}`;
    if (last && key !== s.key) {
      s.key = key;
      s.buildFree(n, r);
    }
    s.free.setAttribute('opacity', last ? '1' : '0');
    let perm = 1;
    for (let j = 0; j < r; j++) perm *= n - j;
    s.freeText.textContent = last ? `${perm} ordered lists ÷ ${r}! = ${perm} ÷ ${fact(r)} = ${choose(n, r)} teams` : '';

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 3 && step !== 5) {
      hud.math('c', '{}^{n}C_{r} = \\dfrac{{}^{n}P_{r}}{r!} = \\dfrac{n!}{r!\\,(n-r)!}');
      if (step === 4) hud.math('s', '{}^{n}C_{r} = {}^{n}C_{n-r}');
      if (last) hud.value('v', `$^{${n}}C_{${r}}$`, choose(n, r), '', 0);
    }
    if (tech && step === 5) hud.math('h', '{}^{6}C_{2} = \\dfrac{6 \\times 5}{2!} = 15');
  },
};
