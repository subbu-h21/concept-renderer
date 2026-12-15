// The generator: a motor run backwards. AC with slip rings, DC with a split ring (Class 10 / Class 12).
//
// Built like the DC motor scene: field B along +X (N pole left, S pole right), axle along Z, the rings and brushes at
// the front (+Z), a handle at the back. Scale: 1 unit = 5 cm (coil 6.5 cm × 5 cm, area A = 3.25 × 10⁻³ m²).
// Coil angle φ: 0 = coil flat with side AB on the right. The handle turns it ANTICLOCKWISE seen from the front
// (φ increasing), so at φ = 0 side AB moves UP. Force on the charges q v × B: v = +Y, B = +X ⇒ current along −Z in AB
// (away from the viewer), and along +Z in CD. In general the EMF round A→B→C→D is ε = N B A ω cos φ
// (= N B A ω sin θ, θ = angle between the coil's normal and B): biggest when the coil is flat, zero when upright.
// Slip rings: ring 1 is always joined to A, ring 2 to D, so the bulb sees ε itself (AC).
// Split ring: the right brush always touches the half joined to whichever side is on the right, so the bulb sees |ε| (DC).
// The coil turns slower than a real generator, at the speed on the slider; all numbers are for that speed.

const W = 0.5; // half-width of the coil
const ZL = 0.65; // long sides from z = −ZL to +ZL
const POLE_R = 0.85;
const UNIT_M = 0.05;
const AREA = 2 * W * 2 * ZL * UNIT_M * UNIT_M; // m²
const RING1_Z = 1.03, RING2_Z = 1.2, COMM_Z = 1.1;
const BASE_TOP = -0.61;
const SCOPE_WIN = 2.5; // seconds of trace on the screen
const DUR = [16.1, 7.2, 11.9, 12.2, 13.7, 14.6, 13.7];
const SWAP_AT = 1.8; // seconds into step 6 when the split ring replaces the slip rings

export default {
  title: 'The generator: a motor run backwards',
  kind: '3d',
  params: {
    speed: { label: 'Turns per second', min: 0.2, max: 2, step: 0.05, value: 0.6, unit: '' },
    turns: { label: 'Turns of wire N', min: 50, max: 600, step: 50, value: 300, unit: '' },
    field: { label: 'Magnet strength B', min: 0.1, max: 0.5, step: 0.05, value: 0.3, unit: 'T' },
    dc: { label: 'Split ring (DC) in the last step', min: 0, max: 1, value: 0, step: 1, toggle: true },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'A generator is built like a motor',
      caption: 'A coil between the poles of a magnet. Instead of a battery: a handle to turn the coil, two slip rings and brushes to collect the current, and a bulb.',
      duration: DUR[0],
      camera: { pos: [3.0, 4.3, 6.2], target: [0.7, -0.15, 0.2] },
    },
    {
      title: 'Turn the handle: the bulb lights',
      caption: 'As the coil spins, its sides cut through the magnetic field and a current flows.',
      duration: DUR[1],
    },
    {
      title: 'Fleming’s right-hand rule',
      caption: 'Right hand: First finger = Field, thuMb = Motion of the wire, seCond finger = Current. AB moves up, so its current flows away from you.',
      duration: DUR[2],
      camera: { pos: [2.1, 1.7, 5.0], target: [0.35, 0.25, 0.3] },
    },
    {
      title: 'Biggest when flat, zero when upright',
      caption: 'Flat: the sides cut straight across the field, the voltage is biggest. Upright: they move along the field, the voltage is zero.',
      duration: DUR[3],
      camera: { pos: [2.6, 1.9, 5.9], target: [0.9, 0.0, 0.55] },
    },
    {
      title: 'It reverses every half turn: AC',
      caption: 'Each half turn the sides swap directions and the current reverses: alternating current. The slip rings keep each end of the coil joined to the same wire.',
      duration: DUR[4],
    },
    {
      title: 'A split ring gives DC: the dynamo',
      caption: 'With a split ring the connections swap every half turn, just as the current reverses, so the current in the bulb always flows the same way.',
      duration: DUR[5],
      camera: { pos: [2.6, 2.3, 6.0], target: [1.25, -0.05, 0.75] },
    },
    {
      title: 'Faster, stronger, more turns',
      caption: 'Each one raises the voltage. Mains electricity in India is 50 Hz: the current reverses 100 times a second.',
      duration: DUR[6],
      camera: { pos: [3.0, 4.3, 6.2], target: [0.7, -0.15, 0.2] },
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;
    const s = { angle: 0 };

    const rod = (a, b, r, mat) => {
      const A = new THREE.Vector3(...a);
      const Bv = new THREE.Vector3(...b);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(Bv), 16), mat);
      m.position.copy(A).add(Bv).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
      m.castShadow = m.receiveShadow = true;
      return m;
    };

    // ---------------------------------------------------------------- magnet and base
    const poleOutline = (side) => {
      const pts = [];
      const yEdge = 0.6;
      for (let i = 0; i <= 24; i++) {
        const y = yEdge - (2 * yEdge * i) / 24;
        pts.push([side * Math.sqrt(POLE_R * POLE_R - y * y), y]);
      }
      pts.push([side * 1.7, -yEdge], [side * 1.7, yEdge]);
      return pts;
    };
    const poleN = kit.extrude(poleOutline(-1), { depth: 1.4, bevel: 0.02, material: kit.mat.paint(0xd8443c) });
    const poleS = kit.extrude(poleOutline(1), { depth: 1.4, bevel: 0.02, material: kit.mat.paint(0x2f6fd6) });
    const base = kit.box([5.8, 0.1, 3.6], { radius: 0.025, material: kit.mat.plastic(0x3b4048) });
    base.position.set(0.95, BASE_TOP - 0.05, 0.75);
    ctx.add(poleN, poleS, base);
    for (const z of [-1.0]) {
      const post = kit.box([0.12, -BASE_TOP, 0.12], { material: kit.mat.darkSteel() });
      post.position.set(0, BASE_TOP / 2, z);
      ctx.add(post);
    }

    // ---------------------------------------------------------------- rotating armature: coil, axle, handle, rings
    const arm = kit.group();
    const axle = kit.cylinder({ radius: 0.045, height: 3.3, material: kit.mat.steel() });
    axle.rotation.x = Math.PI / 2;
    axle.position.z = -0.4;
    arm.add(axle);
    const copper = kit.mat.copper();
    const P = [[0.12, 0, 0.95], [W, 0, ZL], [W, 0, -ZL], [-W, 0, -ZL], [-W, 0, ZL], [-0.12, 0, 0.95]];
    const coilParts = [];
    for (let i = 0; i < P.length - 1; i++) coilParts.push(rod(P[i], P[i + 1], 0.032, copper));
    for (let i = 1; i < P.length - 1; i++) {
      const j = kit.sphere(0.032, copper);
      j.position.set(...P[i]);
      coilParts.push(j);
    }
    const sideAB = coilParts[1];
    const sideCD = coilParts[3];
    arm.add(...coilParts);
    const crossbar = kit.box([0.08, 0.08, 0.08], { radius: 0.015, material: kit.mat.plastic(0x2a3036) });
    crossbar.position.set(0, 0, -ZL);
    arm.add(crossbar);
    // handle at the back
    const crank = kit.box([0.5, 0.07, 0.05], { radius: 0.015, material: kit.mat.darkSteel() });
    crank.position.set(0.22, 0, -1.98);
    const knob = kit.cylinder({ radius: 0.05, height: 0.28, material: kit.mat.plastic(0x8a5a3a) });
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.44, 0, -2.14);
    arm.add(crank, knob);
    // slip rings (AC): ring 1 joined to A, ring 2 to D, on an insulating core
    const core = kit.cylinder({ radius: 0.1, height: 0.34, material: kit.mat.plastic(0x2a3036) });
    core.rotation.x = Math.PI / 2;
    core.position.z = 1.11;
    const ring1 = kit.cylinder({ radius: 0.17, height: 0.09, inner: 0.095, material: kit.mat.brass() });
    ring1.rotation.x = Math.PI / 2;
    ring1.position.z = RING1_Z;
    const ring2 = ring1.clone();
    ring2.position.z = RING2_Z;
    const slipSet = kit.group(ring1, ring2);
    // split ring (DC): half 1 joined to A (centred on local +x), half 2 to D
    const brassH1 = kit.mat.brass(), brassH2 = kit.mat.brass();
    const half1 = kit.extrude(kit.arcBand(0.11, 0.17, -78, 78), { depth: 0.26, material: brassH1 });
    const half2 = kit.extrude(kit.arcBand(0.11, 0.17, 102, 258), { depth: 0.26, material: brassH2 });
    half1.position.z = half2.position.z = COMM_Z;
    const splitSet = kit.group(half1, half2);
    arm.add(core, slipSet, splitSet);
    ctx.add(arm);

    // ---------------------------------------------------------------- brushes and leads to the bulb
    const carbon = kit.mat.plastic(0x30343a);
    const brush = (x, y, z) => {
      const b = kit.box([0.12, 0.12, 0.075], { radius: 0.015, material: carbon });
      b.position.set(x, y, z);
      return b;
    };
    const BULB = [1.05, BASE_TOP, 2.0];
    const bulbT1 = [BULB[0] + 0.1, BASE_TOP + 0.04, BULB[2] + 0.05];
    const bulbT2 = [BULB[0] - 0.1, BASE_TOP + 0.04, BULB[2] + 0.05];
    const red = kit.mat.plastic(0xc4392f), black = kit.mat.plastic(0x24272c);
    // AC set: brushes under the rings
    const b1 = brush(0, -0.235, RING1_Z), b2 = brush(0, -0.235, RING2_Z);
    const leadA1 = kit.pipe([[0.03, -0.29, RING1_Z], [0.15, -0.45, RING1_Z + 0.1], [0.55, BASE_TOP + 0.05, 1.5], [bulbT1[0] - 0.05, BASE_TOP + 0.05, bulbT1[2] - 0.15], bulbT1], { radius: 0.018, material: red });
    const leadA2 = kit.pipe([[-0.03, -0.29, RING2_Z], [-0.1, -0.45, RING2_Z + 0.1], [0.1, BASE_TOP + 0.04, 1.75], [bulbT2[0] - 0.15, BASE_TOP + 0.04, bulbT2[2] + 0.05], bulbT2], { radius: 0.018, material: black });
    const acSet = kit.group(b1, b2, leadA1, leadA2);
    // DC set: brushes either side of the split ring (right → bulb terminal 1)
    const bR = brush(0.24, 0, COMM_Z), bL = brush(-0.24, 0, COMM_Z);
    const leadD1 = kit.pipe([[0.3, 0, COMM_Z], [0.6, 0, COMM_Z], [0.62, -0.3, COMM_Z + 0.2], [0.65, BASE_TOP + 0.05, 1.55], [bulbT1[0] - 0.05, BASE_TOP + 0.05, bulbT1[2] - 0.15], bulbT1], { radius: 0.018, material: red });
    const leadD2 = kit.pipe([[-0.3, 0, COMM_Z], [-0.6, 0, COMM_Z], [-0.62, -0.3, COMM_Z + 0.2], [-0.4, BASE_TOP + 0.04, 1.8], [bulbT2[0] - 0.15, BASE_TOP + 0.04, bulbT2[2] + 0.05], bulbT2], { radius: 0.018, material: black });
    const dcSet = kit.group(bR, bL, leadD1, leadD2);
    ctx.add(acSet, dcSet);

    // ---------------------------------------------------------------- bulb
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
    for (const t of [bulbT1, bulbT2]) {
      const tm = kit.cylinder({ radius: 0.03, height: 0.05, material: kit.mat.brass() });
      tm.position.set(...t);
      ctx.add(tm);
    }

    // ---------------------------------------------------------------- oscilloscope showing the voltage
    const scope = kit.group();
    const sBody = kit.box([1.55, 1.05, 0.6], { radius: 0.05, material: kit.mat.plastic(0x4a5058) });
    sBody.position.y = 0.5;
    const cv = document.createElement('canvas');
    cv.width = 640;
    cv.height = 400;
    const g = cv.getContext('2d');
    const scTex = new THREE.CanvasTexture(cv);
    scTex.colorSpace = THREE.SRGBColorSpace;
    scTex.anisotropy = 8;
    scTex.generateMipmaps = false;
    scTex.minFilter = THREE.LinearFilter;
    const screenMat = new THREE.MeshBasicNodeMaterial({ map: scTex });
    screenMat.toneMapped = false;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.8), screenMat);
    screen.position.set(-0.08, 0.55, 0.312); // in front of the bezel (front face at 0.302)
    const bezel = kit.box([1.36, 0.88, 0.02], { radius: 0.02, material: kit.mat.plastic(0x1d2026) });
    bezel.position.set(-0.08, 0.55, 0.292);
    const knob1 = kit.cylinder({ radius: 0.04, height: 0.05, material: kit.mat.plastic(0x1d2026) });
    knob1.rotation.x = Math.PI / 2;
    knob1.position.set(0.68, 0.75, 0.31);
    const knob2 = knob1.clone();
    knob2.position.y = 0.55;
    scope.add(sBody, bezel, screen, knob1, knob2);
    scope.position.set(2.75, BASE_TOP, 0.75);
    scope.rotation.y = -0.12;
    ctx.add(scope);
    scope.updateMatrixWorld(true);
    const scopeIn = new THREE.Vector3(-0.55, 0.12, 0.31).applyMatrix4(scope.matrixWorld).toArray();
    const scopeIn2 = new THREE.Vector3(-0.42, 0.12, 0.31).applyMatrix4(scope.matrixWorld).toArray();
    ctx.add(kit.pipe([bulbT1, [bulbT1[0] + 0.3, BASE_TOP + 0.04, bulbT1[2] + 0.05], [scopeIn[0] - 0.2, BASE_TOP + 0.05, scopeIn[2] + 0.35], [scopeIn[0], scopeIn[1] - 0.05, scopeIn[2] + 0.06], scopeIn], { radius: 0.014, material: red }));
    ctx.add(kit.pipe([bulbT2, [bulbT2[0] + 0.1, BASE_TOP + 0.03, bulbT2[2] + 0.25], [scopeIn2[0] - 0.1, BASE_TOP + 0.04, scopeIn2[2] + 0.45], [scopeIn2[0], scopeIn2[1] - 0.05, scopeIn2[2] + 0.06], scopeIn2], { radius: 0.014, material: black }));
    s.drawScope = (fn, vmax, nowDot, title) => {
      g.fillStyle = '#0a1a12';
      g.fillRect(0, 0, 640, 400);
      g.strokeStyle = '#1f4632';
      g.lineWidth = 2;
      for (let i = 1; i < 10; i++) {
        g.beginPath();
        g.moveTo(i * 64, 0);
        g.lineTo(i * 64, 400);
        g.stroke();
      }
      for (let j = 1; j < 8; j++) {
        g.beginPath();
        g.moveTo(0, j * 50);
        g.lineTo(640, j * 50);
        g.stroke();
      }
      g.strokeStyle = '#2f6a4c';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 200);
      g.lineTo(640, 200);
      g.stroke();
      g.strokeStyle = '#7dffab';
      g.lineWidth = 10;
      g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i <= 320; i++) {
        const x = (i / 320) * 600;
        const v = Math.max(-1.05, Math.min(1.05, fn(i / 320) / vmax));
        const y = 200 - v * 170;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = '#d8ffe6';
      g.beginPath();
      g.arc(600, 200 - Math.max(-1.05, Math.min(1.05, nowDot / vmax)) * 170, 14, 0, Math.PI * 2);
      g.fill();
      g.font = "700 30px 'Inter Tight', system-ui, sans-serif";
      g.fillStyle = '#9fe8bb';
      g.textAlign = 'left';
      g.fillText(title, 16, 38);
      g.textAlign = 'right';
      g.fillText(`top: +${vmax} V`, 628, 38);
      g.fillText('time →', 628, 386);
      scTex.needsUpdate = true;
    };

    // ---------------------------------------------------------------- field lines (as in the motor scene)
    const lineMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true, depthWrite: false });
    const tipMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true });
    s.fieldLines = [];
    s.fieldMeshes = [];
    for (const y of [-0.4, 0.14, 0.42]) {
      for (const z of [-0.4, 0.4]) {
        const half = Math.sqrt(POLE_R * POLE_R - y * y);
        const m = ctx.add(rod([-half, y, z], [half, y, z], 0.006, lineMat));
        m.castShadow = false;
        s.fieldMeshes.push(m);
        s.fieldLines.push({ y, z, half, phase: s.fieldLines.length * 0.37 });
      }
    }
    const tips = new THREE.InstancedMesh(new THREE.ConeGeometry(0.024, 0.075, 16).rotateZ(-Math.PI / 2), tipMat, s.fieldLines.length);
    tips.frustumCulled = false;
    ctx.add(tips);

    // ---------------------------------------------------------------- arrows
    const iAB = kit.arrow({ color: theme.flow, thickness: 0.022 });
    const iCD = kit.arrow({ color: theme.flow, thickness: 0.022 });
    const vAB = kit.arrow({ color: theme.accent, thickness: 0.026 });
    const vCD = kit.arrow({ color: theme.accent, thickness: 0.026 });
    ctx.add(iAB, iCD, vAB, vCD);
    const HAND = [1.35, 1.05, 0.45];
    const palm = kit.sphere(0.06, kit.mat.plastic(0xd9b48f));
    palm.position.set(...HAND);
    const handB = kit.arrow({ color: theme.violet, thickness: 0.026 });
    const handV = kit.arrow({ color: theme.accent, thickness: 0.026 });
    const handI = kit.arrow({ color: theme.flow, thickness: 0.026 });
    ctx.add(palm, handB, handV, handI);

    // ---------------------------------------------------------------- labels
    s.labels = {
      n: ctx.label(poleN, 'N pole', { steps: [0], at: [-1.3, 0.6, 0.3], offset: [-60, -50], color: '#ff8a80' }),
      s: ctx.label(poleS, 'S pole', { steps: [0], at: [1.3, 0.6, 0.3], offset: [40, -60], color: '#82b1ff' }),
      coil: ctx.label(sideCD, 'Coil', { steps: [0], at: [0, -0.35, 0], offset: [-110, -70] }),
      rings: ctx.label(ring2, 'Slip rings', { steps: [0, 4], at: [0, 0, 0.17], offset: [-130, 10] }),
      brushes: ctx.label(b1, 'Brushes', { steps: [0], offset: [-120, 50] }),
      handle: ctx.label(knob, 'Handle', { steps: [0], offset: [-90, -60] }),
      bulb: ctx.label(glass, 'Bulb', { steps: [0, 1], offset: [-80, -60] }),
      scope: ctx.label(sBody, 'Oscilloscope: shows the voltage', { steps: [0, 3], at: [0, 0.5, 0], offset: [10, -90] }),
      cur: ctx.label(sideAB, 'Current', { steps: [1], at: [0, 0.3, 0], offset: [60, -50], color: theme.flow }),
      ab: ctx.label(sideAB, 'AB', { steps: [2], at: [0, 0.35, 0], offset: [40, 30], color: theme.accent }),
      hb: ctx.label([HAND[0] + 0.5, HAND[1], HAND[2]], 'First finger: Field', { steps: [2], offset: [50, -20], color: theme.violet }),
      hv: ctx.label([HAND[0], HAND[1] + 0.5, HAND[2]], 'thuMb: Motion', { steps: [2], offset: [-40, -40], color: theme.accent }),
      hi: ctx.label([HAND[0], HAND[1], HAND[2] - 0.5], 'seCond finger: Current', { steps: [2], offset: [60, -50], color: theme.flow }),
      hand: ctx.label(palm, 'Right hand', { steps: [2], offset: [-100, 30] }),
      pos: ctx.label(sideAB, 'Flat', { steps: [3], at: [0, 0.2, 0], offset: [70, -60], color: theme.accent }),
      ac: ctx.label(sBody, 'Alternating current (AC)', { steps: [4], at: [0, 0.5, 0], offset: [-40, -60], color: theme.ok }),
      split: ctx.label(half1, 'Split ring', { steps: [5], at: [0.14, 0.1, 0.13], offset: [-150, -50], color: theme.accent }),
      dcl: ctx.label(sBody, 'Direct current (DC): one way only', { steps: [5], at: [0, 0.5, 0], offset: [-60, -60], color: theme.ok }),
    };

    Object.assign(s, { arm, slipSet, splitSet, acSet, dcSet, half1, half2, brassH1, brassH2, ring1, ring2, iAB, iCD, vAB, vCD, palm, handB, handV, handI, HAND, filMat, haloMat, lineMat, tipMat, tips, sideAB, sideCD, knob });
    return s;
  },

  update(ctx, s, f) {
    const { kit, THREE, theme } = ctx;
    const step = f.step;
    const sec = f.t * DUR[step];
    const tech = f.params.tech >= 0.5;
    const omega = 2 * Math.PI * f.params.speed;
    const N = f.params.turns;
    const B = f.params.field;

    // ---- coil angle: still in step 1, held flat (φ = 0) in step 3, otherwise turning (cosmetic spin via f.dt)
    if (step === 0 || step === 2) {
      const rest = Math.round(s.angle / (Math.PI * 2)) * Math.PI * 2;
      s.angle += (rest - s.angle) * Math.min(1, 3 * f.dt);
    } else {
      s.angle += omega * (step === 1 ? kit.smooth(0, 1.5, sec) : 1) * f.dt;
    }
    const phi = s.angle;
    s.arm.rotation.z = phi;
    const turning = step === 0 || step === 2 ? 0 : step === 1 ? kit.smooth(0, 1.5, sec) : 1;

    // ---- which collector: slip rings (AC) or split ring (DC)
    const dc = step === 5 ? sec >= SWAP_AT : step === 6 ? f.params.dc >= 0.5 : false;
    s.slipSet.visible = s.acSet.visible = !dc;
    s.splitSet.visible = s.dcSet.visible = dc;

    // ---- EMF (volts). ε along A→B→C→D = N B A ω cos φ; the bulb sees ε (AC) or |ε| (DC).
    const e0 = N * B * AREA * omega * turning;
    const emfCoil = e0 * Math.cos(phi);
    const emfOut = dc ? Math.abs(emfCoil) : emfCoil;

    // ---- bulb: brightness ∝ power ∝ ε²
    const glow = Math.min(1.6, Math.pow(emfOut / 1.0, 2));
    s.filMat.emissiveIntensity = 4 * glow;
    s.filMat.color.setRGB(0.3 + 0.7 * Math.min(glow, 1), 0.25 + 0.5 * Math.min(glow, 1), 0.15 + 0.2 * Math.min(glow, 1));
    s.haloMat.opacity = 0.35 * Math.min(glow, 1);

    // ---- oscilloscope trace: the last SCOPE_WIN seconds, at the current speed (all at φ_now − ω·age)
    const vmax = [0.5, 1, 2, 5, 10, 20].find((v) => v >= e0 * 1.15 + 1e-6) ?? 20;
    const swapAge = step === 5 ? sec - SWAP_AT : -1; // older samples than this were taken with the slip rings
    const sample = (u) => {
      const age = (1 - u) * SCOPE_WIN;
      const ec = e0 * Math.cos(phi - omega * age * turning);
      const isDC = step === 5 ? swapAge >= 0 && age <= swapAge : dc;
      return isDC ? Math.abs(ec) : ec;
    };
    s.drawScope(step === 0 ? () => 0 : sample, vmax, step === 0 ? 0 : emfOut, dc ? 'voltage (DC)' : 'voltage');

    // ---- current arrows along the sides (direction from the sign of ε; length from its size)
    const k = Math.abs(Math.cos(phi)) * turning;
    const iDirAB = emfCoil >= 0 ? -1 : 1; // AB: away from the viewer when ε > 0
    const out = 0.11;
    const [ox, oy] = [(W + out) * Math.cos(phi), (W + out) * Math.sin(phi)];
    const showI = f.visible([1, 2, 4]) * kit.smooth(0.05, 0.2, k);
    s.iAB.set([ox, oy, -iDirAB * 0.25 * k], [0, 0, iDirAB], Math.max(0.5 * k, 0.001)).opacity = showI;
    s.iCD.set([-ox, -oy, iDirAB * 0.25 * k], [0, 0, -iDirAB], Math.max(0.5 * k, 0.001)).opacity = showI;

    // ---- motion arrows on the sides (velocity is tangential: anticlockwise from the front)
    const showV = f.visible([2, 3]);
    const ab = [W * Math.cos(phi), W * Math.sin(phi), 0.3];
    const tan = [-Math.sin(phi), Math.cos(phi), 0];
    s.vAB.set([ab[0] + tan[0] * 0.05, ab[1] + tan[1] * 0.05, 0.3], tan, 0.42).opacity = showV;
    s.vCD.set([-ab[0] - tan[0] * 0.05, -ab[1] - tan[1] * 0.05, 0.3], [-tan[0], -tan[1], 0], 0.42).opacity = showV;

    // ---- right-hand rule symbol (field +X, motion +Y, current −Z for AB at φ = 0)
    const showHand = f.visible([2]);
    const H = s.HAND;
    s.handB.set(H, [1, 0, 0], 0.5).opacity = showHand;
    s.handV.set(H, [0, 1, 0], 0.5).opacity = showHand;
    s.handI.set(H, [0, 0, -1], 0.5).opacity = showHand;
    s.palm.visible = showHand > 0.05;

    // ---- field lines: in steps 2–4
    const showB = f.visible([1, 2, 3]) * f.track([0, 1, 1, 0.6, 0.6, 0.6, 0.6]);
    s.lineMat.opacity = 0.55 * showB;
    s.tipMat.opacity = showB;
    s.tips.visible = showB > 0.01;
    for (const m of s.fieldMeshes) m.visible = s.tips.visible;
    if (s.tips.visible) {
      const M = new THREE.Matrix4(), at = new THREE.Vector3(), still = new THREE.Quaternion(), size = new THREE.Vector3();
      s.fieldLines.forEach((l, i) => {
        const u = (f.time * 0.16 + l.phase) % 1;
        s.tips.setMatrixAt(i, M.compose(at.set((2 * u - 1) * l.half, l.y, l.z), still, size.setScalar(Math.max(kit.smooth(0, 0.12, Math.min(u, 1 - u)), 0.001))));
      });
      s.tips.instanceMatrix.needsUpdate = true;
    }

    // ---- step 4 label: flat or upright right now
    const c = Math.abs(Math.cos(phi));
    s.labels.pos.text = c > 0.8 ? 'Flat: cutting across the field, biggest voltage' : c < 0.3 ? 'Upright: moving along the field, zero voltage' : '…';
    s.labels.pos.opacity = c > 0.8 || c < 0.3 ? 1 : 0;

    // ---- split ring halves glow on the + brush in step 6
    s.brassH1.emissive.set(theme.accent);
    s.brassH2.emissive.set(theme.accent);
    const feed = step === 5 && dc ? 1 : 0;
    s.brassH1.emissiveIntensity = 0.6 * feed * (Math.cos(phi) > 0.1 ? 1 : 0);
    s.brassH2.emissiveIntensity = 0.6 * feed * (Math.cos(phi) < -0.1 ? 1 : 0);
    if (step === 5 && sec > 1.0 && sec < 3.5) ctx.highlight([s.half1, s.half2]);
    if (step === 4) ctx.highlight([s.ring1, s.ring2]);
    if (step === 0) ctx.highlight([s.knob]);

    // ---- HUD
    if (s.hudStep !== step || s.hudTech !== tech) {
      ctx.hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 3) {
      ctx.hud.math('f', '\\varepsilon = N B A \\omega \\sin\\theta');
      ctx.hud.value('e0', 'Peak voltage $\\varepsilon_0 = NBA\\omega$', e0, 'V', 2);
      ctx.hud.value('e', 'Voltage now', emfOut, 'V', 2);
      ctx.hud.value('fr', 'Frequency $f$', f.params.speed, 'Hz', 2);
      ctx.hud.note('v', `N = ${N}, B = ${B.toFixed(2)} T, A = ${(AREA * 1e4).toFixed(1)} cm²`);
    } else if (step === 6) {
      ctx.hud.note('n', 'Slowed down: a real generator turns much faster');
    }
  },
};
