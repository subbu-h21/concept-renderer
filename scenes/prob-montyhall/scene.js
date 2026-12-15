// The Monty Hall problem: stay or switch? (Class 12 probability / puzzles).
//
// Scripted: you pick door 1, the host (who knows where the car is and always opens a goat door you didn't pick)
// opens door 3, the 1/3 vs 2/3 argument, the 100-door version, and 1000 simulated games for each strategy.
// The last step is the game itself: click a door, the host opens one, then Stay or Switch; the score is kept.

const DUR = [13.8, 7.9, 15.5, 9.6, 7.9, 6.2];
const DX = [500, 800, 1100], DY = 250, DW = 200, DH = 300;
const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export default {
  title: 'Stay or switch? The Monty Hall problem',
  kind: '2d',
  params: {
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The game', caption: 'A car behind one door, goats behind two. You pick a door; the host, who knows, opens another to show a goat. Should you switch?', duration: DUR[0] },
    { title: 'You pick 1, he opens 3', caption: 'Two doors left. Is it now 50/50?', duration: DUR[1] },
    { title: 'Where the ⅔ goes', caption: 'Your first pick is right 1 time in 3. The other two doors hold the car 2 times in 3, and the host shows you which of them to take.', duration: DUR[2] },
    { title: '100 doors', caption: 'You pick one. The host opens 98 goat doors. Stay with your first guess?', duration: DUR[3] },
    { title: '1000 games each', caption: 'Staying wins about ⅓ of the time; switching about ⅔.', duration: DUR[4] },
    { title: 'Your turn', caption: 'Click a door. The host opens one. Then Stay or Switch.', duration: DUR[5] },
  ],

  setup(ctx) {
    const { theme } = ctx;
    const s = { tally: { stay: [0, 0], switch: [0, 0] } };
    ctx.text(80, 70, 'Stay or switch?', { size: 40, weight: 700 });
    ctx.text(80, 112, 'The Monty Hall problem', { size: 24, fill: theme.inkDim });

    // ---------------------------------------------------------------- prizes
    const goat = (parent, sc = 1) => {
      const g = ctx.g(parent);
      g.setAttribute('transform', `scale(${sc})`);
      for (const x of [-30, -14, 16, 30]) ctx.line(x, 14, x, 52, { stroke: '#8c8272', width: 7, round: true }, g);
      ctx.el('ellipse', { cx: 0, cy: 6, rx: 48, ry: 26, fill: '#e2dccf' }, g);
      ctx.el('ellipse', { cx: 50, cy: -22, rx: 17, ry: 22, fill: '#e2dccf', transform: 'rotate(25 50 -22)' }, g);
      ctx.path('M44,-40 Q36,-66 22,-62 M54,-42 Q56,-70 44,-70', { stroke: '#8c8272', width: 5, fill: 'none', round: true }, g);
      ctx.circle(56, -26, 3.5, { fill: '#1d2026' }, g);
      ctx.path('M60,-4 L58,10 L54,-2', { fill: '#cfc6b4' }, g);
      ctx.path('M-48,0 Q-62,-6 -58,-16', { stroke: '#e2dccf', width: 8, fill: 'none', round: true }, g);
      return g;
    };
    const car = (parent, sc = 1) => {
      const g = ctx.g(parent);
      g.setAttribute('transform', `scale(${sc})`);
      ctx.path('M-80,20 L-80,-4 Q-78,-14 -62,-16 L-36,-18 L-18,-42 Q-12,-48 0,-48 L34,-48 Q46,-48 54,-38 L66,-18 L80,-14 Q88,-10 88,4 L88,20 Z', { fill: '#e2453c', stroke: '#9b2a24', width: 2.5 }, g);
      ctx.path('M-12,-40 L-26,-20 L10,-20 L10,-42 Z M18,-42 L18,-20 L58,-20 L48,-38 Q44,-42 36,-42 Z', { fill: '#bfe3ff' }, g);
      for (const x of [-48, 56]) {
        ctx.circle(x, 22, 17, { fill: '#1d2026' }, g);
        ctx.circle(x, 22, 7, { fill: '#9aa3ad' }, g);
      }
      return g;
    };

    // ---------------------------------------------------------------- doors
    s.doors = DX.map((x, i) => {
      const g = ctx.g();
      g.setAttribute('transform', `translate(${x},${DY})`);
      ctx.rect(-DW / 2 - 10, -10, DW + 20, DH + 10, { fill: '#3a2c22', r: 6 }, g);
      ctx.rect(-DW / 2, 0, DW, DH, { fill: '#14181e' }, g);
      const behind = ctx.g(g);
      behind.setAttribute('transform', `translate(0,${DH * 0.62})`);
      const prizeGoat = goat(behind, 0.95), prizeCar = car(behind, 0.95);
      const hinge = ctx.g(g);
      const panel = ctx.g(hinge);
      ctx.rect(-DW / 2, 0, DW, DH, { fill: '#a0522d', stroke: '#6e3b22', width: 3 }, panel);
      ctx.rect(-DW / 2 + 22, 24, DW - 44, 110, { fill: 'none', stroke: '#7a4126', width: 3, r: 4 }, panel);
      ctx.rect(-DW / 2 + 22, 160, DW - 44, 110, { fill: 'none', stroke: '#7a4126', width: 3, r: 4 }, panel);
      ctx.circle(DW / 2 - 24, DH / 2 + 10, 8, { fill: '#e8c15a' }, panel);
      ctx.text(0, 80, String(i + 1), { size: 64, weight: 800, fill: '#f6e7c8', anchor: 'middle' }, panel);
      const pick = ctx.text(0, DH + 44, 'your pick', { size: 26, weight: 800, fill: theme.accent, anchor: 'middle' }, g);
      const prob = ctx.text(0, -44, '', { size: 40, weight: 800, fill: theme.ok, anchor: 'middle' }, g);
      const ring = ctx.rect(-DW / 2 - 18, -18, DW + 36, DH + 26, { fill: 'none', stroke: theme.accent, width: 5, r: 10, opacity: 0 }, g);
      g.style.cursor = 'pointer';
      const d = { g, hinge, panel, prizeGoat, prizeCar, pick, prob, ring, i };
      g.addEventListener('click', () => s.clickDoor?.(i));
      return d;
    });
    s.setDoor = (d, open, prize) => {
      // the panel swings on its left hinge: squash it to the left edge
      const k = 1 - 0.88 * open;
      d.hinge.setAttribute('transform', `translate(${-DW / 2},0) scale(${k},1) translate(${DW / 2},0)`);
      d.prizeGoat.setAttribute('opacity', prize === 'goat' ? '1' : '0');
      d.prizeCar.setAttribute('opacity', prize === 'car' ? '1' : '0');
    };
    s.bracket = ctx.path('', { stroke: theme.ok, width: 4, fill: 'none', round: true });
    s.bracketTxt = ctx.text(0, 0, '', { size: 36, weight: 800, fill: theme.ok, anchor: 'middle' });
    s.msg = ctx.text(800, 700, '', { size: 34, weight: 800, fill: theme.ink, anchor: 'middle' });
    s.msg2 = ctx.text(800, 770, '', { size: 24, weight: 600, fill: theme.inkDim, anchor: 'middle' });
    s.doorG = s.doors.map((d) => d.g);

    // ---------------------------------------------------------------- 100 doors
    s.hundred = ctx.g();
    s.minis = Array.from({ length: 100 }, (_, k) => {
      const x = 260 + (k % 25) * 44, y = 200 + Math.floor(k / 25) * 125;
      const g = ctx.g(s.hundred);
      const body = ctx.rect(x, y, 34, 70, { fill: '#a0522d', stroke: '#6e3b22', width: 2, r: 3 }, g);
      ctx.text(x + 17, y + 22, String(k + 1), { size: 15, weight: 700, fill: '#f6e7c8', anchor: 'middle' }, g);
      return { g, body, x, y };
    });
    s.hPick = ctx.text(0, 0, 'your pick', { size: 22, weight: 800, fill: theme.accent, anchor: 'middle' }, s.hundred);
    s.hLeft = ctx.text(0, 0, 'the one he left', { size: 22, weight: 800, fill: theme.ok, anchor: 'middle' }, s.hundred);

    // ---------------------------------------------------------------- 1000 games each
    s.sim = ctx.g();
    const bar = (y, label, color) => {
      ctx.text(300, y, label, { size: 30, weight: 800, fill: color, anchor: 'end' }, s.sim);
      ctx.rect(330, y - 28, 900, 56, { fill: 'rgba(255,255,255,0.05)', r: 10 }, s.sim);
      const b = ctx.rect(330, y - 28, 0, 56, { fill: color, r: 10 }, s.sim);
      const t = ctx.text(1250, y, '', { size: 28, weight: 800, fill: theme.ink }, s.sim);
      return { b, t };
    };
    s.stayBar = bar(330, 'Always stay', '#ff7a6b');
    s.switchBar = bar(470, 'Always switch', theme.ok);
    ctx.line(330 + 900 / 3, 280, 330 + 900 / 3, 520, { stroke: theme.inkDim, width: 2, dash: '6 6' }, s.sim);
    ctx.line(330 + 600, 280, 330 + 600, 520, { stroke: theme.inkDim, width: 2, dash: '6 6' }, s.sim);
    ctx.text(330 + 300, 555, '⅓', { size: 30, weight: 800, fill: theme.inkDim, anchor: 'middle' }, s.sim);
    ctx.text(330 + 600, 555, '⅔', { size: 30, weight: 800, fill: theme.inkDim, anchor: 'middle' }, s.sim);
    s.simGames = ctx.text(800, 640, '', { size: 30, weight: 700, fill: theme.inkDim, anchor: 'middle' }, s.sim);
    const r = rng(77);
    s.games = Array.from({ length: 1000 }, () => {
      const carAt = Math.floor(r() * 3), pick = Math.floor(r() * 3);
      return { stayWins: carAt === pick };
    });

    // ---------------------------------------------------------------- the game (last step)
    s.game = null;
    s.newGame = () => {
      s.game = { car: Math.floor(Math.random() * 3), pick: -1, opened: -1, final: -1, phase: 'pick', at: performance.now() / 1000 };
    };
    s.clickDoor = (i) => {
      if (s.curStep !== 5 || !s.game) return;
      const g = s.game;
      if (g.phase === 'pick') {
        g.pick = i;
        const goats = [0, 1, 2].filter((d) => d !== i && d !== g.car);
        g.opened = goats[Math.floor(Math.random() * goats.length)];
        g.phase = 'decide';
        g.at = performance.now() / 1000;
      }
    };
    const decide = (sw) => {
      const g = s.game;
      if (!g || g.phase !== 'decide') return;
      g.final = sw ? [0, 1, 2].find((d) => d !== g.pick && d !== g.opened) : g.pick;
      g.switched = sw;
      g.phase = 'done';
      g.at = performance.now() / 1000;
      const t = s.tally[sw ? 'switch' : 'stay'];
      t[1]++;
      if (g.final === g.car) t[0]++;
    };
    s.bStay = ctx.button(560, 745, 'Stay', () => decide(false), { w: 160, color: '#ff7a6b' });
    s.bSwitch = ctx.button(760, 745, 'Switch', () => decide(true), { w: 170, color: theme.ok });
    s.bAgain = ctx.button(960, 745, 'Play again', () => s.newGame(), { w: 200 });
    s.scoreG = ctx.g();
    ctx.text(80, 300, 'Stayed', { size: 26, weight: 800, fill: '#ff7a6b' }, s.scoreG);
    s.score = ctx.text(80, 338, '', { size: 24, weight: 700, fill: theme.ink }, s.scoreG);
    ctx.text(80, 420, 'Switched', { size: 26, weight: 800, fill: theme.ok }, s.scoreG);
    s.score2 = ctx.text(80, 458, '', { size: 24, weight: 700, fill: theme.ink }, s.scoreG);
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
    if (step === 5 && s.curStep !== 5) s.newGame();
    s.curStep = step;
    const threeDoors = step <= 2 || step === 5;
    s.doorG.forEach((g) => g.setAttribute('opacity', threeDoors ? '1' : '0'));
    s.hundred.setAttribute('opacity', step === 3 ? '1' : '0');
    s.sim.setAttribute('opacity', step === 4 ? '1' : '0');
    // hidden layers must not catch clicks meant for the doors
    s.hundred.style.display = step === 3 ? '' : 'none';
    s.sim.style.display = step === 4 ? '' : 'none';
    s.doorG.forEach((g) => (g.style.display = threeDoors ? '' : 'none'));
    s.bStay.visible = s.bSwitch.visible = s.bAgain.visible = step === 5;
    s.msg.textContent = '';
    s.msg.setAttribute('y', '700');
    s.msg2.textContent = '';
    s.bracket.setAttribute('d', '');
    s.bracketTxt.textContent = '';

    // ---- scripted rounds (car behind door 2; you pick 1; the host opens 3)
    if (step <= 2) {
      const open3 = step === 1 ? sm(2.0, 3.2, sec) : step === 2 ? sm(8.0, 9.4, sec) : 0;
      const pickOn = step === 0 ? sm(8.5, 9.5, sec) : step === 1 ? 1 : 1;
      s.doors.forEach((d, i) => {
        s.setDoor(d, i === 2 ? open3 : 0, i === 2 ? 'goat' : 'none');
        d.pick.setAttribute('opacity', String(i === 0 ? pickOn : 0));
        d.ring.setAttribute('opacity', String(i === 0 ? pickOn : 0));
        d.prob.textContent = '';
      });
      if (step === 0) {
        s.msg.textContent = sec > 10 ? 'Stay with your door, or switch?' : '';
      }
      if (step === 1) {
        s.msg.textContent = sec > 3.5 ? 'Switch to door 2? Or is it 50/50 now?' : '';
      }
      if (step === 2) {
        // door 1 gets 1/3; a bracket over doors 2 and 3 holds 2/3, then shrinks onto door 2 once door 3 is opened
        s.doors[0].prob.textContent = sec > 1.0 ? '⅓' : '';
        s.doors[0].prob.setAttribute('fill', '#ff7a6b');
        const shrink = sm(10.0, 12.0, sec);
        const xa = DX[1] - DW / 2 - 6, xb = DX[2] + DW / 2 + 6 - (DX[2] - DX[1]) * shrink;
        if (sec > 3.5) {
          s.bracket.setAttribute('d', `M${xa},${DY - 20} L${xa},${DY - 40} L${xb},${DY - 40} L${xb},${DY - 20}`);
          s.bracketTxt.setAttribute('x', String((xa + xb) / 2));
          s.bracketTxt.setAttribute('y', String(DY - 68));
          s.bracketTxt.textContent = shrink > 0.5 ? '⅔' : '⅔ together';
        }
        s.msg.textContent = sec > 12.5 ? 'Switching wins 2 times in 3' : '';
      }
    }

    // ---- 100 doors
    if (step === 3) {
      const opened = sm(2.5, 6.5, sec);
      const left = 72; // the door the host leaves (door 73)
      s.minis.forEach((m, k) => {
        const goesOpen = k !== 0 && k !== left;
        const order = (k * 37) % 100 / 100;
        const o = goesOpen && opened > order ? 1 : 0;
        m.body.setAttribute('fill', o ? '#3a3f47' : '#a0522d');
        m.g.setAttribute('opacity', o ? '0.35' : '1');
      });
      s.hPick.setAttribute('x', String(s.minis[0].x + 17));
      s.hPick.setAttribute('y', String(s.minis[0].y + 92));
      s.hLeft.setAttribute('x', String(s.minis[left].x + 17));
      s.hLeft.setAttribute('y', String(s.minis[left].y + 92));
      s.hLeft.setAttribute('opacity', String(sm(6.5, 7.0, sec)));
      s.msg.textContent = sec > 7 ? 'Your pick: 1 in 100.  The other door: 99 in 100.' : '';
      s.msg.setAttribute('y', '740');
    }

    // ---- 1000 games
    if (step === 4) {
      if (s.simWas !== step) s.simT0 = f.time - sec;
      const elapsed = Math.max(sec, f.time - s.simT0);
      const n = Math.min(1000, Math.floor(25 * elapsed * elapsed));
      let stay = 0;
      for (let i = 0; i < n; i++) if (s.games[i].stayWins) stay++;
      const sw = n - stay; // with these rules, switching wins exactly when staying loses
      const set = (b, w) => {
        b.b.setAttribute('width', String(n ? (900 * w) / n : 0));
        b.t.textContent = n ? `${w} of ${n} = ${(w / n).toFixed(3)}` : '';
      };
      set(s.stayBar, stay);
      set(s.switchBar, sw);
      s.simGames.textContent = `${n} games for each player`;
    }
    s.simWas = step;

    // ---- the game
    if (step === 5 && s.game) {
      const g = s.game;
      const now = performance.now() / 1000;
      s.doors.forEach((d, i) => {
        let open = 0, prize = 'none';
        if (g.phase !== 'pick' && i === g.opened) {
          open = sm(0.2, 0.9, now - g.at + (g.phase === 'done' ? 9 : 0));
          prize = 'goat';
        }
        if (g.phase === 'done') {
          open = i === g.opened ? 1 : sm(0, 0.7, now - g.at);
          prize = i === g.car ? 'car' : 'goat';
        }
        s.setDoor(d, open, prize);
        const mine = i === (g.phase === 'done' ? g.final : g.pick);
        d.pick.setAttribute('opacity', mine ? '1' : '0');
        d.pick.textContent = g.phase === 'done' ? 'final choice' : 'your pick';
        d.ring.setAttribute('opacity', mine ? '1' : '0');
        d.prob.textContent = '';
      });
      s.bStay.enabled = s.bSwitch.enabled = g.phase === 'decide';
      if (g.phase === 'pick') s.msg.textContent = 'Click a door';
      if (g.phase === 'decide') s.msg.textContent = `The host opened door ${g.opened + 1}. Stay or switch?`;
      if (g.phase === 'done') s.msg.textContent = g.final === g.car ? `You won the car by ${g.switched ? 'switching' : 'staying'}!` : `A goat. ${g.switched ? 'Switching' : 'Staying'} lost this time.`;
      const t = s.tally;
      const pct = (w) => (w[1] ? ` (${Math.round((100 * w[0]) / w[1])}%)` : '');
      s.score.textContent = `won ${t.stay[0]} of ${t.stay[1]}${pct(t.stay)}`;
      s.score2.textContent = `won ${t.switch[0]} of ${t.switch[1]}${pct(t.switch)}`;
    }
    s.scoreG.setAttribute('opacity', step === 5 ? '1' : '0');

    // ---- HUD
    const hud = ctx.hud;
    if (s.hudStep !== step || s.hudTech !== tech) {
      hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 2) {
      hud.math('st', 'P(\\text{win} \\mid \\text{stay}) = \\tfrac13,\\quad P(\\text{win} \\mid \\text{switch}) = \\tfrac23');
      hud.note('n', 'The host’s choice depends on where the car is: that is the information.');
    }
  },
};
