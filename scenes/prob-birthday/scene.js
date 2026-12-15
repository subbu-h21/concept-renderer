// The birthday problem: 23 people give a 50% chance of a shared birthday (Class 12 probability).
//
// Count pairs, not people (23 people → 253 pairs); the chance that all birthdays differ, 365/365 × 364/365 × …,
// falls below ½ at 23; 100 simulated rooms of 23; the last step has a slider and a New room button.
// Birthdays are taken as equally likely over 365 days (no 29 February).

const DUR = [10.6, 8.2, 14.3, 9.4, 6.3];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const CAL = { x: 330, y: 190, c: 25 };
const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pDiff = (n) => {
  let p = 1;
  for (let i = 0; i < n; i++) p *= (365 - i) / 365;
  return p;
};
const room = (n, r) => Array.from({ length: n }, () => Math.floor(r() * 365));

export default {
  title: 'Shared birthdays: 23 is enough',
  kind: '2d',
  params: {
    people: { label: 'People in the room (last step)', min: 2, max: 80, step: 1, value: 23 },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The question', caption: 'How many people do you need for an even chance that two share a birthday?', duration: DUR[0] },
    { title: 'Count pairs, not people', caption: '23 people make 23 × 22 ÷ 2 = 253 pairs, and every pair could be a match.', duration: DUR[1] },
    { title: 'The chance they all differ', caption: 'Each new person must miss every birthday so far: 365/365 × 364/365 × 363/365 × …  By 23 people it is below ½.', duration: DUR[2] },
    { title: '100 rooms of 23', caption: 'Random birthdays, room after room: about half the rooms have a shared day.', duration: DUR[3] },
    { title: 'Your turn', caption: 'Change the number of people and press New room. With 50 people a match is almost certain.', duration: DUR[4] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = { user: null, tally: [0, 0] };
    ctx.text(80, 70, 'Shared birthdays', { size: 40, weight: 700 });
    ctx.text(80, 112, 'The birthday problem: why 23 is enough', { size: 24, fill: theme.inkDim });

    // ---------------------------------------------------------------- question
    s.q = ctx.g();
    ctx.rect(330, 330, 940, 220, { fill: 'rgba(255,181,71,0.08)', stroke: theme.accent, width: 2, r: 22 }, s.q);
    ctx.text(800, 390, 'How many people in a room for a 50% chance', { size: 34, weight: 700, anchor: 'middle' }, s.q);
    ctx.text(800, 440, 'that two of them share a birthday?', { size: 34, weight: 700, anchor: 'middle' }, s.q);
    s.guess = ctx.text(800, 505, 'Guess first…  183 (half of 365)?', { size: 28, weight: 600, fill: theme.accent, anchor: 'middle' }, s.q);

    // ---------------------------------------------------------------- pairs
    s.pairs = ctx.g();
    const C = [640, 470], R = 255;
    const pts = Array.from({ length: 23 }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 23;
      return [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)];
    });
    s.pairLines = [];
    for (let i = 0; i < 23; i++) for (let j = i + 1; j < 23; j++) s.pairLines.push(ctx.line(pts[i][0], pts[i][1], pts[j][0], pts[j][1], { stroke: theme.accent, width: 1.2, opacity: 0 }, s.pairs));
    pts.forEach(([x, y], i) => ctx.circle(x, y, 14, { fill: `hsl(${(i * 47) % 360}, 65%, 62%)`, stroke: '#10141a', width: 2 }, s.pairs));
    s.pairCount = ctx.text(1180, 400, '', { size: 64, weight: 800, fill: theme.accent, anchor: 'middle' }, s.pairs);
    ctx.text(1180, 460, 'pairs', { size: 30, weight: 700, fill: theme.inkDim, anchor: 'middle' }, s.pairs);
    s.pairNote = ctx.text(1180, 560, '23 people, 253 chances', { size: 28, weight: 700, fill: theme.ink, anchor: 'middle' }, s.pairs);

    // ---------------------------------------------------------------- the falling chance
    s.curveG = ctx.g();
    s.plot = ctx.plot({ x: 200, y: 200, w: 820, h: 480, xDomain: [0, 60], yDomain: [0, 1], xLabel: 'People in the room', yLabel: 'Probability' }, s.curveG);
    s.half = s.plot.series(theme.inkDim, 2);
    s.half.set([[0, 0.5], [60, 0.5]]);
    s.diff = s.plot.series(theme.flow, 4);
    s.match = s.plot.series(theme.ok, 4);
    s.mark = s.plot.marker(theme.accent);
    s.factors = ctx.text(1090, 280, '', { size: 24, weight: 600, fill: theme.ink, mono: true }, s.curveG);
    s.factors2 = ctx.text(1090, 320, '', { size: 24, weight: 600, fill: theme.ink, mono: true }, s.curveG);
    s.legendD = ctx.text(1090, 420, 'all different', { size: 26, weight: 700, fill: theme.flow }, s.curveG);
    s.legendM = ctx.text(1090, 465, 'at least one shared day', { size: 26, weight: 700, fill: theme.ok }, s.curveG);
    s.curveNote = ctx.text(1090, 560, '', { size: 30, weight: 800, fill: theme.accent }, s.curveG);

    // ---------------------------------------------------------------- calendar and room tally
    s.cal = ctx.g();
    s.cells = [];
    let doy = 0;
    MONTHS.forEach((m, mi) => {
      ctx.text(CAL.x - 14, CAL.y + mi * CAL.c + CAL.c / 2, m, { size: 17, weight: 700, fill: theme.inkDim, anchor: 'end' }, s.cal);
      for (let d = 0; d < DAYS[mi]; d++) {
        const cell = ctx.rect(CAL.x + d * CAL.c + 2, CAL.y + mi * CAL.c + 2, CAL.c - 4, CAL.c - 4, { fill: 'rgba(255,255,255,0.06)', r: 4 }, s.cal);
        s.cells[doy++] = cell;
      }
    });
    s.calNote = ctx.text(CAL.x + 15.5 * CAL.c, CAL.y + 12 * CAL.c + 40, '', { size: 28, weight: 800, fill: theme.ink, anchor: 'middle' }, s.cal);
    s.tallyG = ctx.g();
    s.tally100 = Array.from({ length: 100 }, (_, k) => ctx.rect(330 + (k % 50) * 15.5, 630 + Math.floor(k / 50) * 22, 12, 18, { fill: 'rgba(255,255,255,0.08)', r: 3 }, s.tallyG));
    s.tallyText = ctx.text(330, 600, '', { size: 26, weight: 700, fill: theme.ink }, s.tallyG);
    s.btn = ctx.button(1150, 330, 'New room', () => {
      s.user = room(s.n ?? 23, Math.random);
      s.tally[1]++;
      if (new Set(s.user).size < s.user.length) s.tally[0]++;
    }, { w: 200 });
    s.userText = ctx.text(1150, 450, '', { size: 26, weight: 700, fill: theme.ink }, s.cal);
    s.userText2 = ctx.text(1150, 495, '', { size: 26, weight: 700, fill: theme.ok }, s.cal);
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
      if (step === 4) {
        s.user = null;
        s.tally = [0, 0];
      }
    }
    const elapsed = Math.max(sec, f.time - s.t0);
    const n = step === 4 ? f.params.people : 23;
    if (s.n !== n && step === 4) {
      s.user = null;
      s.tally = [0, 0];
    }
    s.n = n;

    s.q.setAttribute('opacity', String(step === 0 ? sm(0.3, 1.0, sec) : 0));
    s.guess.setAttribute('opacity', String(sm(6.5, 7.5, sec)));

    // ---- pairs
    s.pairs.setAttribute('opacity', step === 1 ? '1' : '0');
    if (step === 1) {
      const shown = Math.floor(sm(0.5, 6.5, sec) * 253 + 1e-6);
      s.pairLines.forEach((l, i) => l.setAttribute('opacity', i < shown ? '0.32' : '0'));
      s.pairCount.textContent = String(shown);
      s.pairNote.setAttribute('opacity', String(sm(6.5, 7.2, sec)));
    }

    // ---- the curve, growing one person at a time
    s.curveG.setAttribute('opacity', step === 2 ? '1' : '0');
    if (step === 2) {
      const upTo = Math.max(1, Math.round(sm(1.0, 11.0, sec) * 60));
      const d = [], m = [];
      for (let k = 1; k <= upTo; k++) {
        d.push([k, pDiff(k)]);
        m.push([k, 1 - pDiff(k)]);
      }
      s.diff.set(d);
      s.match.set(m);
      const at = Math.min(upTo, 23);
      s.mark.set(at, pDiff(at), pDiff(at).toFixed(3));
      s.mark.opacity = upTo >= 2 ? 1 : 0;
      const k = Math.min(upTo, 23);
      s.factors.textContent = `P(all ${k} differ) =`;
      s.factors2.textContent = k <= 3 ? Array.from({ length: k }, (_, i) => `${365 - i}/365`).join(' × ') : `365/365 × 364/365 × … × ${366 - k}/365`;
      s.curveNote.textContent = upTo >= 23 ? `23 people: ${pDiff(23).toFixed(3)} < ½` : '';
    }

    // ---- calendar: 100 simulated rooms (step 4), or your rooms (step 5)
    const cal = step === 3 || step === 4;
    s.cal.setAttribute('opacity', cal ? '1' : '0');
    s.tallyG.setAttribute('opacity', step === 3 ? '1' : '0');
    s.btn.visible = step === 4;
    let days = null;
    if (step === 3) {
      const rooms = Math.min(100, Math.floor(1.3 * elapsed * elapsed + 1));
      let hits = 0;
      s.tally100.forEach((t, k) => {
        if (k >= rooms) return t.setAttribute('fill', 'rgba(255,255,255,0.08)');
        const bd = room(23, rng(1000 + k));
        const hit = new Set(bd).size < 23;
        if (hit) hits++;
        t.setAttribute('fill', hit ? theme.ok : '#5d6878');
      });
      // show the newest room; once all 100 are done, the newest one that had a match (so the class sees one)
      let show = rooms - 1;
      if (rooms === 100) for (let k = 99; k >= 90; k--) if (new Set(room(23, rng(1000 + k))).size < 23) { show = k; break; }
      days = room(23, rng(1000 + show));
      s.tallyText.textContent = `Rooms with a shared birthday: ${hits} of ${rooms}`;
    } else if (step === 4) days = s.user;
    if (cal) {
      const count = new Array(365).fill(0);
      (days ?? []).forEach((d) => count[d]++);
      s.cells.forEach((c, i) => c.setAttribute('fill', count[i] > 1 ? '#ff5d5d' : count[i] === 1 ? theme.flow : 'rgba(255,255,255,0.06)'));
      const shared = count.filter((c) => c > 1).length;
      s.calNote.textContent = days ? (shared ? `${days.length} people: ${shared} shared day${shared > 1 ? 's' : ''} (red)` : `${days.length} people: all different`) : '';
      s.userText.textContent = step === 4 ? `Chance of a match with ${n}: ${(100 * (1 - pDiff(n))).toFixed(1)}%` : '';
      s.userText2.textContent = step === 4 && s.tally[1] ? `Your rooms: ${s.tally[0]} of ${s.tally[1]} had a match` : '';
    }

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step === 1) hud.math('c', '{}^{23}C_2 = \\dfrac{23 \\times 22}{2} = 253');
    if (tech && step >= 2) {
      hud.math('p', "P(\\text{match}) = 1 - \\dfrac{365 \\times 364 \\times \\cdots \\times (365-n+1)}{365^n}");
      hud.value('v', `$P$(match), $n$ = ${n}`, 1 - pDiff(n), '', 3);
    }
  },
};
