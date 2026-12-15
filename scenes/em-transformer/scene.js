// The transformer: two coils on an iron ring, Vs / Vp = Ns / Np, and why it needs AC (Class 10 / Class 12).
//
// Layout: a laminated iron core (a square ring in the XY plane, made of thin sheets stacked along Z) stands on a base.
// The primary coil (Np = 100 turns) is on the left limb, the secondary (Ns = 25 … 400) on the right limb. Each drawn
// turn stands for 12.5 real turns, so the drawn counts keep the true ratio. A 12 V AC supply feeds the primary through
// a switch; the secondary feeds a 12 V bulb (and a voltmeter across it) through a second switch.
// Physics (ideal transformer): the primary voltage Vp sin ωt makes a flux Φ = −Φ0 cos ωt in the core (the same flux
// through every turn of both coils), so the secondary voltage is Vs = Ns dΦ/dt = (Ns/Np) Vp sin ωt.
// The supply is slowed to 0.4 Hz so the flux can be watched; the bulb shows the steady RMS brightness (as a real bulb
// does at 50 Hz). With DC (step 6) the flux rises once (time constant 0.35 s) and then stays steady: the secondary
// gives one pulse at switch-on and nothing after.
// Positive flux runs up the left limb, across the top, down the right limb: the violet arrows on the core show it.

const NP = 100;
const VP = 12; // volts RMS
const F_SHOW = 0.4; // Hz, slowed for watching
const LIMB_X = 1.08;
const OUT_W = 1.3, OUT_H = 1.1; // half-sizes of the core
const WIN_W = 0.86, WIN_H = 0.66; // half-sizes of the window
const DEPTH = 0.44;
const BASE_TOP = -OUT_H;
const COIL_R = 0.36;
const DUR = [17.8, 15.3, 13.8, 10.6, 4.9, 13.9, 14.0];
const NS_OPTIONS = Array.from({ length: 16 }, (_, i) => 25 * (i + 1));

export default {
  title: 'The transformer',
  kind: '3d',
  params: {
    ns: { label: 'Secondary turns Ns (last step)', min: 25, max: 400, step: 25, value: 200, unit: '' },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Two coils on an iron ring',
      caption: 'A primary coil and a secondary coil on a ring of iron. The two coils are not connected to each other.',
      duration: DUR[0],
      camera: { pos: [1.2, 2.4, 8.4], target: [0, -0.1, 0.2] },
    },
    {
      title: 'AC in the primary: a changing field',
      caption: 'The alternating current makes a magnetic field that keeps growing, shrinking and reversing. The iron carries it round, through the secondary coil.',
      duration: DUR[1],
      camera: { pos: [-1.2, 1.6, 6.4], target: [-0.4, 0.0, 0.0] },
    },
    {
      title: 'A voltage is induced in the secondary',
      caption: 'The field through the secondary keeps changing, so a voltage is induced in it and the bulb lights. No wire joins the two coils.',
      duration: DUR[2],
      camera: { pos: [1.6, 1.7, 7.0], target: [0.9, -0.15, 0.1] },
    },
    {
      title: 'More turns: step up',
      caption: 'Twice as many turns on the secondary: twice the voltage.',
      duration: DUR[3],
      camera: { pos: [1.4, 1.8, 7.4], target: [0.6, -0.1, 0.1] },
    },
    {
      title: 'Fewer turns: step down',
      caption: 'Half as many turns: half the voltage.',
      duration: DUR[4],
    },
    {
      title: 'A battery won’t do',
      caption: 'At switch-on the field grows and the bulb flashes. Then the current is steady, the field stops changing, and there is no voltage. Transformers need AC.',
      duration: DUR[5],
      camera: { pos: [0.2, 2.2, 8.0], target: [-0.1, -0.15, 0.2] },
    },
    {
      title: 'Up for the power lines, down for your home',
      caption: 'Power stations step the voltage up to hundreds of thousands of volts so that less energy is lost in the cables; near your home it is stepped down to 230 V. Try the turns slider.',
      duration: DUR[6],
      camera: { pos: [1.2, 2.4, 8.4], target: [0, -0.1, 0.2] },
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

    // ---------------------------------------------------------------- base and laminated core
    const base = kit.box([8.0, 0.1, 3.0], { radius: 0.025, material: kit.mat.plastic(0x3b4048) });
    base.position.set(0, BASE_TOP - 0.05, 0.3);
    ctx.add(base);
    const outer = [[-OUT_W, -OUT_H], [OUT_W, -OUT_H], [OUT_W, OUT_H], [-OUT_W, OUT_H]];
    const hole = [[-WIN_W, -WIN_H], [-WIN_W, WIN_H], [WIN_W, WIN_H], [WIN_W, -WIN_H]];
    const SHEETS = 10;
    const sheetD = DEPTH / SHEETS;
    const core = kit.group();
    const ironA = kit.mat.castIron(), ironB = kit.mat.darkSteel();
    for (let i = 0; i < SHEETS; i++) {
      const sh = kit.extrude(outer, { depth: sheetD * 0.9, bevel: 0.004, holes: [hole], material: i % 2 ? ironA : ironB });
      sh.position.z = -DEPTH / 2 + sheetD * (i + 0.5);
      core.add(sh);
    }
    ctx.add(core);

    // ---------------------------------------------------------------- coils (a set of secondaries, one shown at a time)
    const primary = kit.spring({ radius: COIL_R, wire: 0.026, turns: NP / 12.5, length: 0.9, material: kit.mat.copper() });
    primary.rotation.y = Math.PI; // start (and end) on the outside, toward −X
    primary.position.set(-LIMB_X, -0.45, 0);
    ctx.add(primary);
    const secMat = kit.mat.copper();
    s.secondaries = new Map();
    for (const n of NS_OPTIONS) {
      const c = kit.spring({ radius: COIL_R, wire: n > 250 ? 0.014 : 0.018, turns: n / 12.5, length: 1.3, material: secMat });
      c.position.set(LIMB_X, -0.65, 0);
      c.visible = false;
      ctx.add(c);
      s.secondaries.set(n, c);
    }
    const P_BOT = [-LIMB_X - COIL_R, -0.45, 0], P_TOP = [-LIMB_X - COIL_R, 0.45, 0];
    const S_BOT = [LIMB_X + COIL_R, -0.65, 0], S_TOP = [LIMB_X + COIL_R, 0.65, 0];

    // ---------------------------------------------------------------- AC / DC supply with a display
    const supply = kit.group();
    const sBody = kit.box([1.0, 0.75, 0.6], { radius: 0.04, material: kit.mat.plastic(0xd9dce1) });
    sBody.position.y = 0.375;
    const supCv = document.createElement('canvas');
    supCv.width = 256;
    supCv.height = 112;
    const supG = supCv.getContext('2d');
    const supTex = new THREE.CanvasTexture(supCv);
    supTex.colorSpace = THREE.SRGBColorSpace;
    const supMat = new THREE.MeshBasicNodeMaterial({ map: supTex });
    supMat.toneMapped = false;
    const supScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.315), supMat);
    supScreen.position.set(0, 0.45, 0.305);
    const tPlus = kit.cylinder({ radius: 0.045, height: 0.08, material: kit.mat.paint(0xd8443c) });
    tPlus.rotation.x = Math.PI / 2;
    tPlus.position.set(0.28, 0.14, 0.32);
    const tMinus = kit.cylinder({ radius: 0.045, height: 0.08, material: kit.mat.plastic(0x23262b) });
    tMinus.rotation.x = Math.PI / 2;
    tMinus.position.set(-0.28, 0.14, 0.32);
    supply.add(sBody, supScreen, tPlus, tMinus);
    supply.position.set(-3.05, BASE_TOP, 0.35);
    supply.rotation.y = 0.25;
    ctx.add(supply);
    supply.updateMatrixWorld(true);
    const T1 = tPlus.getWorldPosition(new THREE.Vector3()).toArray();
    const T2 = tMinus.getWorldPosition(new THREE.Vector3()).toArray();
    s.drawSupply = (txt) => {
      if (s.supTxt === txt) return;
      s.supTxt = txt;
      supG.fillStyle = '#0f1a14';
      supG.fillRect(0, 0, 256, 112);
      supG.fillStyle = txt.includes('DC') ? '#ffcf6b' : '#7dffab';
      supG.font = "800 54px 'Inter Tight', system-ui, sans-serif";
      supG.textAlign = 'center';
      supG.fillText(txt, 128, 76);
      supTex.needsUpdate = true;
    };

    // ---------------------------------------------------------------- knife switches
    const makeSwitch = (x, z) => {
      const swBase = kit.box([0.5, 0.05, 0.18], { radius: 0.01, material: kit.mat.plastic(0x2a2d33) });
      swBase.position.set(x, BASE_TOP + 0.025, z);
      const pA = kit.box([0.05, 0.1, 0.07], { radius: 0.01, material: kit.mat.brass() });
      pA.position.set(x - 0.18, BASE_TOP + 0.1, z);
      const pB = pA.clone();
      pB.position.x = x + 0.18;
      const pivot = kit.group();
      pivot.position.set(x - 0.18, BASE_TOP + 0.12, z);
      const blade = kit.box([0.4, 0.025, 0.04], { radius: 0.006, material: kit.mat.brass() });
      blade.position.x = 0.2;
      const knob = kit.cylinder({ radius: 0.03, height: 0.1, material: kit.mat.plastic(0x23262b) });
      knob.position.set(0.39, 0.06, 0);
      pivot.add(blade, knob);
      ctx.add(swBase, pA, pB, pivot);
      return { pivot, a: [x - 0.22, BASE_TOP + 0.08, z], b: [x + 0.22, BASE_TOP + 0.08, z] };
    };
    const sw1 = makeSwitch(-2.15, 1.0);
    const sw2 = makeSwitch(2.15, 1.0);

    // ---------------------------------------------------------------- bulb and voltmeter on the secondary
    const BULB = [2.7, BASE_TOP, 0.55];
    const holder = kit.cylinder({ radius: 0.13, height: 0.16, material: kit.mat.plastic(0x2a2d33) });
    holder.position.set(BULB[0], BASE_TOP + 0.08, BULB[2]);
    const cap = kit.cylinder({ radius: 0.085, height: 0.12, material: kit.mat.aluminium() });
    cap.position.set(BULB[0], BASE_TOP + 0.21, BULB[2]);
    const glass = kit.sphere(0.2, kit.mat.ghost(0xfff3d6, 0.18));
    glass.position.set(BULB[0], BASE_TOP + 0.45, BULB[2]);
    const filMat = kit.mat.glow(0xffc46b, 0);
    const filament = kit.spring({ radius: 0.022, wire: 0.006, turns: 7, length: 0.13, material: filMat });
    filament.rotation.z = Math.PI / 2;
    filament.position.set(BULB[0] + 0.065, BASE_TOP + 0.47, BULB[2]);
    const haloMat = new THREE.MeshBasicNodeMaterial({ color: 0xffd28a, transparent: true, opacity: 0, depthWrite: false });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.19, 32, 16), haloMat);
    halo.position.copy(glass.position);
    ctx.add(holder, cap, glass, filament, halo);
    const BT1 = [BULB[0] - 0.1, BASE_TOP + 0.04, BULB[2] + 0.06], BT2 = [BULB[0] + 0.1, BASE_TOP + 0.04, BULB[2] + 0.06];
    for (const t of [BT1, BT2]) {
      const tm = kit.cylinder({ radius: 0.03, height: 0.05, material: kit.mat.brass() });
      tm.position.set(...t);
      ctx.add(tm);
    }
    const vm = kit.group();
    const vmBody = kit.box([0.8, 0.55, 0.35], { radius: 0.04, material: kit.mat.paint(0xe8b13a) });
    vmBody.position.y = 0.275;
    const vmCv = document.createElement('canvas');
    vmCv.width = 256;
    vmCv.height = 112;
    const vmG = vmCv.getContext('2d');
    const vmTex = new THREE.CanvasTexture(vmCv);
    vmTex.colorSpace = THREE.SRGBColorSpace;
    const vmMat = new THREE.MeshBasicNodeMaterial({ map: vmTex });
    vmMat.toneMapped = false;
    const vmScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.27), vmMat);
    vmScreen.position.set(0, 0.32, 0.18);
    vm.add(vmBody, vmScreen);
    vm.position.set(3.55, BASE_TOP, 0.05);
    vm.rotation.y = -0.35;
    ctx.add(vm);
    s.drawMeter = (v) => {
      const txt = `${v.toFixed(1)} V`;
      if (s.vmTxt === txt) return;
      s.vmTxt = txt;
      vmG.fillStyle = '#c9d2c4';
      vmG.fillRect(0, 0, 256, 112);
      vmG.fillStyle = '#1b1f1a';
      vmG.font = "800 60px 'Inter Tight', system-ui, sans-serif";
      vmG.textAlign = 'right';
      vmG.fillText(txt, 240, 80);
      vmTex.needsUpdate = true;
    };

    // ---------------------------------------------------------------- leads
    const red = kit.mat.plastic(0xc4392f), black = kit.mat.plastic(0x24272c), grey = kit.mat.plastic(0x8a929c);
    const lead = (pts, mat, r = 0.02) => ctx.add(kit.pipe(pts, { radius: r, material: mat }));
    lead([T1, [T1[0] + 0.15, BASE_TOP + 0.06, T1[2] + 0.25], [sw1.a[0] - 0.3, BASE_TOP + 0.04, sw1.a[2]], sw1.a], red);
    lead([sw1.b, [sw1.b[0] + 0.3, BASE_TOP + 0.04, sw1.b[2] - 0.1], [-1.75, BASE_TOP + 0.06, 0.5], [P_BOT[0] - 0.12, P_BOT[1] - 0.1, P_BOT[2] + 0.1], P_BOT], red);
    lead([T2, [T2[0] + 0.05, BASE_TOP + 0.06, T2[2] + 0.1], [-2.3, -0.2, 0.2], [-1.9, 0.6, 0.05], [P_TOP[0] - 0.12, P_TOP[1] + 0.06, P_TOP[2]], P_TOP], black);
    lead([S_TOP, [S_TOP[0] + 0.15, S_TOP[1] + 0.06, 0], [2.45, 0.5, 0.05], [BT1[0] - 0.25, BASE_TOP + 0.2, BT1[2] - 0.05], [BT1[0] - 0.05, BASE_TOP + 0.05, BT1[2]], BT1], black);
    lead([S_BOT, [S_BOT[0] + 0.12, S_BOT[1] - 0.1, 0.1], [1.75, BASE_TOP + 0.06, 0.55], [sw2.a[0] - 0.3, BASE_TOP + 0.04, sw2.a[2]], sw2.a], red);
    lead([sw2.b, [sw2.b[0] + 0.3, BASE_TOP + 0.04, sw2.b[2] - 0.1], [BT2[0] + 0.1, BASE_TOP + 0.05, BT2[2] + 0.3], BT2], red);
    vm.updateMatrixWorld(true);
    const V1 = new THREE.Vector3(-0.2, 0.08, 0.18).applyMatrix4(vm.matrixWorld).toArray();
    const V2 = new THREE.Vector3(0.2, 0.08, 0.18).applyMatrix4(vm.matrixWorld).toArray();
    lead([BT1, [BT1[0] - 0.05, BASE_TOP + 0.03, BT1[2] + 0.4], [V1[0], BASE_TOP + 0.04, V1[2] + 0.12], V1], grey, 0.013);
    lead([BT2, [BT2[0] + 0.05, BASE_TOP + 0.03, BT2[2] + 0.35], [V2[0], BASE_TOP + 0.04, V2[2] + 0.12], V2], grey, 0.013);

    // ---------------------------------------------------------------- flux loops drawn on the front of the core
    const lineMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true, depthWrite: false });
    const headMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true });
    const ZF = DEPTH / 2 + 0.008;
    s.fluxMeshes = [];
    s.heads = [];
    for (const d of [-0.12, 0, 0.12]) {
      const hx = LIMB_X + d, hy = (WIN_H + OUT_H) / 2 + d;
      const pts = [];
      const corner = (cx, cy, a0) => {
        for (let k = 0; k <= 4; k++) {
          const a = a0 + (k / 4) * (Math.PI / 2);
          pts.push([cx + 0.06 * Math.cos(a), cy + 0.06 * Math.sin(a), ZF]);
        }
      };
      // a rounded rectangle along the middle of the iron (the arrowheads, not the tube, show the direction)
      corner(hx - 0.06, -hy + 0.06, -Math.PI / 2);
      corner(hx - 0.06, hy - 0.06, 0);
      corner(-hx + 0.06, hy - 0.06, Math.PI / 2);
      corner(-hx + 0.06, -hy + 0.06, Math.PI);
      const loop = kit.pipe(pts, { radius: 0.007, material: lineMat, closed: true, tension: 0 });
      loop.castShadow = false;
      ctx.add(loop);
      s.fluxMeshes.push(loop);
      if (d === 0) {
        // arrowheads in the middle of each side, pointing along positive flux
        for (const [p, dir] of [[[-hx, 0.92, ZF], [0, 1, 0]], [[0, hy, ZF], [1, 0, 0]], [[hx, -0.92, ZF], [0, -1, 0]], [[0, -hy, ZF], [-1, 0, 0]]]) {
          const h = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 16), headMat);
          h.position.set(...p);
          s.heads.push({ h, dir: new THREE.Vector3(...dir) });
          ctx.add(h);
        }
      }
    }

    // ---------------------------------------------------------------- current arrows on the front of each coil
    const iP = kit.arrow({ color: theme.flow, thickness: 0.026 });
    const iS = kit.arrow({ color: theme.flow, thickness: 0.026 });
    ctx.add(iP, iS);

    // ---------------------------------------------------------------- labels
    s.labels = {
      core: ctx.label(core, 'Iron core (thin sheets)', { steps: [0], at: [0, OUT_H, DEPTH / 2], offset: [-40, -70] }),
      prim: ctx.label(primary, 'Primary coil: 100 turns', { steps: [0, 1], at: [0, 0.95, COIL_R], offset: [-120, -60] }),
      sec: ctx.label(S_TOP, 'Secondary coil: 100 turns', { steps: [0, 3, 4, 6], offset: [100, -70] }),
      gap: ctx.label([0, -0.2, 0.25], 'Not connected!', { steps: [0], offset: [0, 80], color: theme.accent }),
      supply: ctx.label(sBody, 'AC supply', { steps: [0], at: [0, 0.38, 0], offset: [-40, -60] }),
      bulb: ctx.label(glass, 'Bulb', { steps: [0, 2], offset: [60, -60] }),
      vm: ctx.label(vmBody, 'Voltmeter', { steps: [0], at: [0, 0.28, 0], offset: [60, -50] }),
      field: ctx.label([0, (WIN_H + OUT_H) / 2, ZF], 'Changing field, carried round by the iron', { steps: [1], offset: [60, -90], color: theme.violet }),
      induced: ctx.label(S_BOT, 'Voltage induced here', { steps: [2], offset: [90, 60], color: theme.ok }),
      step: ctx.label(vmBody, 'Step up', { steps: [3, 4], at: [0, 0.28, 0], offset: [-30, -70], color: theme.accent }),
      dc: ctx.label(sBody, 'Battery (DC)', { steps: [5], at: [0, 0.38, 0], offset: [-30, -60], color: '#ffcf6b' }),
      flash: ctx.label(glass, 'Flash at switch-on', { steps: [5], offset: [-40, -70], color: theme.accent }),
    };

    Object.assign(s, { sw1, sw2, filMat, haloMat, lineMat, headMat, iP, iS, core });
    return s;
  },

  update(ctx, s, f) {
    const { kit, THREE } = ctx;
    const step = f.step;
    const sec = f.t * DUR[step];
    const tech = f.params.tech >= 0.5;

    // ---- secondary turns (stepped by 25, so turns appear one by one)
    let ns = 100;
    const lerpNs = (a, b, t0, t1) => Math.round((a + (b - a) * kit.smooth(t0, t1, sec)) / 25) * 25;
    if (step === 3) ns = lerpNs(100, 200, 1.5, 4.0);
    else if (step === 4) ns = lerpNs(200, 50, 0.3, 2.0);
    else if (step === 5) ns = lerpNs(50, 100, 0.0, 0.8);
    else if (step === 6) ns = f.params.ns;
    for (const [n, c] of s.secondaries) c.visible = n === ns;

    // ---- supply: AC from step 2 (switched on 2.5–3.0 s); in step 6 it becomes a battery, switched on at 2.5 s
    const acOn = step === 0 ? 0 : step === 1 ? kit.smooth(2.5, 3.0, sec) : step === 5 ? 1 - kit.smooth(0.2, 0.5, sec) : 1;
    const dcMode = step === 5 && sec > 0.9;
    const dcT = step === 5 ? sec - 2.5 : -1;
    const sw1 = step === 0 ? 0 : step === 1 ? kit.smooth(2.0, 2.5, sec) : step === 5 ? 1 - kit.smooth(0.0, 0.3, sec) + kit.smooth(2.2, 2.5, sec) : 1;
    const sw2 = step <= 1 ? 0 : step === 2 ? kit.smooth(5.5, 6.0, sec) : 1;
    s.sw1.pivot.rotation.z = kit.deg(65) * (1 - sw1);
    s.sw2.pivot.rotation.z = kit.deg(65) * (1 - sw2);
    s.drawSupply(dcMode ? '12 V DC' : '12 V AC');

    // ---- flux (normalised to its AC peak) and the secondary voltage
    const w = 2 * Math.PI * F_SHOW;
    const tau = 0.35;
    let phi = -Math.cos(w * f.time) * acOn; // Φ / Φ0
    let vsInst = (ns / NP) * VP * Math.SQRT2 * Math.sin(w * f.time) * acOn; // volts
    let vsMeter = (ns / NP) * VP * acOn; // RMS reading
    if (dcMode) {
      const rise = dcT > 0 ? 1 - Math.exp(-dcT / tau) : 0;
      phi = 0.9 * rise;
      vsInst = dcT > 0 ? (ns / NP) * VP * Math.exp(-dcT / tau) : 0;
      vsMeter = Math.abs(vsInst);
    }
    vsMeter *= sw2;
    s.drawMeter(vsMeter);

    // ---- flux loops: brightness and arrow size follow |Φ|, arrows flip with its sign
    const a = Math.abs(phi);
    const showF = step === 0 ? 0 : 1;
    s.lineMat.opacity = showF * (0.15 + 0.75 * a);
    s.headMat.opacity = showF * Math.min(1, 0.2 + a);
    for (const m of s.fluxMeshes) m.visible = showF > 0 && a > 0.02;
    const up = new THREE.Vector3(0, 1, 0);
    for (const { h, dir } of s.heads) {
      h.visible = showF > 0 && a > 0.05;
      h.quaternion.setFromUnitVectors(up, dir.clone().multiplyScalar(phi >= 0 ? 1 : -1));
      h.scale.setScalar(0.4 + 0.8 * a);
    }

    // ---- current arrows: primary (magnetising current, in step with Φ), secondary (with Vs, only when its switch is closed)
    s.iP.set([-LIMB_X + (phi >= 0 ? -0.25 : 0.25), 0.0, COIL_R + 0.09], [phi >= 0 ? 1 : -1, 0, 0], 0.5).opacity = kit.smooth(0.05, 0.25, a) * f.visible([1, 2, 3, 4, 5, 6]);
    const sAmp = Math.abs(vsInst) / ((ns / NP) * VP * Math.SQRT2 + 1e-9);
    s.iS.set([LIMB_X + (vsInst >= 0 ? -0.25 : 0.25), 0.0, COIL_R + 0.09], [vsInst >= 0 ? 1 : -1, 0, 0], 0.5).opacity = sw2 * kit.smooth(0.08, 0.3, sAmp) * f.visible([2, 3, 4, 5, 6]);

    // ---- bulb: steady RMS glow with AC (as at 50 Hz); the DC pulse is a single flash
    const p = Math.pow(vsMeter / 12, 2);
    const glow = Math.min(1.8, p);
    s.filMat.emissiveIntensity = 4 * glow;
    s.filMat.color.setRGB(0.3 + 0.7 * Math.min(glow, 1), 0.25 + 0.5 * Math.min(glow, 1), 0.15 + 0.2 * Math.min(glow, 1));
    s.haloMat.opacity = 0.35 * Math.min(glow, 1.2);

    // ---- labels that change
    s.labels.sec.text = `Secondary coil: ${ns} turns`;
    s.labels.step.text = ns > NP ? `Step up: ${ns} turns → ${((ns / NP) * VP).toFixed(0)} V` : ns < NP ? `Step down: ${ns} turns → ${((ns / NP) * VP).toFixed(0)} V` : 'Same turns, same voltage';
    s.labels.field.opacity = step === 1 ? kit.smooth(3.0, 4.0, sec) : 1;
    s.labels.induced.opacity = step === 2 ? kit.smooth(5.5, 6.5, sec) : 1;
    s.labels.dc.opacity = step === 5 ? kit.smooth(0.9, 1.4, sec) : 1;
    s.labels.flash.text = dcT > 1.2 ? 'Steady field: no voltage' : 'Flash at switch-on';
    s.labels.flash.opacity = step === 5 ? kit.smooth(2.5, 2.8, sec) : 1;
    if (step === 1 && sec > 9.5 && sec < 13.5) ctx.highlight([s.core]);

    // ---- HUD
    if (s.hudStep !== step || s.hudTech !== tech) {
      ctx.hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 2) {
      ctx.hud.math('f', '\\dfrac{V_s}{V_p} = \\dfrac{N_s}{N_p}');
      ctx.hud.value('np', 'Primary turns $N_p$', NP, '', 0);
      ctx.hud.value('ns', 'Secondary turns $N_s$', ns, '', 0);
      ctx.hud.value('vp', 'Primary voltage $V_p$', dcMode ? 12 : VP, dcMode ? 'V DC' : 'V AC', 1);
      ctx.hud.value('vs', 'Secondary voltage $V_s$', vsMeter, 'V', 1);
      ctx.hud.note('p', 'Ideal transformer: power in = power out, so V_p I_p = V_s I_s');
    } else if (step === 3) {
      ctx.hud.note('n', 'Twice the turns → twice the voltage');
    } else if (step === 4) {
      ctx.hud.note('n', 'Half the turns → half the voltage');
    } else if (step === 6) {
      ctx.hud.note('n', 'Power lines: up to 400 000 V. Your home: 230 V');
    }
  },
};
