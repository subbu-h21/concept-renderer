// Simply supported beam: shear force and bending moment diagrams.
// Span L = 6 m, point load P at x = a from the left support A, optional UDL w over the full span.
// Sign convention (standard): V positive when the left-hand part is pushed UP by the right;
// M positive = sagging. BMD plotted with sagging moment above the axis.

const L = 6; // m

/** Statics of the beam: reactions, V(x), M(x), and where |M| is largest. */
function solve(P, a, w) {
  const RB = (P * a + (w * L * L) / 2) / L;
  const RA = P + w * L - RB;
  const V = (x, side = 1) => {
    // side = -1 → just left of a, +1 → just right of a
    const past = x > a || (x === a && side > 0);
    return RA - (past ? P : 0) - w * x;
  };
  const M = (x) => RA * x - (x > a ? P * (x - a) : 0) - (w * x * x) / 2;
  // M is max where V changes sign: at the point load, or where RA − wx (or RA − P − wx) = 0
  const cands = [0, a, L];
  if (w > 1e-9) {
    const x1 = RA / w;
    if (x1 > 0 && x1 < a) cands.push(x1);
    const x2 = (RA - P) / w;
    if (x2 > a && x2 < L) cands.push(x2);
  }
  let xm = 0;
  let Mmax = -Infinity;
  for (const c of cands) {
    const m = M(c);
    if (m > Mmax + 1e-9) {
      Mmax = m;
      xm = c;
    }
  }
  return { RA, RB, V, M, Mmax, xm };
}

/** Deflected shape from EI·y'' = M (EI = 1, arbitrary units), y(0) = y(L) = 0. */
function deflection(sol, n) {
  const h = L / n;
  const th = [0];
  const y = [0];
  for (let i = 1; i <= n; i++) {
    const m0 = sol.M((i - 1) * h);
    const m1 = sol.M(i * h);
    th.push(th[i - 1] + ((m0 + m1) / 2) * h);
    y.push(y[i - 1] + ((th[i - 1] + th[i]) / 2) * h);
  }
  const yL = y[n];
  return y.map((v, i) => v - (yL * i) / n); // ≤ 0: sags downward
}

// ---- layout (SVG 1600×900) ----
const X0 = 200; // support A
const SC = 155; // px per metre
const X1 = X0 + L * SC; // support B (1130)
const BY = 262; // beam centreline
const SY = 520; // SFD axis
const SV = 1.6; // px per kN
const MY = 784; // BMD axis
const SM = 1.4; // px per kN·m (sagging plotted upward)
const RS = 1.8; // reaction arrow px per kN
const PS = 1.8; // load arrow px per kN
const N = 120;

const px = (x) => X0 + x * SC;

export default {
  title: 'Simply supported beam: SFD and BMD',
  kind: '2d',
  params: {
    P: { label: 'Point load P', min: 0, max: 50, step: 1, value: 40, unit: 'kN' },
    a: { label: 'Load position a', min: 0.5, max: 5.5, step: 0.1, value: 2, unit: 'm' },
    w: { label: 'UDL w (from step 5)', min: 0, max: 10, step: 0.5, value: 6, unit: 'kN/m' },
  },
  steps: [
    { title: 'The beam, the load and the supports', caption: 'A 6 m beam rests on a pin at A and a roller at B. A point load P acts at distance a from A. Drag P and a to move the load.', duration: 1.2 },
    { title: 'Support reactions from equilibrium', caption: 'Take moments about A: R_B·L = P·a, so R_B = Pa/L. Then ΣF_y = 0 gives R_A = P − R_B. The support nearer the load carries more.', duration: 1.8 },
    { title: 'Shear force diagram', caption: 'Walk from A to B adding up the forces on the left: V jumps up by R_A, stays flat, drops by P under the load, and R_B closes it back to zero.', duration: 2.4 },
    { title: 'Bending moment diagram', caption: 'M(x) is the area under the SFD, so the slope of the BMD equals the shear force: dM/dx = V. Constant V gives straight lines; the peak sits under the load.', duration: 2.4 },
    { title: 'Add a UDL: straight lines become curves', caption: 'With a UDL, V falls steadily (slope −w), so the SFD becomes sloping lines and the BMD becomes parabolic arcs. Reactions now share wL as well.', duration: 2.2 },
    { title: 'Where is the maximum moment? Where shear is zero', caption: 'Since dM/dx = V, M is largest where V crosses zero — either under the point load or at x = R_A/w inside a UDL segment. That is the section to design for.', duration: 1.8 },
  ],

  setup(ctx) {
    const { theme } = ctx;
    ctx.text(80, 62, 'Simply supported beam — SFD and BMD', { size: 38, weight: 700 });
    ctx.text(80, 104, 'Span L = 6 m · all three diagrams share one x-axis', { size: 22, fill: theme.inkDim });

    // subscript-capable text: label(el, [['R',''],['A','sub'],[' = 12 kN','']])
    const rich = (x, y, style, parent) => {
      const t = ctx.text(x, y, '', style, parent);
      return {
        el: t,
        set(parts) {
          const key = parts.map((p) => p.join('|')).join('§');
          if (key === t.dataset.k) return;
          t.dataset.k = key;
          while (t.firstChild) t.removeChild(t.firstChild);
          for (const [s, kind] of parts) {
            const sp = ctx.el('tspan', kind === 'sub' ? { 'baseline-shift': 'sub', 'font-size': '0.72em' } : {}, t);
            sp.textContent = s;
          }
        },
      };
    };

    // ---- vertical guides through all panels (drawn first, behind everything) ----
    const guideA = ctx.line(0, 150, 0, MY, { stroke: theme.accent, width: 1.5, dash: '5 7', opacity: 0.5 });
    const guideM = ctx.line(0, 150, 0, MY, { stroke: theme.ok, width: 2.5, dash: '10 8' });

    // ---- beam panel ----
    const ground = '#56606b';
    // pin at A
    ctx.poly([[X0, BY + 9], [X0 - 24, BY + 46], [X0 + 24, BY + 46]], { fill: '#2b3a4a', stroke: '#7fa7cf', width: 3 });
    ctx.line(X0 - 40, BY + 48, X0 + 40, BY + 48, { stroke: ground, width: 4 });
    for (let i = 0; i < 6; i++) ctx.line(X0 - 34 + i * 14, BY + 50, X0 - 44 + i * 14, BY + 60, { stroke: ground, width: 2 });
    // roller at B
    ctx.poly([[X1, BY + 9], [X1 - 22, BY + 36], [X1 + 22, BY + 36]], { fill: '#2b3a4a', stroke: '#7fa7cf', width: 3 });
    for (const dx of [-12, 12]) ctx.circle(X1 + dx, BY + 42, 6, { fill: '#2b3a4a', stroke: '#7fa7cf', width: 2 });
    ctx.line(X1 - 40, BY + 48, X1 + 40, BY + 48, { stroke: ground, width: 4 });
    for (let i = 0; i < 6; i++) ctx.line(X1 - 34 + i * 14, BY + 50, X1 - 44 + i * 14, BY + 60, { stroke: ground, width: 2 });
    ctx.text(X0 - 40, BY + 2, 'A', { size: 28, weight: 700, anchor: 'end' });
    ctx.text(X1 + 40, BY + 2, 'B', { size: 28, weight: 700 });

    // deflected shape (behind the beam)
    const defl = ctx.path('', { stroke: theme.accent, width: 3, dash: '10 7' });
    const deflLbl = ctx.text(0, 0, 'deflected shape (exaggerated)', { size: 20, fill: theme.accent, anchor: 'middle' });

    // the beam
    ctx.rect(X0 - 20, BY - 9, L * SC + 40, 18, { fill: ctx.metal('#9fb3c8', '#4b5b6b'), stroke: '#7fa7cf', width: 2, r: 3 });

    // UDL
    const udl = ctx.g();
    const udlTop = ctx.line(X0, 0, X1, 0, { stroke: theme.force, width: 3 }, udl);
    const udlArrows = [];
    for (let i = 0; i <= 12; i++) udlArrows.push(ctx.arrow(0, 0, 0, 1, { color: theme.force, width: 3 }, udl));
    const udlLbl = rich(0, 0, { size: 24, weight: 600, fill: theme.force }, udl);

    // point load
    const pArrow = ctx.arrow(0, 0, 0, 1, { color: theme.force, width: 6 });
    const pLbl = rich(0, 0, { size: 24, weight: 700, fill: theme.force });

    // dimension a (above beam, left of the load)
    const dimG = ctx.g();
    const dimLine = ctx.line(X0, BY - 44, X0, BY - 44, { stroke: theme.inkDim, width: 1.5 }, dimG);
    const dimTick = ctx.line(0, BY - 52, 0, BY - 36, { stroke: theme.inkDim, width: 1.5 }, dimG);
    ctx.line(X0, BY - 52, X0, BY - 36, { stroke: theme.inkDim, width: 1.5 }, dimG);
    const dimTxt = ctx.text(0, BY - 64, 'a', { size: 22, fill: theme.inkDim, anchor: 'middle', mono: true }, dimG);

    // reactions
    const rA = ctx.arrow(0, 0, 0, 1, { color: theme.violet, width: 6 });
    const rB = ctx.arrow(0, 0, 0, 1, { color: theme.violet, width: 6 });
    const rALbl = rich(X0 - 26, 0, { size: 24, weight: 700, fill: theme.violet, anchor: 'end' });
    const rBLbl = rich(X1 - 26, 0, { size: 24, weight: 700, fill: theme.violet, anchor: 'end' });

    // ---- SFD panel ----
    const sfd = ctx.g();
    ctx.text(80, SY - 18, 'SFD', { size: 28, weight: 700, fill: theme.flow }, sfd);
    ctx.text(80, SY + 14, 'V (kN)', { size: 20, fill: theme.inkDim }, sfd);
    const sfFill = ctx.path('', { fill: theme.flow, opacity: 0.18 }, sfd);
    ctx.line(X0, SY, X1, SY, { stroke: theme.inkDim, width: 2 }, sfd);
    const sfLine = ctx.path('', { stroke: theme.flow, width: 4, round: true }, sfd);
    const sfL = ctx.text(0, 0, '', { size: 22, weight: 600, fill: theme.flow, mono: true }, sfd);
    const sfR = ctx.text(0, 0, '', { size: 22, weight: 600, fill: theme.flow, mono: true, anchor: 'end' }, sfd);
    const sfPlus = ctx.text(0, 0, '+', { size: 30, weight: 700, fill: theme.flow, anchor: 'middle' }, sfd);
    const sfMinus = ctx.text(0, 0, '−', { size: 30, weight: 700, fill: theme.flow, anchor: 'middle' }, sfd);

    // ---- BMD panel ----
    const bmd = ctx.g();
    ctx.text(80, MY - 60, 'BMD', { size: 28, weight: 700, fill: theme.ok }, bmd);
    ctx.text(80, MY - 28, 'M (kN·m)', { size: 20, fill: theme.inkDim }, bmd);
    ctx.text(80, MY - 2, 'sagging +', { size: 20, fill: theme.inkDim }, bmd);
    const bmFill = ctx.path('', { fill: theme.ok, opacity: 0.18 }, bmd);
    ctx.line(X0, MY, X1, MY, { stroke: theme.inkDim, width: 2 }, bmd);
    for (let i = 0; i <= L; i++) {
      ctx.line(px(i), MY, px(i), MY + 8, { stroke: theme.inkDim, width: 2 }, bmd);
      ctx.text(px(i), MY + 22, `${i}`, { size: 20, fill: theme.inkDim, anchor: 'middle', mono: true }, bmd);
    }
    ctx.text(X1 + 30, MY + 22, 'x (m)', { size: 20, fill: theme.inkDim }, bmd);
    const bmLine = ctx.path('', { stroke: theme.ok, width: 4, round: true }, bmd);
    const bmPk = ctx.text(0, 0, '', { size: 22, weight: 600, fill: theme.ok, mono: true, anchor: 'middle' }, bmd);

    // slope probe (dM/dx = V)
    const probe = ctx.g();
    const prLine = ctx.line(0, SY, 0, MY, { stroke: theme.ink, width: 1.5, dash: '3 6', opacity: 0.7 }, probe);
    const prTan = ctx.line(0, 0, 0, 0, { stroke: theme.accent, width: 4, round: true }, probe);
    const prDotM = ctx.circle(0, 0, 7, { fill: theme.accent }, probe);
    const prDotV = ctx.circle(0, 0, 7, { fill: theme.accent }, probe);
    const prTxtV = ctx.text(0, 0, '', { size: 22, weight: 600, fill: theme.accent, mono: true }, probe);
    const prTxtM = ctx.text(0, 0, '', { size: 22, weight: 600, fill: theme.accent, mono: true }, probe);

    // Mmax / zero-shear markers
    const mx = ctx.g();
    const mxDotV = ctx.circle(0, SY, 9, { fill: theme.ok, stroke: '#0b0e12', width: 2 }, mx);
    const mxDotM = ctx.circle(0, 0, 9, { fill: theme.ok, stroke: '#0b0e12', width: 2 }, mx);
    const mxTxtV = ctx.text(0, 0, 'V = 0 here', { size: 22, weight: 700, fill: theme.ok }, mx);

    // deflection scale: worst case (P = 50 kN mid-span, w = 10 kN/m) sags 70 px
    const worst = deflection(solve(50, 3, 10), N);
    const dScale = 70 / Math.abs(Math.min(...worst));

    return { guideA, guideM, defl, deflLbl, udl, udlTop, udlArrows, udlLbl, pArrow, pLbl, dimG, dimLine, dimTick, dimTxt, rA, rB, rALbl, rBLbl, sfd, sfFill, sfLine, sfL, sfR, sfPlus, sfMinus, bmd, bmFill, bmLine, bmPk, probe, prLine, prTan, prDotM, prDotV, prTxtV, prTxtM, mx, mxDotV, mxDotM, mxTxtV, dScale };
  },

  update(ctx, s, f) {
    const { theme } = ctx;
    const P = f.params.P;
    const a = f.params.a;
    const wOn = f.track([0, 0, 0, 0, 1, 1]);
    const w = f.params.w * wOn;
    const sol = solve(P, a, w);
    const xa = px(a);
    const fmt = (v, d = 1) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(d);

    // ---- loads ----
    const pLen = P * PS;
    s.pArrow.set(xa, BY - 10 - Math.max(pLen, 1), xa, BY - 10);
    s.pArrow.opacity = P > 0.5 ? 1 : 0;
    s.pLbl.el.setAttribute('x', String(xa + 14));
    s.pLbl.el.setAttribute('y', String(BY - 10 - Math.max(pLen, 30) + 8));
    s.pLbl.set([[`P = ${P.toFixed(0)} kN`, '']]);
    s.pLbl.el.setAttribute('opacity', P > 0.5 ? '1' : '0');

    const uh = 14 + 3.4 * f.params.w; // arrow height from the slider value (fades in with the step)
    const top = BY - 10 - uh;
    s.udlTop.setAttribute('y1', String(top));
    s.udlTop.setAttribute('y2', String(top));
    s.udlArrows.forEach((ar, i) => {
      const x = X0 + (i / 12) * L * SC;
      ar.set(x, top, x, BY - 10);
    });
    const udlOp = f.params.w > 0.01 ? wOn : 0;
    s.udl.setAttribute('opacity', String(udlOp));
    // put the w label on the side away from P
    const wLeft = a >= 3;
    s.udlLbl.el.setAttribute('x', String(wLeft ? X0 : X1));
    s.udlLbl.el.setAttribute('text-anchor', wLeft ? 'start' : 'end');
    s.udlLbl.el.setAttribute('y', String(top - 18));
    s.udlLbl.set([[`w = ${f.params.w.toFixed(1)} kN/m`, '']]);

    // dimension a: shown until the deflected shape takes that space
    s.dimG.setAttribute('opacity', String(f.visible([0, 1, 2])));
    s.dimLine.setAttribute('x2', String(xa));
    s.dimTick.setAttribute('x1', String(xa));
    s.dimTick.setAttribute('x2', String(xa));
    s.dimTxt.setAttribute('x', String((X0 + xa) / 2));
    s.dimTxt.textContent = `a = ${a.toFixed(1)} m`;

    // ---- reactions ----
    const rOp = f.visible([1, 2, 3, 4, 5]);
    const yR0 = BY + 64;
    const la = Math.max(sol.RA * RS, 2);
    const lb = Math.max(sol.RB * RS, 2);
    s.rA.set(X0, yR0 + la, X0, yR0);
    s.rB.set(X1, yR0 + lb, X1, yR0);
    s.rA.opacity = sol.RA > 0.3 ? rOp : 0;
    s.rB.opacity = sol.RB > 0.3 ? rOp : 0;
    s.rALbl.el.setAttribute('y', String(yR0 + Math.max(la, 30) / 2 + 6));
    s.rBLbl.el.setAttribute('y', String(yR0 + Math.max(lb, 30) / 2 + 6));
    s.rALbl.set([['R', ''], ['A', 'sub'], [` = ${fmt(sol.RA)} kN`, '']]);
    s.rBLbl.set([['R', ''], ['B', 'sub'], [` = ${fmt(sol.RB)} kN`, '']]);
    s.rALbl.el.setAttribute('opacity', String(rOp));
    s.rBLbl.el.setAttribute('opacity', String(rOp));

    // ---- deflected shape ----
    const dOp = f.visible([3, 4, 5]);
    const y = deflection(sol, N);
    let d = '';
    let ymin = 0;
    let imin = N / 2;
    for (let i = 0; i <= N; i++) {
      const X = X0 + (i / N) * L * SC;
      const Y = BY - y[i] * s.dScale;
      d += `${i ? 'L' : 'M'}${X.toFixed(1)},${Y.toFixed(1)}`;
      if (y[i] < ymin) {
        ymin = y[i];
        imin = i;
      }
    }
    s.defl.setAttribute('d', d);
    s.defl.setAttribute('opacity', String(dOp));
    const lblX = Math.min(Math.max(X0 + (imin / N) * L * SC, X0 + 200), X1 - 200);
    s.deflLbl.setAttribute('x', String(lblX));
    s.deflLbl.setAttribute('y', String(BY - ymin * s.dScale + 26));
    s.deflLbl.setAttribute('opacity', String(dOp * (ymin * s.dScale < -12 ? 1 : 0)));

    // ---- SFD ----
    const sfOp = f.visible([2, 3, 4, 5]);
    s.sfd.setAttribute('opacity', String(sfOp));
    const sfRev = f.track([0, 0, 1, 1, 1, 1]) * L;
    // samples: uniform x, plus both sides of the jump at a, plus the reveal edge
    const pts = [[0, 0]];
    const xs = [];
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * L;
      if (x < sfRev && Math.abs(x - a) > 1e-9) xs.push(x);
    }
    xs.push(sfRev);
    if (a < sfRev) xs.push(a);
    xs.sort((p, q) => p - q);
    for (const x of xs) {
      if (Math.abs(x - a) < 1e-9 && a < sfRev) {
        pts.push([a, sol.V(a, -1)]);
        pts.push([a, sol.V(a, 1)]);
      } else pts.push([x, sol.V(x)]);
    }
    const end = pts[pts.length - 1][0];
    if (sfRev >= L - 1e-6) pts.push([L, 0]);
    const toS = ([x, v]) => `${px(x).toFixed(1)},${(SY - v * SV).toFixed(1)}`;
    const sfD = 'M' + pts.map(toS).join('L');
    s.sfLine.setAttribute('d', sfRev > 0.01 ? sfD : '');
    s.sfFill.setAttribute('d', sfRev > 0.01 ? `${sfD}L${px(end).toFixed(1)},${SY}Z` : '');
    const fullOp = sfRev >= L - 1e-3 ? 1 : 0;
    s.sfL.setAttribute('x', String(X0 + 10));
    s.sfL.setAttribute('y', String(SY - sol.RA * SV - 18));
    s.sfL.textContent = `+${fmt(sol.RA)}`;
    s.sfR.setAttribute('x', String(X1 - 10));
    s.sfR.setAttribute('y', String(SY + sol.RB * SV + 18));
    s.sfR.textContent = `−${fmt(sol.RB)}`;
    s.sfL.setAttribute('opacity', String(sol.RA > 0.3 ? 1 : 0));
    s.sfR.setAttribute('opacity', String(fullOp * (sol.RB > 0.3 ? 1 : 0)));
    // +/− signs placed inside the positive / negative regions
    const xPos = Math.min(sol.xm, a) / 2;
    const xNeg = (Math.max(sol.xm, a) + L) / 2;
    s.sfPlus.setAttribute('x', String(px(xPos)));
    s.sfPlus.setAttribute('y', String(SY - Math.max(sol.V(xPos) * SV, 0) / 2));
    s.sfPlus.setAttribute('opacity', String(fullOp * (sol.V(xPos) * SV > 36 && px(xPos) - X0 > 40 ? 1 : 0)));
    s.sfMinus.setAttribute('x', String(px(xNeg)));
    s.sfMinus.setAttribute('y', String(SY - Math.min(sol.V(xNeg) * SV, 0) / 2));
    s.sfMinus.setAttribute('opacity', String(fullOp * (-sol.V(xNeg) * SV > 36 && X1 - px(xNeg) > 40 ? 1 : 0)));

    // ---- BMD ----
    s.bmd.setAttribute('opacity', String(f.visible([3, 4, 5])));
    const bmRev = f.track([0, 0, 0, 1, 1, 1]) * L;
    const bpts = [];
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * L;
      if (x > bmRev) break;
      if (bpts.length && bpts[bpts.length - 1][0] < a && x > a) bpts.push([a, sol.M(a)]);
      bpts.push([x, sol.M(x)]);
    }
    if (bpts.length && bpts[bpts.length - 1][0] < bmRev) {
      if (bpts[bpts.length - 1][0] < a && bmRev >= a) bpts.push([a, sol.M(a)]);
      bpts.push([bmRev, sol.M(bmRev)]);
    }
    const toM = ([x, m]) => `${px(x).toFixed(1)},${(MY - m * SM).toFixed(1)}`;
    if (bpts.length > 1) {
      const bD = 'M' + bpts.map(toM).join('L');
      s.bmLine.setAttribute('d', bD);
      s.bmFill.setAttribute('d', `${bD}L${px(bpts[bpts.length - 1][0]).toFixed(1)},${MY}L${X0},${MY}Z`);
    } else {
      s.bmLine.setAttribute('d', '');
      s.bmFill.setAttribute('d', '');
    }
    const bmFull = bmRev >= L - 1e-3;
    if (f.step === 5) {
      // beside the peak, clear of the vertical guide
      const r = px(sol.xm) < X1 - 300;
      s.bmPk.setAttribute('x', String(px(sol.xm) + (r ? 18 : -18)));
      s.bmPk.setAttribute('text-anchor', r ? 'start' : 'end');
      s.bmPk.setAttribute('y', String(MY - sol.Mmax * SM - 26));
      s.bmPk.textContent = `Mmax = ${fmt(sol.Mmax)} kN·m`;
    } else {
      s.bmPk.setAttribute('x', String(Math.min(Math.max(px(sol.xm), X0 + 90), X1 - 90)));
      s.bmPk.setAttribute('text-anchor', 'middle');
      s.bmPk.setAttribute('y', String(MY - sol.Mmax * SM - 22));
      s.bmPk.textContent = `${fmt(sol.Mmax)}`;
    }
    s.bmPk.setAttribute('opacity', String(bmFull && sol.Mmax > 0.5 ? 1 : 0));

    // ---- guides ----
    s.guideA.setAttribute('x1', String(xa));
    s.guideA.setAttribute('x2', String(xa));
    s.guideA.setAttribute('opacity', String(0.55 * f.visible([2, 3, 4]) * (P > 0.5 ? 1 : 0)));

    // ---- slope probe: dM/dx = V (sweeps slowly while playing) ----
    const prOp = f.visible([3, 4]) * (bmFull ? 1 : 0);
    s.probe.setAttribute('opacity', String(prOp));
    let xp = L * (0.5 + 0.4 * Math.sin(0.3 * f.time + 0.9));
    if (Math.abs(xp - a) < 0.08) xp = a + 0.08 * Math.sign(xp - a || 1); // avoid sitting on the jump
    const Vp = sol.V(xp);
    const Mp = sol.M(xp);
    const pX = px(xp);
    const pMy = MY - Mp * SM;
    const pVy = SY - Vp * SV;
    const half = 80; // px each side
    const slopePx = (Vp * SM) / SC; // screen rise per px of run
    s.prLine.setAttribute('x1', String(pX));
    s.prLine.setAttribute('x2', String(pX));
    s.prLine.setAttribute('y1', String(pVy));
    s.prLine.setAttribute('y2', String(pMy));
    s.prTan.setAttribute('x1', String(pX - half));
    s.prTan.setAttribute('y1', String(pMy + slopePx * half));
    s.prTan.setAttribute('x2', String(pX + half));
    s.prTan.setAttribute('y2', String(pMy - slopePx * half));
    s.prDotM.setAttribute('cx', String(pX));
    s.prDotM.setAttribute('cy', String(pMy));
    s.prDotV.setAttribute('cx', String(pX));
    s.prDotV.setAttribute('cy', String(pVy));
    const rightSide = pX < X1 - 330;
    for (const t of [s.prTxtV, s.prTxtM]) {
      t.setAttribute('text-anchor', rightSide ? 'start' : 'end');
      t.setAttribute('x', String(pX + (rightSide ? 16 : -16)));
    }
    s.prTxtV.setAttribute('y', String(pVy + (Vp >= 0 ? -22 : 22)));
    s.prTxtV.textContent = `V = ${fmt(Vp)} kN = slope of BMD`;
    s.prTxtM.textContent = '';

    // ---- Mmax where V changes sign ----
    const mOp = f.visible([5]) * (sol.Mmax > 0.5 ? 1 : 0);
    const xmP = px(sol.xm);
    s.guideM.setAttribute('x1', String(xmP));
    s.guideM.setAttribute('x2', String(xmP));
    s.guideM.setAttribute('y1', String(SY - 90));
    s.guideM.setAttribute('opacity', String(mOp * 0.8));
    s.mx.setAttribute('opacity', String(mOp));
    s.mxDotV.setAttribute('cx', String(xmP));
    s.mxDotM.setAttribute('cx', String(xmP));
    s.mxDotM.setAttribute('cy', String(MY - sol.Mmax * SM));
    const mRight = xmP < X1 - 260;
    s.mxTxtV.setAttribute('x', String(xmP + (mRight ? 16 : -16)));
    s.mxTxtV.setAttribute('text-anchor', mRight ? 'start' : 'end');
    s.mxTxtV.setAttribute('y', String(SY + (mRight ? -28 : 28)));
    s.mxTxtV.textContent = 'V changes sign here';

    // ---- HUD ----
    if (f.step === 0) {
      ctx.hud.clear();
      ctx.hud.note('n0', 'Drag P and a. The UDL slider joins in at step 5.');
      return;
    }
    ctx.hud.remove('n0');
    if (w > 1e-6) {
      ctx.hud.math('rb', 'R_B = \\dfrac{P a + w L^2/2}{L}');
      ctx.hud.math('ra', 'R_A = P + wL - R_B');
    } else {
      ctx.hud.math('rb', 'R_B = \\dfrac{P a}{L}');
      ctx.hud.math('ra', 'R_A = P - R_B');
    }
    ctx.hud.value('vra', '$R_A$', sol.RA, 'kN', 1);
    ctx.hud.value('vrb', '$R_B$', sol.RB, 'kN', 1);
    if (f.step >= 3) {
      ctx.hud.math('dm', '\\dfrac{dM}{dx} = V');
      ctx.hud.value('mm', '$M_{max}$', sol.Mmax, 'kN·m', 1);
      if (sol.Mmax > 0.05) ctx.hud.value('xm', 'located at x =', sol.xm, 'm', 2);
      else ctx.hud.remove('xm');
    } else {
      ctx.hud.remove('dm');
      ctx.hud.remove('mm');
      ctx.hud.remove('xm');
    }
  },
};
