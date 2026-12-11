// Projectile motion — Class 11 (CBSE/ISC, JEE foundation)
// Simulation: launch speed u, angle θ and gravity g drive one set of equations;
// the parabola, the ball, the velocity-component arrows, the 45° ghost and the
// HUD values are all computed from solve() below. No air resistance.
//
//   x = u cosθ · t          v_x = u cosθ  (constant, a_x = 0)
//   y = u sinθ · t − ½gt²   v_y = u sinθ − g t
//   T = 2u sinθ / g,  H = u² sin²θ / 2g,  R = u² sin2θ / g

const DEG = Math.PI / 180;

/** Everything about one launch, in SI units. */
function solve(u, thetaDeg, g) {
  const th = thetaDeg * DEG;
  const ux = u * Math.cos(th);
  const uy = u * Math.sin(th);
  const T = (2 * uy) / g;
  const H = (uy * uy) / (2 * g);
  const R = ux * T;
  return {
    ux, uy, T, H, R,
    pos: (t) => [ux * t, uy * t - 0.5 * g * t * t],
    vy: (t) => uy - g * t,
  };
}

/** Smallest 'nice' axis length (1, 2, 2.5, 5 × 10ⁿ) that holds v. */
function niceCeil(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v * 1.0001) return m * p;
  return 10 * p;
}

const fmtNum = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));
const fmtTick = (v) => (Number.isInteger(Math.round(v * 100) / 100) ? String(Math.round(v)) : v.toFixed(1));

// drawing frame: ground line at Y0, launch point at X0, horizontal room W px
const X0 = 200;
const Y0 = 720;
const W = 1060;
// velocity arrows: px per (m/s), capped so the fastest launches stay on screen
const velScale = (u) => Math.min(6.5, 110 / u);
const N = 8; // strobe intervals (equal time steps)

export default {
  title: 'Projectile motion',
  kind: '2d',
  params: {
    u: { label: 'Launch speed u', min: 5, max: 40, step: 0.5, value: 20, unit: 'm/s' },
    theta: { label: 'Launch angle θ', min: 5, max: 85, step: 1, value: 60, unit: '°' },
    g: { label: 'Gravity g (Moon 1.6 · Earth 9.8)', min: 1.6, max: 9.8, step: 0.1, value: 9.8, unit: 'm/s²' },
  },
  steps: [
    { title: 'Launch: u splits into two components', caption: 'The ball leaves with speed u at angle θ. Split it: u cos θ along the ground and u sin θ straight up. From now on, treat the two directions separately.', duration: 1.5 },
    { title: 'Horizontal velocity never changes', caption: 'Gravity acts only downwards, so nothing changes v_x = u cos θ. The snapshots are taken at equal time gaps — the horizontal gaps are equal too.', duration: 3 },
    { title: 'Vertical velocity falls to zero at the top', caption: 'v_y = u sin θ − g t drops by g every second. At the highest point v_y = 0, but the ball is still moving sideways with u cos θ.', duration: 2.5 },
    { title: 'Range, maximum height and time of flight', caption: 'On the way down v_y reverses and grows again; the ball lands with the same speed it was launched with. The dotted path is the 45° launch — the longest range for this u and g.', duration: 3 },
    { title: 'Complementary angles give the same range', caption: 'θ and 90° − θ land at the same point, because sin 2θ = sin(180° − 2θ). The steeper launch goes higher and stays in the air longer.', duration: 3.5 },
  ],

  setup(ctx) {
    const { theme } = ctx;
    ctx.text(80, 70, 'Projectile motion', { size: 40, weight: 700 });
    const sub = ctx.text(80, 112, '', { size: 24, fill: theme.inkDim });

    // ---- axes (labels are live: the scale adapts to the 45° range) ----
    ctx.rect(X0 - 40, Y0, W + 80, 8, { fill: '#1a2129' });
    ctx.line(X0 - 40, Y0, X0 + W + 30, Y0, { stroke: '#56606b', width: 3 });
    ctx.line(X0, Y0, X0, Y0 - 560, { stroke: '#56606b', width: 2 });
    const xTicks = [];
    for (let i = 1; i <= 5; i++) {
      const x = X0 + (W * i) / 5;
      ctx.line(x, Y0, x, Y0 + 10, { stroke: '#56606b', width: 2 });
      xTicks.push(ctx.text(x, Y0 + 26, '', { size: 20, anchor: 'middle', fill: theme.inkDim, mono: true }));
    }
    const yAxisG = ctx.g();
    const yTicks = [];
    for (let i = 1; i <= 2; i++) {
      const y = Y0 - (W * i) / 5;
      ctx.line(X0 - 10, y, X0, y, { stroke: '#56606b', width: 2 }, yAxisG);
      ctx.line(X0, y, X0 + W, y, { stroke: '#56606b', width: 1, opacity: 0.25, dash: '4 8' }, yAxisG);
      yTicks.push(ctx.text(X0 - 16, y, '', { size: 20, anchor: 'end', fill: theme.inkDim, mono: true }, yAxisG));
    }
    ctx.text(X0 + W + 40, Y0, 'x (m)', { size: 20, fill: theme.inkDim });
    ctx.text(X0, Y0 - 580, 'y (m)', { size: 20, fill: theme.inkDim, anchor: 'middle' });

    // ---- curves ----
    const ghost = ctx.path('', { stroke: theme.inkDim, width: 3, dash: '2 10', round: true });
    const comp = ctx.path('', { stroke: theme.ok, width: 4, round: true });
    const path = ctx.path('', { stroke: theme.accent, width: 4, round: true });

    // ---- stroboscopic snapshots (equal time gaps) ----
    const strobes = [];
    for (let i = 0; i <= N; i++) {
      const g = ctx.g();
      const drop = ctx.line(0, 0, 0, 0, { stroke: theme.flow, width: 1.5, dash: '4 6', opacity: 0.6 }, g);
      const foot = ctx.circle(0, 0, 4, { fill: theme.flow }, g);
      const vx = ctx.arrow(0, 0, 1, 0, { color: theme.flow, width: 3.5 }, g);
      const vy = ctx.arrow(0, 0, 0, 1, { color: theme.violet, width: 3.5 }, g);
      const dot = ctx.circle(0, 0, 7, { fill: '#9aa6b2', opacity: 0.8 }, g);
      strobes.push({ g, drop, foot, vx, vy, dot });
    }

    // ---- step 0: launch construction at the origin ----
    const launchG = ctx.g();
    const arc = ctx.path('', { stroke: theme.ink, width: 2 }, launchG);
    const thLbl = ctx.text(0, 0, 'θ', { size: 26, weight: 700 }, launchG);
    const dash1 = ctx.line(0, 0, 0, 0, { stroke: theme.inkDim, width: 1.5, dash: '6 6' }, launchG);
    const dash2 = ctx.line(0, 0, 0, 0, { stroke: theme.inkDim, width: 1.5, dash: '6 6' }, launchG);
    const uxA = ctx.arrow(0, 0, 1, 0, { color: theme.flow, width: 5 }, launchG);
    const uyA = ctx.arrow(0, 0, 0, 1, { color: theme.violet, width: 5 }, launchG);
    const uA = ctx.arrow(0, 0, 1, 1, { color: theme.accent, width: 6 }, launchG);
    const uxT = ctx.text(0, 0, 'u cos θ', { size: 24, weight: 600, fill: theme.flow, anchor: 'middle' }, launchG);
    const uyT = ctx.text(0, 0, 'u sin θ', { size: 24, weight: 600, fill: theme.violet, anchor: 'end' }, launchG);
    const uT = ctx.text(0, 0, 'u', { size: 26, weight: 700, fill: theme.accent }, launchG);

    // ---- step 3: dimensions ----
    const dimG = ctx.g();
    const hLine = ctx.line(0, 0, 0, 0, { stroke: theme.ok, width: 2, dash: '8 6' }, dimG);
    const hT = ctx.text(0, 0, '', { size: 24, weight: 600, fill: theme.ok }, dimG);
    const rA1 = ctx.arrow(0, 0, 1, 0, { color: theme.ok, width: 2.5 }, dimG);
    const rA2 = ctx.arrow(0, 0, 1, 0, { color: theme.ok, width: 2.5 }, dimG);
    const rBg = ctx.rect(0, 0, 190, 34, { fill: '#0b0e12', r: 6 }, dimG);
    const rT = ctx.text(0, 0, '', { size: 24, weight: 600, fill: theme.ok, anchor: 'middle' }, dimG);

    // ---- step 4: complementary labels + landing marker ----
    const compG = ctx.g();
    const hiT = ctx.text(0, 0, '', { size: 24, weight: 700, anchor: 'middle' }, compG);
    const loT = ctx.text(0, 0, '', { size: 24, weight: 700, anchor: 'middle' }, compG);
    const land = ctx.circle(0, 0, 16, { fill: 'none', stroke: theme.ok, width: 3 }, compG);
    const landT = ctx.text(0, 0, 'same R', { size: 24, weight: 600, fill: theme.ok }, compG);
    const ball2 = ctx.circle(0, 0, 12, { fill: theme.ok, stroke: '#0b0e12', width: 3 });

    // ---- the ball and its live arrows ----
    const gA = ctx.arrow(0, 0, 0, 1, { color: theme.force, width: 4, label: 'g' });
    const bvx = ctx.arrow(0, 0, 1, 0, { color: theme.flow, width: 5, label: 'vx' });
    const bvy = ctx.arrow(0, 0, 0, 1, { color: theme.violet, width: 5, label: 'vy' });
    const ball = ctx.circle(0, 0, 13, { fill: '#e8ecf1', stroke: theme.accent, width: 4 });

    // callouts
    const cLaunch = ctx.callout(X0, Y0, 'Launch point', { dx: -30, dy: 70, steps: [0] });
    const cPath = ctx.callout(0, 0, 'Path: a parabola', { dx: 60, dy: -50, steps: [0], color: theme.accent });
    const cGap = ctx.callout(0, 0, 'equal gaps Δx in equal Δt', { dx: 40, dy: 50, steps: [1], color: theme.flow });
    const cTop = ctx.callout(0, 0, 'top: vy = 0', { dx: 50, dy: -50, steps: [2], color: theme.violet });
    const cGhost = ctx.callout(0, 0, '45° (max range)', { dx: 40, dy: -60, steps: [3], color: theme.inkDim });

    return {
      sub, xTicks, yTicks, yAxisG, ghost, comp, path, strobes,
      launchG, arc, thLbl, dash1, dash2, uxA, uyA, uA, uxT, uyT, uT,
      dimG, hLine, hT, rA1, rA2, rBg, rT,
      compG, hiT, loT, land, landT, ball2,
      gA, bvx, bvy, ball, cLaunch, cPath, cGap, cTop, cGhost, lastStep: -1,
    };
  },

  update(ctx, s, f) {
    const { u, theta, g } = f.params;
    const A = solve(u, theta, g);
    const B = solve(u, 90 - theta, g);
    const G = solve(u, 45, g);
    const K = velScale(u); // ball arrows
    const KS = 0.65 * K; // strobe arrows
    const K0 = Math.min(11, 300 / u); // launch construction
    // scale: equal on both axes, chosen so the 45° (longest) range fits
    const D = niceCeil(G.R);
    const S = W / D;
    const sx = (x) => X0 + x * S;
    const sy = (y) => Y0 - y * S;
    s.xTicks.forEach((t, i) => (t.textContent = fmtTick(((i + 1) * D) / 5)));
    s.yTicks.forEach((t, i) => (t.textContent = fmtTick(((i + 1) * D) / 5)));
    s.yAxisG.setAttribute('opacity', String(1 - 0.85 * f.visible([0])));

    const place = s.sub;
    const where = g >= 9.7 ? ' (Earth)' : g <= 1.7 ? ' (Moon)' : '';
    place.textContent = `u = ${u} m/s  ·  θ = ${theta}°  ·  g = ${g.toFixed(1)} m/s²${where}  ·  no air resistance`;

    const curveD = (P) => {
      let d = '';
      for (let i = 0; i <= 80; i++) {
        const [x, y] = P.pos((P.T * i) / 80);
        d += `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(Math.max(y, 0)).toFixed(1)} `;
      }
      return d;
    };
    s.path.setAttribute('d', curveD(A));
    s.ghost.setAttribute('d', curveD(G));
    s.ghost.setAttribute('opacity', String(f.visible([3])));
    s.comp.setAttribute('d', curveD(B));
    const vComp = f.visible([4]);
    s.comp.setAttribute('opacity', String(vComp));

    // ---- flight time of the ball for this step (real time, so v_x looks uniform) ----
    const step = f.step;
    let tA = 0;
    let tB = 0;
    if (step === 1 || step === 3) tA = f.t * A.T;
    else if (step === 2) tA = f.t * (A.T / 2);
    else if (step === 4) {
      const tt = f.t * Math.max(A.T, B.T);
      tA = Math.min(tt, A.T);
      tB = Math.min(tt, B.T);
    }
    const [bx, by] = A.pos(tA);
    const px = sx(bx);
    const py = sy(Math.max(by, 0));
    s.ball.setAttribute('cx', px.toFixed(1));
    s.ball.setAttribute('cy', py.toFixed(1));
    const [cx2, cy2] = B.pos(tB);
    s.ball2.setAttribute('cx', sx(cx2).toFixed(1));
    s.ball2.setAttribute('cy', sy(Math.max(cy2, 0)).toFixed(1));
    s.ball2.setAttribute('opacity', String(vComp));

    // ---- live arrows on the ball ----
    const vy = A.vy(tA);
    const vArr = f.visible([1, 2, 3]);
    s.bvx.set(px, py, px + A.ux * K, py).opacity = vArr;
    s.bvy.set(px, py, px, py - vy * K).opacity = vArr * Math.min(Math.abs(vy * K) / 14, 1);
    s.gA.set(px - 58, py - 10, px - 58, py + 60).opacity = f.visible([1, 2]);

    // ---- strobes ----
    const vStrobeX = f.visible([1]);
    const vStrobeY = f.visible([2]);
    const vStrobe = Math.max(vStrobeX, vStrobeY);
    s.strobes.forEach((st, i) => {
      const ti = (A.T * i) / N;
      const shown = ti <= tA + 1e-6 && (step !== 2 || i <= N / 2) ? 1 : 0;
      st.g.setAttribute('opacity', String(vStrobe * shown));
      const [x, y] = A.pos(ti);
      const qx = sx(x);
      const qy = sy(Math.max(y, 0));
      st.dot.setAttribute('cx', qx.toFixed(1));
      st.dot.setAttribute('cy', qy.toFixed(1));
      st.drop.setAttribute('x1', qx.toFixed(1));
      st.drop.setAttribute('x2', qx.toFixed(1));
      st.drop.setAttribute('y1', qy.toFixed(1));
      st.drop.setAttribute('y2', String(Y0));
      st.drop.setAttribute('opacity', String(0.6 * vStrobeX));
      st.foot.setAttribute('cx', qx.toFixed(1));
      st.foot.setAttribute('cy', String(Y0));
      st.foot.setAttribute('opacity', String(vStrobeX));
      st.vx.set(qx, qy, qx + A.ux * KS, qy).opacity = vStrobeX;
      const vyi = A.vy(ti);
      st.vy.set(qx, qy, qx, qy - vyi * KS).opacity = vStrobeY * (Math.abs(vyi) * KS > 6 ? 1 : 0);
    });

    // ---- step 0: launch construction ----
    s.launchG.setAttribute('opacity', String(f.visible([0])));
    const th = theta * DEG;
    const ex = X0 + A.ux * K0;
    const ey = Y0 - A.uy * K0;
    s.uA.set(X0, Y0, ex, ey);
    s.uxA.set(X0, Y0, ex, Y0);
    s.uyA.set(X0, Y0, X0, ey);
    s.dash1.setAttribute('x1', String(ex));
    s.dash1.setAttribute('y1', String(Y0));
    s.dash1.setAttribute('x2', String(ex));
    s.dash1.setAttribute('y2', String(ey));
    s.dash2.setAttribute('x1', String(X0));
    s.dash2.setAttribute('y1', String(ey));
    s.dash2.setAttribute('x2', String(ex));
    s.dash2.setAttribute('y2', String(ey));
    const ar = 54;
    s.arc.setAttribute('d', `M${X0 + ar},${Y0} A${ar},${ar} 0 0 0 ${X0 + ar * Math.cos(th)},${Y0 - ar * Math.sin(th)}`);
    s.thLbl.setAttribute('x', String(X0 + (ar + 14) * Math.cos(th / 2)));
    s.thLbl.setAttribute('y', String(Y0 - (ar + 14) * Math.sin(th / 2)));
    s.uxT.setAttribute('x', String(Math.max((X0 + ex) / 2, X0 + 50)));
    s.uxT.setAttribute('y', String(Y0 + 30));
    s.uyT.setAttribute('x', String(X0 - 14));
    s.uyT.setAttribute('y', String((Y0 + ey) / 2));
    s.uT.setAttribute('x', String(ex + 12));
    s.uT.setAttribute('y', String(ey - 12));

    // callouts riding on geometry
    const pathPt = A.pos(A.T * 0.72);
    s.cPath.moveTo(sx(pathPt[0]), sy(pathPt[1]));
    const g1 = A.pos(A.T / N);
    s.cGap.moveTo(sx(g1[0]), Y0);
    s.cTop.moveTo(sx(A.R / 2), sy(A.H));
    const gp = G.pos(G.T * 0.75);
    s.cGhost.moveTo(sx(gp[0]), sy(gp[1]));

    // ---- step 3: R and H dimensions ----
    s.dimG.setAttribute('opacity', String(f.visible([3])));
    const peakX = sx(A.R / 2);
    const peakY = sy(A.H);
    s.hLine.setAttribute('x1', String(peakX));
    s.hLine.setAttribute('x2', String(peakX));
    s.hLine.setAttribute('y1', String(peakY));
    s.hLine.setAttribute('y2', String(Y0));
    s.hT.setAttribute('x', String(peakX + 14));
    s.hT.setAttribute('y', String(Math.min((peakY + Y0) / 2, Y0 - 24)));
    s.hT.textContent = `H = ${fmtNum(A.H)} m`;
    const rY = Y0 - 30;
    const rx1 = X0;
    const rx2 = sx(A.R);
    const rMid = (rx1 + rx2) / 2;
    s.rA1.set(rMid, rY, rx1, rY);
    s.rA2.set(rMid, rY, rx2, rY);
    s.rT.textContent = `R = ${fmtNum(A.R)} m`;
    const rLblX = Math.max(rMid, X0 + 95);
    s.rT.setAttribute('x', String(rLblX));
    s.rT.setAttribute('y', String(rY));
    s.rBg.setAttribute('x', String(rLblX - 95));
    s.rBg.setAttribute('y', String(rY - 17));

    // ---- step 4: complementary pair ----
    s.compG.setAttribute('opacity', String(vComp));
    const aHigh = theta >= 45;
    const hi = aHigh ? A : B;
    const lo = aHigh ? B : A;
    const hiDeg = aHigh ? theta : 90 - theta;
    const loDeg = aHigh ? 90 - theta : theta;
    s.hiT.textContent = `${hiDeg}°`;
    s.hiT.setAttribute('fill', aHigh ? ctx.theme.accent : ctx.theme.ok);
    s.hiT.setAttribute('x', String(sx(hi.R / 2)));
    s.hiT.setAttribute('y', String(sy(hi.H) - 30));
    s.loT.textContent = `${loDeg}°`;
    s.loT.setAttribute('fill', aHigh ? ctx.theme.ok : ctx.theme.accent);
    s.loT.setAttribute('x', String(sx(lo.R / 2)));
    s.loT.setAttribute('y', String(Math.min(sy(lo.H) + 34, Y0 - 18)));
    s.land.setAttribute('cx', String(sx(A.R)));
    s.land.setAttribute('cy', String(Y0));
    s.landT.setAttribute('x', String(sx(A.R) + 22));
    s.landT.setAttribute('y', String(Y0 - 30));

    // ---- HUD ----
    if (s.lastStep !== step) {
      ctx.hud.clear();
      s.lastStep = step;
    }
    if (step === 0) {
      ctx.hud.math('f1', 'u_x = u\\cos\\theta \\qquad u_y = u\\sin\\theta');
      ctx.hud.value('v1', '$u\\cos\\theta$', A.ux, 'm/s', 1);
      ctx.hud.value('v2', '$u\\sin\\theta$', A.uy, 'm/s', 1);
    } else if (step === 1) {
      ctx.hud.math('f1', 'a_x = 0 \\;\\Rightarrow\\; v_x = u\\cos\\theta');
      ctx.hud.value('v1', '$v_x\\text{ (always)}$', A.ux, 'm/s', 1);
      ctx.hud.value('v2', '$\\text{time } t$', tA, 's', 2);
      ctx.hud.value('v3', '$x = u\\cos\\theta\\, t$', bx, 'm', 1);
    } else if (step === 2) {
      ctx.hud.math('f1', 'v_y = u\\sin\\theta - g\\,t');
      ctx.hud.value('v1', '$\\text{time } t$', tA, 's', 2);
      ctx.hud.value('v2', '$v_y\\text{ now}$', vy, 'm/s', 1);
      ctx.hud.value('v3', '$\\text{top at } t = u\\sin\\theta / g$', A.T / 2, 's', 2);
    } else if (step === 3) {
      ctx.hud.math('f1', 'R = \\dfrac{u^2\\sin 2\\theta}{g} \\quad H = \\dfrac{u^2\\sin^2\\theta}{2g}');
      ctx.hud.math('f2', 'T = \\dfrac{2u\\sin\\theta}{g}');
      ctx.hud.value('v1', '$\\text{Range } R$', A.R, 'm', 1);
      ctx.hud.value('v2', '$\\text{Max height } H$', A.H, 'm', 1);
      ctx.hud.value('v3', '$\\text{Time of flight } T$', A.T, 's', 2);
    } else {
      ctx.hud.math('f1', 'R = \\dfrac{u^2\\sin 2\\theta}{g},\\;\\; \\sin 2\\theta = \\sin(180^\\circ - 2\\theta)');
      ctx.hud.value('v1', `$R\\text{ at }${theta}^\\circ$`, A.R, 'm', 1);
      ctx.hud.value('v2', `$R\\text{ at }${90 - theta}^\\circ$`, B.R, 'm', 1);
      ctx.hud.value('v3', `$T\\text{ at }${theta}^\\circ$`, A.T, 's', 2);
      ctx.hud.value('v4', `$T\\text{ at }${90 - theta}^\\circ$`, B.T, 's', 2);
      if (theta === 45) ctx.hud.note('n45', 'θ = 45°: both launches are the same — and give the maximum range.');
      else ctx.hud.remove('n45');
    }
  },
};
