// Planetary (epicyclic) gear set — sun 24 T, three planets 18 T, ring 60 T, module 0.06.
// The set lies in the XY plane, axis along Z (toward the default camera).
// Positive angle = counter-clockwise seen from the front (+Z).
//
// Kinematics are exact: two free angles (carrier θc and sun-relative-to-carrier φ = θs − θc)
// are integrated; every gear angle is derived from them, including the tooth phasing that
// keeps all three planets meshed with both sun and ring (assembly condition (Zs+Zr)/3 = 28).

const ZS = 24, ZP = 18, ZR = 60, N_PL = 3;
const M = 0.06;
const RS = (M * ZS) / 2; // 0.72
const RP = (M * ZP) / 2; // 0.54
const RR = (M * ZR) / 2; // 1.80
const A = RS + RP; // carrier radius 1.26
const RING_OUT = 2.06;
const W = 0.36; // face width

// speeds (rad/s of the animation) per step: [ω_sun, ω_carrier]; ω_ring follows from Willis
const K = ZS / ZR; // 0.4
const SPEEDS = [
  [0.45, 0.45 * ZS / (ZS + ZR)], // overview: ring held, slow
  [0.9, 0.9 * ZS / (ZS + ZR)], // ring held: reduction
  [0, 0.5], // sun held: overdrive (carrier in)
  [0.9, 0], // carrier held: reverse
  [0.4, 0.4], // direct drive: two members clutched → whole set turns as one
];

export default {
  title: 'Planetary (epicyclic) gear set',
  kind: '3d',
  steps: [
    {
      title: 'Sun, planets, ring and carrier',
      caption: 'A sun gear (24 T) in the middle, three planets (18 T) meshing with it and with an internal ring gear (60 T). The planets ride on pins in the carrier. Any one member can be held, one driven, and the third is the output.',
      duration: 2,
      camera: { pos: [3.4, 2.4, 8.6], target: [0.35, -0.05, 0.2] },
    },
    {
      title: 'Ring held: reduction',
      caption: 'Hold the ring, drive the sun. The planets roll round inside the fixed ring and drag the carrier along slowly, in the same direction as the sun: i = 1 + Zr/Zs = 3.5.',
      duration: 2.4,
      camera: { pos: [4.2, 3.0, 8.4], target: [0.45, 0.1, 0.3] },
    },
    {
      title: 'Sun held: overdrive',
      caption: 'Now hold the sun and drive the carrier. The planets walk round the fixed sun and push the ring faster than the carrier, same direction: i = Zr/(Zr+Zs) ≈ 0.71.',
      duration: 2.4,
    },
    {
      title: 'Carrier held: reverse',
      caption: 'Hold the carrier: the planets just spin on fixed pins, like idlers. Drive the sun and the ring turns backwards and slower: i = −Zr/Zs = −2.5.',
      duration: 2.4,
    },
    {
      title: 'Where it is used: automatic gearboxes and hub gears',
      caption: 'Lock any two members together and the whole set turns as one block (1 : 1, direct drive). Automatic gearboxes and bicycle hub gears shift simply by applying clutches and brakes to different members — no gears slide in or out of mesh.',
      duration: 2.2,
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;
    const deg = kit.deg;
    const s = { thetaC: 0, phi: 0, lastStep: -1 };

    const COL = { sun: 0xe0604f, planet: 0x4f8fe0, ring: 0x9474d6, carrier: 0x2fae9c };

    // ---------------------------------------------------------------- sun + shaft (forward, +Z)
    const sun = kit.group();
    const sunGear = kit.gear({ teeth: ZS, module: M, width: W, bore: 0.24, material: kit.mat.paint(COL.sun) });
    const sunShaft = kit.cylinder({ radius: 0.12, height: 1.8, material: kit.mat.paint(COL.sun) });
    sunShaft.rotation.x = Math.PI / 2;
    sunShaft.position.z = 0.62;
    // flat key on the shaft end so its rotation is readable
    const sunKey = kit.box([0.06, 0.2, 0.18], { radius: 0.01, material: kit.mat.steel() });
    sunKey.position.set(0, 0.1, 1.42);
    sun.add(sunGear, sunShaft, sunKey);
    ctx.add(sun);

    // ---------------------------------------------------------------- planets
    const planets = [];
    for (let i = 0; i < N_PL; i++) {
      const p = kit.gear({ teeth: ZP, module: M, width: W, bore: 0.2, material: kit.mat.paint(COL.planet) });
      // small dot near the rim so planet spin is readable
      const dot = kit.cylinder({ radius: 0.045, height: 0.02, material: kit.mat.glow(0xffffff, 0.6) });
      dot.rotation.x = Math.PI / 2;
      dot.position.set(0.32, 0, W / 2 + 0.005);
      p.add(dot);
      planets.push(p);
      ctx.add(p);
    }

    // ---------------------------------------------------------------- ring gear (internal involute)
    // Ideal internal gear: each tooth SPACE has the shape of an external tooth of the same gear.
    const ringMesh = (() => {
      const a = deg(20);
      const rb = RR * Math.cos(a);
      const rTip = RR - M; // internal tooth tips point inward
      const rRoot = RR + 1.2 * M;
      const inv = (x) => Math.tan(x) - x;
      const beta = Math.PI / (2 * ZR) + inv(a);
      const half = (r) => beta - inv(Math.acos(rb / r));
      const NF = 6;
      const hole = [];
      for (let k = 0; k < ZR; k++) {
        const c = (2 * Math.PI * k) / ZR; // space centred here
        for (let i = 0; i <= NF; i++) {
          const r = rTip + ((rRoot - rTip) * i) / NF;
          const ang = c - half(r);
          hole.push([Math.cos(ang) * r, Math.sin(ang) * r]);
        }
        for (let i = NF; i >= 0; i--) {
          const r = rTip + ((rRoot - rTip) * i) / NF;
          const ang = c + half(r);
          hole.push([Math.cos(ang) * r, Math.sin(ang) * r]);
        }
        // tooth tip arc to the next space
        const a0 = c + half(rTip);
        const a1 = c + (2 * Math.PI) / ZR - half(rTip);
        for (let j = 1; j < 3; j++) {
          const ang = a0 + ((a1 - a0) * j) / 3;
          hole.push([Math.cos(ang) * rTip, Math.sin(ang) * rTip]);
        }
      }
      return kit.extrude(kit.circle(RING_OUT, 0, 0, 160), { depth: W, bevel: 0.012, holes: [hole], material: kit.mat.paint(COL.ring) });
    })();
    const ring = kit.group(ringMesh);
    // marker tabs on the ring's outer rim so its rotation is readable
    for (let i = 0; i < 6; i++) {
      const tab = kit.box([0.1, 0.1, W * 0.8], { radius: 0.02, material: kit.mat.paint(0x6c52b8) });
      const t = (i / 6) * Math.PI * 2 + Math.PI / 6;
      tab.position.set(Math.cos(t) * (RING_OUT + 0.03), Math.sin(t) * (RING_OUT + 0.03), 0);
      tab.rotation.z = t;
      ring.add(tab);
    }
    const ringDot = kit.cylinder({ radius: 0.05, height: 0.02, material: kit.mat.glow(0xffffff, 0.6) });
    ringDot.rotation.x = Math.PI / 2;
    ringDot.position.set(0, (RR + 0.2 + RING_OUT) / 2 + 0.02, W / 2 + 0.005);
    ring.add(ringDot);
    ctx.add(ring);

    // ---------------------------------------------------------------- carrier (two spiders, pins, hollow output shaft)
    const carrier = kit.group();
    const cMat = kit.mat.paint(COL.carrier);
    for (const z of [-0.27, 0.27]) {
      const hub = kit.cylinder({ radius: 0.36, height: 0.09, inner: z > 0 ? 0.15 : 0, material: cMat });
      hub.rotation.x = Math.PI / 2;
      hub.position.z = z;
      carrier.add(hub);
      for (let i = 0; i < N_PL; i++) {
        const t = (i / N_PL) * Math.PI * 2;
        const arm = kit.box([A, 0.24, 0.08], { radius: 0.03, material: cMat });
        arm.position.set(Math.cos(t) * A / 2, Math.sin(t) * A / 2, z);
        arm.rotation.z = t;
        const boss = kit.cylinder({ radius: 0.19, height: 0.09, material: cMat });
        boss.rotation.x = Math.PI / 2;
        boss.position.set(Math.cos(t) * A, Math.sin(t) * A, z);
        carrier.add(arm, boss);
      }
    }
    for (let i = 0; i < N_PL; i++) {
      const t = (i / N_PL) * Math.PI * 2;
      const pin = kit.cylinder({ radius: 0.09, height: 0.66, material: kit.mat.steel() });
      pin.rotation.x = Math.PI / 2;
      pin.position.set(Math.cos(t) * A, Math.sin(t) * A, 0);
      carrier.add(pin);
    }
    const cShaft = kit.cylinder({ radius: 0.27, height: 0.56, inner: 0.15, material: cMat });
    cShaft.rotation.x = Math.PI / 2;
    cShaft.position.z = 0.58;
    const cKey = kit.box([0.08, 0.08, 0.4], { radius: 0.015, material: kit.mat.steel() });
    cKey.position.set(0, 0.29, 0.6);
    carrier.add(cShaft, cKey);
    ctx.add(carrier);

    // ---------------------------------------------------------------- locks (brake/clutch jaws, hatched = earth)
    function jawPair(size) {
      const g = kit.group();
      const j1 = kit.box(size, { radius: 0.03, material: kit.mat.section() });
      const j2 = kit.box(size, { radius: 0.03, material: kit.mat.section() });
      g.add(j1, j2);
      ctx.add(g);
      return { g, j1, j2 };
    }
    const lockRing = jawPair([0.26, 0.8, 0.5]); // left/right of ring rim
    const lockSun = jawPair([0.34, 0.16, 0.3]); // above/below sun shaft end
    const lockCar = jawPair([0.46, 0.16, 0.3]); // above/below carrier shaft

    // ---------------------------------------------------------------- rotation arrows (IN / OUT)
    function rotArrow(r, z, span = 80, thick = 0.028) {
      const g = kit.group();
      const mat = kit.mat.glow(theme.accent, 1.1);
      mat.transparent = true;
      const n = 16;
      const a0 = 90 - span / 2, a1 = 90 + span / 2;
      const pts = Array.from({ length: n + 1 }, (_, i) => {
        const a = deg(a0 + ((a1 - a0) * i) / n);
        return [Math.cos(a) * r, Math.sin(a) * r, 0];
      });
      const arc = kit.pipe(pts, { radius: thick, material: mat });
      const head = new THREE.Mesh(new THREE.ConeGeometry(thick * 2.8, thick * 7, 20), mat);
      head.position.set(Math.cos(deg(a1)) * r, Math.sin(deg(a1)) * r, 0);
      head.rotation.z = deg(a1);
      g.add(arc, head);
      g.position.z = z;
      ctx.add(g);
      return { g, mat };
    }
    const arrSun = rotArrow(0.34, 1.38, 150, 0.03);
    const arrCar = rotArrow(0.56, 0.92, 120, 0.032);
    const arrRing = rotArrow(RING_OUT + 0.3, 0.1, 50, 0.035);

    // ---------------------------------------------------------------- labels
    ctx.label(sunShaft, 'Sun gear  Zs = 24', { steps: [0], at: [0, 0, -0.55], offset: [-230, 120], color: '#ff8a7a' });
    ctx.label(planets[1], 'Planet gears  Zp = 18', { steps: [0], at: [0, -0.3, 0.2], offset: [-170, -30], color: '#8ab8ff' });
    ctx.label([RING_OUT * Math.cos(deg(-40)), RING_OUT * Math.sin(deg(-40)), 0.15], 'Ring gear (internal)  Zr = 60', { steps: [0], offset: [90, 60], color: '#c3adff' });
    ctx.label(cShaft, 'Carrier + planet pins', { steps: [0], at: [0.25, 0.15, 0.2], offset: [170, -90], color: '#6fe0cf' });

    const ac = theme.accent, ok = theme.ok;
    ctx.label([0, 0.36, 1.38], 'IN: sun', { steps: [1, 3], offset: [-110, -70], color: ac });
    ctx.label([0, 0.56, 0.92], 'OUT: carrier', { steps: [1], offset: [130, -60], color: ok });
    ctx.label([0, 0.56, 0.92], 'IN: carrier', { steps: [2], offset: [130, -60], color: ac });
    ctx.label([0, RING_OUT + 0.36, 0.1], 'OUT: ring', { steps: [2, 3], offset: [120, -30], color: ok });
    ctx.label([-RING_OUT - 0.25, 0.4, 0.25], 'HELD: ring', { steps: [1], offset: [-60, -70] });
    ctx.label([0, 0.25, 1.2], 'HELD: sun', { steps: [2], offset: [-120, -60] });
    ctx.label([0, 0.35, 0.6], 'HELD: carrier', { steps: [3], offset: [-190, 110] });
    ctx.label([0, 0.36, 1.38], 'sun + carrier clutched', { steps: [4], offset: [-130, -70], color: ac });
    ctx.label([0, RING_OUT + 0.36, 0.1], 'ring follows: 1 : 1', { steps: [4], offset: [-190, 0], color: ok });

    Object.assign(s, { sun, planets, ring, carrier, lockRing, lockSun, lockCar, arrSun, arrCar, arrRing });
    return s;
  },

  update(ctx, s, f) {
    const { theme } = ctx;

    // ---- speeds for this step (blended during transitions); ring speed from Willis
    const wsPrev = f.track(SPEEDS.map((v) => v[0]));
    const wcPrev = f.track(SPEEDS.map((v) => v[1]));
    // dip the speed while the configuration changes so the switch reads as "stop, re-clutch, go"
    const dip = f.t < 1 ? 0.25 + 0.75 * Math.abs(Math.cos(Math.PI * f.t)) : 1;
    const ws = wsPrev * dip, wc = wcPrev * dip;
    s.thetaC += wc * f.dt;
    s.phi += (ws - wc) * f.dt;

    const thC = s.thetaC;
    const thS = thC + s.phi;
    // ring angle from the meshing condition (also satisfies Willis: θr − θc = −(Zs/Zr)·φ)
    const thR = thC + (ZP / ZR) * (Math.PI + Math.PI / ZP) - K * s.phi;

    s.sun.rotation.z = thS;
    s.carrier.rotation.z = thC;
    s.ring.rotation.z = thR;
    for (let i = 0; i < N_PL; i++) {
      const psi = thC + (2 * Math.PI * i) / N_PL;
      s.planets[i].position.set(Math.cos(psi) * A, Math.sin(psi) * A, 0);
      // planet tooth space faces the sun tooth at the sun–planet contact line
      s.planets[i].rotation.z = psi + Math.PI + Math.PI / ZP - (ZS / ZP) * (thS - psi);
    }

    // ---- locks: jaws close on the held member
    const lockR = f.track([1, 1, 0, 0, 0]);
    const lockS = f.track([0, 0, 1, 0, 0]);
    const lockC = f.track([0, 0, 0, 1, 0]);
    const place = (lk, amount, fn) => {
      lk.g.visible = amount > 0.02;
      fn(1 - amount);
    };
    place(s.lockRing, lockR, (o) => {
      s.lockRing.j1.position.set(RING_OUT + 0.18 + o * 0.5, 0, 0);
      s.lockRing.j2.position.set(-RING_OUT - 0.18 - o * 0.5, 0, 0);
    });
    place(s.lockSun, lockS, (o) => {
      s.lockSun.j1.position.set(0, 0.2 + o * 0.35, 1.2);
      s.lockSun.j2.position.set(0, -0.2 - o * 0.35, 1.2);
    });
    place(s.lockCar, lockC, (o) => {
      s.lockCar.j1.position.set(0, 0.35 + o * 0.35, 0.6);
      s.lockCar.j2.position.set(0, -0.35 - o * 0.35, 0.6);
    });
    const held = [];
    if (f.step === 1 || f.step === 0) held.push(s.lockRing.g);
    if (f.step === 2) held.push(s.lockSun.g);
    if (f.step === 3) held.push(s.lockCar.g);
    if (f.step >= 1 && f.step <= 3) ctx.highlight(held);

    // ---- IN / OUT arrows: colour by role, mirrored for direction, hidden when the member is held
    const wr = wc + (ws - wc) * -K;
    const role = (step, member) => {
      const r = {
        1: { sun: 'in', car: 'out' },
        2: { car: 'in', ring: 'out' },
        3: { sun: 'in', ring: 'out' },
        4: { sun: 'in', car: 'out', ring: 'out' },
      }[step];
      return r ? r[member] : undefined;
    };
    const setArrow = (arr, member, w, stepsShown) => {
      const rl = role(f.step, member);
      arr.mat.color.set(rl === 'out' ? theme.ok : theme.accent);
      arr.mat.emissive?.set?.(rl === 'out' ? theme.ok : theme.accent);
      const vis = f.visible(stepsShown) * (Math.abs(w) > 0.03 ? 1 : 0);
      arr.mat.opacity = vis;
      arr.g.visible = vis > 0.02;
      arr.g.scale.x = w >= 0 ? 1 : -1;
    };
    setArrow(s.arrSun, 'sun', ws, [1, 3, 4]);
    setArrow(s.arrCar, 'car', wc, [1, 2, 4]);
    setArrow(s.arrRing, 'ring', wr, [2, 3, 4]);

    // ---- HUD
    if (s.lastStep !== f.step) {
      ctx.hud.clear();
      s.lastStep = f.step;
    }
    const willis = '\\dfrac{\\omega_s-\\omega_c}{\\omega_r-\\omega_c} = -\\dfrac{Z_r}{Z_s} = -2.5';
    const NIN = 1000;
    if (f.step === 0) {
      ctx.hud.math('w', willis);
      ctx.hud.note('z', 'Zs = 24, Zp = 18, Zr = 60  →  Zr = Zs + 2Zp');
      ctx.hud.note('c', 'Willis: seen from the carrier, the set is an ordinary gear train.');
    } else if (f.step === 1) {
      ctx.hud.math('w', willis);
      ctx.hud.math('i', '\\omega_r = 0 \\;\\Rightarrow\\; i = \\dfrac{\\omega_s}{\\omega_c} = 1 + \\dfrac{Z_r}{Z_s} = 3.5');
      ctx.hud.value('in', 'Sun (in)', NIN, 'rpm', 0);
      ctx.hud.value('out', 'Carrier (out)', NIN / 3.5, 'rpm', 0);
    } else if (f.step === 2) {
      ctx.hud.math('w', willis);
      ctx.hud.math('i', '\\omega_s = 0 \\;\\Rightarrow\\; i = \\dfrac{\\omega_c}{\\omega_r} = \\dfrac{Z_r}{Z_r + Z_s} = 0.714');
      ctx.hud.value('in', 'Carrier (in)', NIN, 'rpm', 0);
      ctx.hud.value('out', 'Ring (out)', NIN * 1.4, 'rpm', 0);
    } else if (f.step === 3) {
      ctx.hud.math('w', willis);
      ctx.hud.math('i', '\\omega_c = 0 \\;\\Rightarrow\\; i = \\dfrac{\\omega_s}{\\omega_r} = -\\dfrac{Z_r}{Z_s} = -2.5');
      ctx.hud.value('in', 'Sun (in)', NIN, 'rpm', 0);
      ctx.hud.value('out', 'Ring (out)', -NIN / 2.5, 'rpm', 0);
    } else {
      ctx.hud.math('i', '\\omega_s = \\omega_c \\;\\Rightarrow\\; \\omega_r = \\omega_c,\\;\\; i = 1');
      ctx.hud.note('u1', 'Automatic gearboxes: clutches + band brakes pick the held member.');
      ctx.hud.note('u2', 'Also: bicycle hub gears, hybrid e-CVTs, wind turbines.');
    }
  },
};
