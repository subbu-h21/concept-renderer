// A magnet pushes on a current: the hanging-rod experiment and Fleming's left-hand rule (Class 10 / Class 12).
//
// Scale: 1 unit = 3.5 cm. An aluminium rod lies along X, hanging on two wires from a bar 1.6 units above it. It sits in
// the gap of a horseshoe magnet whose arms point toward +Z (the viewer): N pole tip below, S pole tip above, so the field
// B in the gap points UP (+Y). Current along +X (left to right) ⇒ F = I L × B = x̂ × ŷ = +Z: the rod swings out of the
// magnet, toward the viewer.
// The swing is the real equilibrium of the pendulum: tan α = F / mg with F = B I L (L = the 3.5 cm of rod inside the
// gap, m = 2.5 g for a 4 mm aluminium rod, 7.4 cm long), reduced when the rod swings out of the gap. After each change
// the rod swings to its new angle with a damped oscillation, as a function of the time into the step.
// Step 5 turns the battery round (current −X ⇒ rod swings in); step 6 turns the magnet over (field −Y ⇒ out again).

const UNIT_M = 0.035;
const PIV = 1.6; // height of the pivot bar above the rod
const ROD_HALF = 1.05;
const HANG_X = 0.95; // where the hanging wires are
const W_M = 1.0; // magnet width along X (the length of rod in the field)
const RI = 0.36; // half the gap between the pole tips
const T = 0.3; // arm thickness
const TIP_D = 1.0; // depth of a pole tip along Z (tips span z = −0.5 … 0.5)
const ARM = 1.9; // arm length from the bend
const BASE_Y = -(RI + T);
const MASS_G = 2.5;
const DUR = [16.9, 6.3, 11.0, 13.6, 7.2, 7.1, 7.8];
// force direction (current sign × field sign, 0 when off or the magnet is away) after [seconds into the step]
const EVENTS = [[[0, 0]], [[0, 0]], [[0, 0], [0.8, 1]], [[0, 1]], [[0, 1], [0.5, 0], [2.4, -1]], [[0, -1], [0.5, 0], [3.4, 1]], [[0, 1]]];

export default {
  title: 'A magnet pushes on a current',
  kind: '3d',
  params: {
    current: { label: 'Current I', min: 0, max: 5, step: 0.1, value: 3, unit: 'A' },
    field: { label: 'Magnet strength B', min: 0.02, max: 0.1, step: 0.005, value: 0.06, unit: 'T' },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'A rod between the poles of a magnet',
      caption: 'A light aluminium rod hangs on two wires in the gap of a horseshoe magnet: north pole below, south pole above. The switch is open.',
      duration: DUR[0],
      camera: { pos: [3.9, 2.5, 4.9], target: [0, 0.35, -0.2] },
    },
    {
      title: 'The field goes from N to S',
      caption: 'Between the poles the magnetic field goes straight up, from N to S. The rod lies across it.',
      duration: DUR[1],
      camera: { pos: [2.6, 1.3, 3.6], target: [0, 0.05, -0.1] },
    },
    {
      title: 'Switch on: the rod is pushed out',
      caption: 'A current flows along the rod, left to right, and the rod swings out of the magnet. The field pushes on the current.',
      duration: DUR[2],
      camera: { pos: [4.6, 1.5, 3.0], target: [0, 0.2, -0.1] },
    },
    {
      title: 'Fleming’s left-hand rule',
      caption: 'First finger = Field, seCond finger = Current, thuMb = Motion. Field up, current to the right: the push is out, toward you.',
      duration: DUR[3],
      camera: { pos: [3.4, 2.1, 4.4], target: [0.5, 0.45, 0] },
    },
    {
      title: 'Reverse the current: the push reverses',
      caption: 'Turn the battery round. The current flows right to left, and the rod swings into the magnet.',
      duration: DUR[4],
      camera: { pos: [4.6, 1.5, 3.0], target: [0, 0.2, -0.1] },
    },
    {
      title: 'Turn the magnet over: it reverses again',
      caption: 'With the magnet turned over, the field points down. The push reverses again and the rod swings back out.',
      duration: DUR[5],
    },
    {
      title: 'How big is the push?',
      caption: 'More current or a stronger magnet: a bigger push. This push turns every electric motor.',
      duration: DUR[6],
      camera: { pos: [4.2, 1.9, 3.6], target: [0, 0.25, -0.15] },
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;
    const s = {};

    const rod = (a, b, r, mat) => {
      const A = new THREE.Vector3(...a);
      const Bv = new THREE.Vector3(...b);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(Bv), 16), mat);
      m.position.copy(A).add(Bv).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
      m.castShadow = m.receiveShadow = true;
      return m;
    };

    // ---------------------------------------------------------------- bench and stand
    const base = kit.box([3.6, 0.1, 4.0], { radius: 0.025, material: kit.mat.plastic(0x3b4048) });
    base.position.set(0, BASE_Y - 0.05, -0.35);
    ctx.add(base);
    const steel = kit.mat.steel();
    for (const x of [-1.35, 1.35]) ctx.add(rod([x, BASE_Y, 0], [x, PIV + 0.05, 0], 0.035, steel));
    const bar = rod([-1.45, PIV, 0], [1.45, PIV, 0], 0.04, kit.mat.plastic(0x24272c));
    ctx.add(bar);
    for (const x of [-HANG_X, HANG_X]) {
      const clip = kit.box([0.08, 0.1, 0.1], { radius: 0.012, material: kit.mat.brass() });
      clip.position.set(x, PIV, 0);
      ctx.add(clip);
    }

    // ---------------------------------------------------------------- swinging rod
    const swing = kit.group();
    swing.position.set(0, PIV, 0);
    const wireMat = kit.mat.copper();
    for (const x of [-HANG_X, HANG_X]) swing.add(rod([x, -0.02, 0], [x, -PIV, 0], 0.01, wireMat));
    const alu = rod([-ROD_HALF, -PIV, 0], [ROD_HALF, -PIV, 0], 0.05, kit.mat.aluminium());
    swing.add(alu);
    ctx.add(swing);

    // ---------------------------------------------------------------- horseshoe magnet (its group turns over in step 6)
    const magnet = kit.group();
    const Ro = RI + T;
    const body = [];
    const uEnd = ARM - TIP_D; // where the grey body ends and the coloured pole tips begin
    body.push([uEnd, RI], [0, RI]);
    for (let i = 1; i < 24; i++) {
      const a = Math.PI / 2 + (i / 24) * Math.PI;
      body.push([RI * Math.cos(a), RI * Math.sin(a)]);
    }
    body.push([0, -RI], [uEnd, -RI], [uEnd, -Ro], [0, -Ro]);
    for (let i = 1; i < 24; i++) {
      const a = (3 * Math.PI) / 2 - (i / 24) * Math.PI;
      body.push([Ro * Math.cos(a), Ro * Math.sin(a)]);
    }
    body.push([0, Ro], [uEnd, Ro]);
    const bodyMesh = kit.extrude(body, { depth: W_M, bevel: 0.02, material: kit.mat.paint(0x3a3f47) });
    bodyMesh.rotation.y = -Math.PI / 2; // its u axis → +Z
    bodyMesh.position.z = -(ARM - TIP_D / 2);
    const tipN = kit.box([W_M, T, TIP_D], { radius: 0.02, material: kit.mat.paint(0xd8443c) });
    tipN.position.set(0, -(RI + T / 2), 0);
    const tipS = kit.box([W_M, T, TIP_D], { radius: 0.02, material: kit.mat.paint(0x2f6fd6) });
    tipS.position.set(0, RI + T / 2, 0);
    magnet.add(bodyMesh, tipN, tipS);

    // field lines in the gap: thin, vertical, with arrowheads drifting from N (local −Y) to S (local +Y)
    const lineMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true, depthWrite: false });
    const tipMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true });
    s.fieldPts = [];
    s.fieldMeshes = [];
    for (const x of [-0.36, 0, 0.36]) {
      for (const z of [-0.32, 0.32]) {
        const m = rod([x, -RI, z], [x, RI, z], 0.006, lineMat);
        m.castShadow = false;
        magnet.add(m);
        s.fieldMeshes.push(m);
        s.fieldPts.push({ x, z, ph: s.fieldPts.length * 0.29 });
      }
    }
    const heads = new THREE.InstancedMesh(new THREE.ConeGeometry(0.026, 0.08, 16), tipMat, s.fieldPts.length);
    heads.frustumCulled = false;
    magnet.add(heads);
    ctx.add(magnet);

    // ---------------------------------------------------------------- battery (turns round in step 5) and switch
    const battery = kit.group();
    const bbody = kit.box([0.55, 0.6, 0.44], { radius: 0.03, material: kit.mat.paint(0x2b3a55) });
    bbody.position.y = 0.3;
    const band = kit.box([0.56, 0.16, 0.45], { radius: 0.01, material: kit.mat.paint(0xe8b13a) });
    band.position.y = 0.36;
    const plus = kit.cylinder({ radius: 0.05, height: 0.1, material: kit.mat.paint(0xd8443c) });
    plus.position.set(0.13, 0.65, 0);
    const minus = kit.cylinder({ radius: 0.05, height: 0.1, material: kit.mat.plastic(0x23262b) });
    minus.position.set(-0.13, 0.65, 0);
    battery.add(bbody, band, plus, minus);
    const BAT = [-0.95, BASE_Y, 1.15];
    battery.position.set(...BAT);
    ctx.add(battery);
    const TL = [BAT[0] - 0.13, BASE_Y + 0.7, BAT[2]]; // left terminal: + to start with (battery is turned so + is on the left)
    const TR = [BAT[0] + 0.13, BASE_Y + 0.7, BAT[2]];

    const SW = [0.75, BASE_Y, 1.15];
    const swBase = kit.box([0.5, 0.05, 0.18], { radius: 0.01, material: kit.mat.plastic(0x2a2d33) });
    swBase.position.set(SW[0], SW[1] + 0.025, SW[2]);
    const postA = kit.box([0.05, 0.1, 0.07], { radius: 0.01, material: kit.mat.brass() });
    postA.position.set(SW[0] - 0.18, SW[1] + 0.1, SW[2]);
    const postB = kit.box([0.05, 0.1, 0.07], { radius: 0.01, material: kit.mat.brass() });
    postB.position.set(SW[0] + 0.18, SW[1] + 0.1, SW[2]);
    const bladePivot = kit.group();
    bladePivot.position.set(SW[0] - 0.18, SW[1] + 0.12, SW[2]);
    const blade = kit.box([0.4, 0.025, 0.04], { radius: 0.006, material: kit.mat.brass() });
    blade.position.x = 0.2;
    const knob = kit.cylinder({ radius: 0.03, height: 0.1, material: kit.mat.plastic(0x23262b) });
    knob.position.set(0.39, 0.06, 0);
    bladePivot.add(blade, knob);
    ctx.add(swBase, postA, postB, bladePivot);

    // leads: + → left post → left hanging wire; right hanging wire → right post → switch → −
    const red = kit.mat.plastic(0xc4392f);
    const black = kit.mat.plastic(0x24272c);
    ctx.add(kit.pipe([TL, [TL[0], TL[1] + 0.15, TL[2] - 0.05], [-1.3, BASE_Y + 0.25, 0.4], [-1.29, BASE_Y + 0.12, 0.08], [-1.29, 0.6, 0.06], [-1.29, PIV - 0.12, 0.06], [-1.15, PIV + 0.02, 0.06], [-HANG_X - 0.05, PIV + 0.03, 0.03]], { radius: 0.02, material: red }));
    ctx.add(kit.pipe([[HANG_X + 0.05, PIV + 0.03, 0.03], [1.15, PIV + 0.02, 0.06], [1.29, PIV - 0.12, 0.06], [1.29, 0.6, 0.06], [1.29, BASE_Y + 0.12, 0.08], [1.25, BASE_Y + 0.04, 0.7], [SW[0] + 0.22, BASE_Y + 0.08, SW[2]]], { radius: 0.02, material: black }));
    ctx.add(kit.pipe([[SW[0] - 0.22, BASE_Y + 0.08, SW[2]], [0.2, BASE_Y + 0.04, 1.25], [-0.5, BASE_Y + 0.05, 1.3], [TR[0] + 0.05, TR[1] - 0.25, TR[2] + 0.12], [TR[0], TR[1] + 0.12, TR[2] + 0.02], TR], { radius: 0.02, material: black }));

    // ---------------------------------------------------------------- arrows: current along the rod, force on it
    const iArrow = kit.arrow({ color: theme.flow, thickness: 0.028 });
    const fArrow = kit.arrow({ color: theme.force, thickness: 0.045 });
    ctx.add(iArrow, fArrow);

    // Fleming's left-hand rule symbol, beside the stand on the right
    const HAND = [2.05, 0.75, 0.35];
    const palm = kit.sphere(0.06, kit.mat.plastic(0xd9b48f));
    palm.position.set(...HAND);
    const handB = kit.arrow({ color: theme.violet, thickness: 0.026 });
    const handI = kit.arrow({ color: theme.flow, thickness: 0.026 });
    const handF = kit.arrow({ color: theme.force, thickness: 0.026 });
    ctx.add(palm, handB, handI, handF);

    // ---------------------------------------------------------------- labels
    s.labels = {
      rod: ctx.label(alu, 'Aluminium rod', { steps: [0], at: [-0.75, 0, 0], offset: [-110, 60] }),
      magnet: ctx.label(bodyMesh, 'Horseshoe magnet', { steps: [0], at: [0.3, RI + T, 0], offset: [40, -90] }),
      n: ctx.label(tipN, 'N pole', { steps: [0, 1], at: [0.5, 0, 0.5], offset: [110, 20], color: '#ff8a80' }),
      s: ctx.label(tipS, 'S pole', { steps: [0, 1], at: [0.5, 0, 0.5], offset: [120, -10], color: '#82b1ff' }),
      bat: ctx.label(battery, 'Battery', { steps: [0], at: [0, 0.6, 0], offset: [-90, -40] }),
      sw: ctx.label(bladePivot, 'Switch (open)', { steps: [0], at: [0.2, 0.05, 0], offset: [80, 40] }),
      hang: ctx.label([-HANG_X, 1.15, 0], 'Thin wires carry the current', { steps: [0], offset: [-150, -50] }),
      field: ctx.label([0.36, 0.2, 0.32], 'B: N → S (up)', { steps: [1], offset: [110, -40], color: theme.violet }),
      cur: ctx.label(alu, 'Current I', { steps: [2], offset: [-90, -70], color: theme.flow }),
      push: ctx.label(alu, 'Push F', { steps: [2], offset: [60, 60], color: theme.force }),
      hb: ctx.label([HAND[0], HAND[1] + 0.5, HAND[2]], 'First finger: Field B', { steps: [3], offset: [40, -40], color: theme.violet }),
      hi: ctx.label([HAND[0] + 0.5, HAND[1], HAND[2]], 'seCond finger: Current I', { steps: [3], offset: [40, 30], color: theme.flow }),
      hf: ctx.label([HAND[0], HAND[1], HAND[2] + 0.5], 'thuMb: Force F', { steps: [3], offset: [-60, 60], color: theme.force }),
      hand: ctx.label(palm, 'Left hand', { steps: [3], offset: [-90, -20] }),
      batRev: ctx.label(battery, 'Battery turned round', { steps: [4], at: [0, 0.6, 0], offset: [-110, -50], color: theme.accent }),
      magRev: ctx.label(tipN, 'Magnet turned over: N on top', { steps: [5], at: [-0.5, 0, 0.5], offset: [100, -70], color: theme.accent }),
      fBig: ctx.label(alu, 'F = BIL', { steps: [6], offset: [70, 60], color: theme.force }),
    };

    Object.assign(s, { swing, alu, magnet, heads, tipMat, lineMat, battery, bladePivot, iArrow, fArrow, palm, handB, handI, handF, HAND, tipN, tipS });
    return s;
  },

  update(ctx, s, f) {
    const { kit, THREE, theme } = ctx;
    const step = f.step;
    const sec = f.t * DUR[step];
    const I = f.params.current;
    const B = f.params.field;
    const tech = f.params.tech >= 0.5;

    // ---- magnet: slid back, turned over and slid in again during step 6
    const slide = step === 5 ? kit.smooth(0.2, 1.2, sec) - kit.smooth(2.4, 3.4, sec) : 0;
    const flip = step === 5 ? kit.smooth(1.2, 2.4, sec) : step === 6 ? 1 : 0;
    s.magnet.position.z = -1.3 * slide;
    s.magnet.position.y = 0.25 * slide;
    s.magnet.rotation.z = Math.PI * flip;
    const fieldSign = flip > 0.5 ? -1 : 1;

    // ---- battery: + on the left to start with; turned round during step 5
    const turn = step === 4 ? kit.smooth(0.6, 2.0, sec) : step >= 5 ? 1 : 0;
    s.battery.rotation.y = Math.PI * (1 - turn);
    s.battery.position.y = -(RI + T) + 0.12 * Math.sin(Math.PI * turn);

    // ---- switch
    let closed = 0;
    if (step === 2) closed = kit.smooth(0.4, 0.8, sec);
    else if (step === 3 || step >= 5) closed = 1;
    else if (step === 4) closed = 1 - kit.smooth(0.2, 0.5, sec) + kit.smooth(2.1, 2.4, sec);
    s.bladePivot.rotation.z = kit.deg(65) * (1 - closed);
    const curSign = step < 2 ? 0 : step === 2 ? (sec >= 0.8 ? 1 : 0) : step === 3 ? 1 : step === 4 ? (sec < 0.5 ? 1 : sec < 2.4 ? 0 : -1) : -1;

    // ---- the swing: equilibrium tan α = F·(fraction of rod still in the gap) / mg, reached by a damped swing
    const F = B * I * W_M * UNIT_M; // newtons
    const mg = MASS_G * 1e-3 * 9.81;
    const eqAngle = (dir) => {
      if (dir === 0 || F <= 0) return 0;
      let a = Math.atan(F / mg);
      for (let k = 0; k < 6; k++) {
        const z = PIV * Math.sin(a);
        const inGap = 1 - kit.smooth(TIP_D / 2 - 0.05, TIP_D / 2 + 0.3, z);
        a = Math.atan((F * inGap) / mg);
      }
      return dir * a;
    };
    const ev = EVENTS[step];
    let alpha = eqAngle(ev[0][1]);
    for (let k = 1; k < ev.length; k++) {
      const [tk, v] = ev[k];
      if (sec < tk) break;
      const tEnd = k + 1 < ev.length ? Math.min(sec, ev[k + 1][0]) : sec;
      const target = eqAngle(v);
      const tau = tEnd - tk;
      alpha = target + (alpha - target) * Math.exp(-1.6 * tau) * Math.cos(6.0 * tau);
    }
    s.swing.rotation.x = -alpha; // positive α: rod swings toward +Z (out of the magnet)
    const rodPos = [0, PIV - PIV * Math.cos(alpha), PIV * Math.sin(alpha)];

    // ---- field lines and their arrowheads
    const showB = f.visible([1, 2, 3, 4, 5, 6]) * f.track([0, 1, 0.7, 0.7, 0.7, 0.7, 0.7]);
    s.lineMat.opacity = 0.6 * showB;
    s.tipMat.opacity = showB;
    s.heads.visible = showB > 0.01;
    for (const m of s.fieldMeshes) m.visible = s.heads.visible;
    if (s.heads.visible) {
      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
      s.fieldPts.forEach((l, i) => {
        const u = (f.time * 0.22 + l.ph) % 1;
        p.set(l.x, -RI + 2 * RI * u, l.z);
        sc.setScalar(Math.max(kit.smooth(0, 0.15, Math.min(u, 1 - u)), 0.001));
        s.heads.setMatrixAt(i, M.compose(p, q, sc));
      });
      s.heads.instanceMatrix.needsUpdate = true;
    }

    // ---- current along the rod, force on it
    const ramp = step === 2 ? kit.smooth(0.8, 1.2, sec) : step === 4 ? kit.smooth(2.4, 2.8, sec) : 1;
    const showI = curSign !== 0 && step >= 2 ? ramp : 0;
    const iy = rodPos[1] + 0.13;
    s.iArrow.set([curSign >= 0 ? -0.55 : 0.55, iy, rodPos[2]], [curSign >= 0 ? 1 : -1, 0, 0], 1.1).opacity = showI;
    const inGapNow = 1 - kit.smooth(TIP_D / 2 - 0.05, TIP_D / 2 + 0.3, Math.abs(rodPos[2]));
    const fDir = curSign * fieldSign * (slide > 0.3 ? 0 : 1);
    const fLen = 0.2 + 45 * F * inGapNow; // 0.48 units for the default 6.3 mN
    s.fArrow.set([0.18, rodPos[1], rodPos[2] + fDir * 0.07], [0, 0, fDir >= 0 ? 1 : -1], fLen).opacity = fDir !== 0 && step >= 2 ? ramp * f.visible([2, 3, 4, 5, 6]) : 0;
    s.labels.cur.opacity = showI;
    s.labels.push.opacity = s.fArrow.opacity;

    // ---- Fleming's left-hand rule (field up, current +X, force +Z)
    const showHand = f.visible([3]);
    const H = s.HAND;
    s.handB.set(H, [0, 1, 0], 0.5).opacity = showHand;
    s.handI.set(H, [1, 0, 0], 0.5).opacity = showHand;
    s.handF.set(H, [0, 0, 1], 0.5).opacity = showHand;
    s.palm.visible = showHand > 0.05;

    s.labels.batRev.opacity = step === 4 ? kit.smooth(0.6, 1.4, sec) : 1;
    s.labels.magRev.opacity = step === 5 ? kit.smooth(2.6, 3.4, sec) : 1;
    if (step === 0) ctx.highlight([s.alu]);
    if (step === 4 && sec > 0.6 && sec < 2.2) ctx.highlight([s.battery]);
    if (step === 5 && sec > 0.2 && sec < 3.4) ctx.highlight([s.tipN, s.tipS]);

    // ---- HUD
    if (s.hudStep !== step || s.hudTech !== tech) {
      ctx.hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 2) {
      ctx.hud.math('f', 'F = B\\,I\\,L');
      ctx.hud.value('F', 'Push on the rod $F$', curSign === 0 ? 0 : F * 1000, 'mN', 1);
      ctx.hud.note('v', `B = ${B.toFixed(3)} T, I = ${I.toFixed(1)} A, L = ${(W_M * UNIT_M * 100).toFixed(1)} cm`);
      if (step === 6) {
        ctx.hud.math('a', '\\tan\\alpha = \\dfrac{F}{mg}');
        ctx.hud.value('al', 'Swing $\\alpha$', Math.abs(alpha) * 57.2958, '°', 0);
      }
    } else if (step === 6) {
      ctx.hud.note('n', 'Double the current: double the push');
    }
  },
};
