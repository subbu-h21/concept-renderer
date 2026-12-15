// DC motor and Fleming's left-hand rule (Class 12, moving charges and magnetism)
//
// Coordinates: magnetic field B points along +X (N pole on the left, S pole on
// the right). The axle runs along Z (toward the camera); the split-ring
// commutator and brushes are at the front (+Z).
// Coil angle φ: 0 = coil plane horizontal with side AB on the right.
// The right-hand brush is fed from the + terminal, so whichever side is on the
// right carries current away from the viewer (−Z) and the left side carries it
// toward the viewer (+Z).  F = I L × B  ⇒  right side pushed DOWN, left side UP
// ⇒ the coil turns CLOCKWISE as seen from the commutator end (φ decreasing).
// The moving balls are ELECTRONS (e⁻), so they go the other way to the current I: out of the − terminal, in at the
// left brush, round the coil, out at the right brush, back to +. The blue arrows show I, which Fleming's rule uses.
// To keep it uncluttered, each step shows only its own subject: electrons in steps 2 and 5, current arrows on the coil
// in step 3, field lines in steps 2 to 4.

const W = 0.5; // half-width of the coil (distance of each long side from the axle)
const ZL = 0.65; // long sides run from z = −ZL to +ZL
const POLE_R = 0.85; // radius of the concave pole faces
const COMM_Z = 1.1; // commutator centre
const RING_R = 0.14; // electrons cross the front face of the commutator at this radius
const RING_Z = COMM_Z + 0.13;
const OMEGA = 0.6; // display rotation speed, rad/s (slowed down for teaching)
const B_T = 0.4; // tesla (for the HUD numbers)
const E_R = 0.044; // electron: radius on screen
const E_GAP = 0.4; // distance between electrons
const E_COL = '#7dffb0';
const L_M = 0.05; // metres, length of one long side (for the HUD numbers)
const DUR = [16.4, 14.1, 13.4, 11.8, 13.6]; // step lengths = narration clips

export default {
  title: 'DC motor and Fleming’s left-hand rule',
  kind: '3d',
  params: {
    current: { label: 'Current I', min: 1, max: 5, step: 0.1, value: 3, unit: 'A' },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Parts of a DC motor',
      caption: 'A rectangular coil (armature) on an axle sits between the N and S poles of a magnet. A split-ring commutator and two carbon brushes connect it to a battery.',
      duration: DUR[0],
      camera: { pos: [3.3, 2.3, 5.4], target: [0.05, -0.05, 0.35] },
    },
    {
      title: 'Field from N to S, current through the coil',
      caption: 'The magnetic field B runs straight across the gap from N to S. Current I (blue arrow) is drawn from + to −. It is carried by electrons (e⁻), which really move the other way: from −, through the left brush, round the coil, out through the right brush, to +.',
      duration: DUR[1],
      camera: { pos: [1.6, 1.9, 5.2], target: [0, -0.05, 0.2] },
    },
    {
      title: 'Force on each side: F = BIL (left-hand rule)',
      caption: 'Each long side is a current-carrying wire at right angles to B, so it feels F = BIL. Fleming’s left-hand rule: First finger = Field, seCond finger = Current, thuMb = Motion. AB is pushed down, CD is pushed up.',
      duration: DUR[2],
      camera: { pos: [1.2, 1.7, 5.4], target: [-0.15, 0.15, 0.2] },
    },
    {
      title: 'Opposite forces make a torque',
      caption: 'Two equal, opposite forces along different lines form a couple, so the coil turns (clockwise from the front). The forces stay vertical; the turning effect is largest when the coil is horizontal and zero when it is vertical.',
      duration: DUR[3],
      camera: { pos: [0.6, 1.3, 5.3], target: [0, 0, 0.2] },
    },
    {
      title: 'The commutator reverses the current every half turn',
      caption: 'Each half-ring turns with its side of the coil. When the coil passes vertical, the halves swap brushes, so the electrons in the coil turn back, and the side now on the right again carries current away from you. The force on the right is always down, and the coil keeps turning the same way.',
      duration: DUR[4],
      camera: { pos: [1.5, 1.05, 3.6], target: [0, 0.0, 0.95] },
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;
    const deg = kit.deg;
    const s = { coilDist: 0, extDist: 0 };

    const rod = (a, b, r, mat) => {
      const A = new THREE.Vector3(...a);
      const Bv = new THREE.Vector3(...b);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(Bv), 16), mat);
      m.position.copy(A).add(Bv).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
      m.castShadow = m.receiveShadow = true;
      return m;
    };

    // ---------------------------------------------------------------- magnet
    const poleOutline = (side) => {
      const pts = [];
      const yEdge = 0.6;
      const n = 24;
      for (let i = 0; i <= n; i++) {
        const y = yEdge - (2 * yEdge * i) / n;
        pts.push([side * Math.sqrt(POLE_R * POLE_R - y * y), y]);
      }
      pts.push([side * 1.7, -yEdge], [side * 1.7, yEdge]);
      return pts;
    };
    const poleN = kit.extrude(poleOutline(-1), { depth: 1.4, bevel: 0.02, material: kit.mat.paint(0xd8443c) });
    const poleS = kit.extrude(poleOutline(1), { depth: 1.4, bevel: 0.02, material: kit.mat.paint(0x2f6fd6) });
    const base = kit.box([3.6, 0.1, 1.7], { radius: 0.02, material: kit.mat.castIron() });
    base.position.set(0, -0.66, 0);
    ctx.add(poleN, poleS, base);

    // bearing posts holding the axle
    const postB = kit.box([0.12, 0.62, 0.12], { material: kit.mat.darkSteel() });
    postB.position.set(0, -0.31, -1.0);
    ctx.add(postB);

    // ---------------------------------------------------------------- rotating armature
    const arm = kit.group();
    const axle = kit.cylinder({ radius: 0.045, height: 2.3, material: kit.mat.steel() });
    axle.rotation.x = Math.PI / 2;
    axle.position.z = 0.1;
    arm.add(axle);

    // coil: AB is the long side at local +x, CD at local −x
    const copper = kit.mat.copper();
    const P = [
      [0.15, 0, COMM_Z - 0.13],
      [W, 0, ZL],
      [W, 0, -ZL],
      [-W, 0, -ZL],
      [-W, 0, ZL],
      [-0.15, 0, COMM_Z - 0.13],
    ];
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
    // insulating cross-bar fixing the coil's back end to the axle
    const bar = kit.box([0.08, 0.08, 0.08], { radius: 0.015, material: kit.mat.plastic(0x2a3036) });
    bar.position.set(0, 0, -ZL);
    arm.add(bar);

    // split-ring commutator: half 1 (wired to AB) centred on local +x, half 2 (wired to CD) on −x
    const brass1 = kit.mat.brass();
    const brass2 = kit.mat.brass();
    const half1 = kit.extrude(kit.arcBand(0.11, 0.17, -78, 78), { depth: 0.24, material: brass1 });
    const half2 = kit.extrude(kit.arcBand(0.11, 0.17, 102, 258), { depth: 0.24, material: brass2 });
    half1.position.z = half2.position.z = COMM_Z;
    const commCore = kit.cylinder({ radius: 0.1, height: 0.26, material: kit.mat.plastic(0x2a3036) });
    commCore.rotation.x = Math.PI / 2;
    commCore.position.z = COMM_Z;
    arm.add(half1, half2, commCore);
    ctx.add(arm);

    // ---------------------------------------------------------------- brushes, leads, battery (fixed)
    const carbon = kit.mat.plastic(0x30343a);
    const brushR = kit.box([0.14, 0.09, 0.12], { radius: 0.015, material: carbon });
    const brushL = kit.box([0.14, 0.09, 0.12], { radius: 0.015, material: carbon });
    brushR.position.set(0.17 + 0.07, 0, COMM_Z);
    brushL.position.set(-0.17 - 0.07, 0, COMM_Z);
    ctx.add(brushR, brushL);

    const BAT_Y = -0.5;
    const BAT_Z = 1.6;
    const battery = kit.cylinder({ radius: 0.13, height: 0.56, material: kit.mat.paint(0x2b2f36) });
    battery.rotation.z = Math.PI / 2;
    battery.position.set(0, BAT_Y, BAT_Z);
    const plusCap = kit.cylinder({ radius: 0.135, height: 0.14, material: kit.mat.paint(0xd8443c) });
    plusCap.rotation.z = Math.PI / 2;
    plusCap.position.set(0.22, BAT_Y, BAT_Z);
    const nub = kit.cylinder({ radius: 0.05, height: 0.06, material: kit.mat.steel() });
    nub.rotation.z = Math.PI / 2;
    nub.position.set(0.31, BAT_Y, BAT_Z);
    ctx.add(battery, plusCap, nub);

    // leads drawn from each brush to the battery
    const leadPtsR = [[0.31, 0, COMM_Z], [0.62, 0, COMM_Z], [0.62, BAT_Y, BAT_Z - 0.05], [0.62, BAT_Y, BAT_Z], [0.34, BAT_Y, BAT_Z]];
    const leadPtsL = [[-0.31, 0, COMM_Z], [-0.62, 0, COMM_Z], [-0.62, BAT_Y, BAT_Z - 0.05], [-0.62, BAT_Y, BAT_Z], [-0.28, BAT_Y, BAT_Z]];
    const wireMat = kit.mat.plastic(0x8a929c);
    for (const pts of [leadPtsR, leadPtsL]) for (let i = 0; i < pts.length - 1; i++) ctx.add(rod(pts[i], pts[i + 1], 0.02, wireMat));

    // ---------------------------------------------------------------- electrons: little balls marked e⁻, always facing the camera
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g2 = cv.getContext('2d');
    const shade = g2.createRadialGradient(95, 85, 10, 128, 128, 126);
    shade.addColorStop(0, '#e2ffee');
    shade.addColorStop(0.5, E_COL);
    shade.addColorStop(1, '#2fb873');
    g2.fillStyle = shade;
    g2.beginPath();
    g2.arc(128, 128, 125, 0, Math.PI * 2);
    g2.fill();
    g2.fillStyle = '#06281a';
    g2.font = "800 230px 'Inter Tight', system-ui, sans-serif";
    g2.textAlign = 'center';
    g2.textBaseline = 'alphabetic';
    g2.fillText('e', 102, 192);
    g2.fillRect(164, 62, 74, 30); // the minus sign, as a thick bar so it reads from the back row
    const eTex = new THREE.CanvasTexture(cv);
    eTex.colorSpace = THREE.SRGBColorSpace;
    eTex.anisotropy = 8;
    const eMat = new THREE.MeshBasicNodeMaterial({ map: eTex, transparent: true, alphaTest: 0.4 });
    const electrons = new THREE.InstancedMesh(new THREE.PlaneGeometry(2 * E_R, 2 * E_R), eMat, 90);
    electrons.frustumCulled = false;
    ctx.add(electrons);

    // routes, as [point, distance along] lists
    const route = (pts) => {
      const d = [0];
      for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
      return { pts, d, len: d[d.length - 1] };
    };
    // from where the ring touches the brush, over the front of the brush, down the lead to the battery
    const overBrush = (side) => [[side * RING_R, 0, RING_Z], [side * 0.24, 0, RING_Z - 0.02], [side * 0.36, 0, COMM_Z]];
    s.routes = { right: route([...overBrush(1), ...leadPtsR.slice(1)]), left: route([...overBrush(-1), ...leadPtsL.slice(1)]), coil: route(P) };

    // current arrows: up the + lead, and along each long side of the coil
    const iLead = kit.arrow({ color: theme.flow, thickness: 0.026 });
    const iAB = kit.arrow({ color: theme.flow, thickness: 0.022 });
    const iCD = kit.arrow({ color: theme.flow, thickness: 0.022 });
    ctx.add(iLead, iAB, iCD);

    // ---------------------------------------------------------------- magnetic field: a few thin lines, N → S, with small arrowheads
    const lineMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true, depthWrite: false });
    const tipMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true });
    const fieldLines = [];
    for (const y of [-0.4, 0.14, 0.42]) {
      for (const z of [-0.4, 0.4]) {
        const half = Math.sqrt(POLE_R * POLE_R - y * y);
        ctx.add(rod([-half, y, z], [half, y, z], 0.006, lineMat)).castShadow = false;
        fieldLines.push({ y, z, half, phase: fieldLines.length * 0.37 });
      }
    }
    const tips = new THREE.InstancedMesh(new THREE.ConeGeometry(0.024, 0.075, 16).rotateZ(-Math.PI / 2), tipMat, fieldLines.length);
    tips.frustumCulled = false;
    ctx.add(tips);

    // ---------------------------------------------------------------- annotations
    const fAB = kit.arrow({ color: theme.force, thickness: 0.03 });
    const fCD = kit.arrow({ color: theme.force, thickness: 0.03 });
    ctx.add(fAB, fCD);

    // Fleming's left-hand-rule symbol above the N pole, for side CD
    const HAND = [-1.25, 1.05, 0.35];
    const palm = kit.sphere(0.06, kit.mat.plastic(0xd9b48f));
    palm.position.set(...HAND);
    const handB = kit.arrow({ color: theme.violet, thickness: 0.026 });
    const handI = kit.arrow({ color: theme.flow, thickness: 0.026 });
    const handF = kit.arrow({ color: theme.force, thickness: 0.026 });
    ctx.add(palm, handB, handI, handF);

    // rotation indicator (clockwise seen from the front), arc above the coil
    const ARC_R = 0.78;
    const ARC_Z = 0.85;
    const rotArc = kit.pipe(
      Array.from({ length: 13 }, (_, i) => {
        const a = deg(122 - i * 5);
        return [Math.cos(a) * ARC_R, Math.sin(a) * ARC_R, ARC_Z];
      }),
      { radius: 0.02, material: kit.mat.glow(theme.accent, 1) },
    );
    const rotHead = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 20), kit.mat.glow(theme.accent, 1));
    const headA = deg(122 - 12 * 5 - 4);
    rotHead.position.set(Math.cos(headA) * ARC_R, Math.sin(headA) * ARC_R, ARC_Z);
    rotHead.rotation.z = headA - Math.PI;
    ctx.add(rotArc, rotHead);

    // ---------------------------------------------------------------- labels
    s.labels = {
      n: ctx.label(poleN, 'N pole', { steps: [0, 1], at: [-1.3, 0.6, 0.3], offset: [-60, -50], color: '#ff8a80' }),
      s: ctx.label(poleS, 'S pole', { steps: [0, 1], at: [1.3, 0.6, 0.3], offset: [60, -50], color: '#82b1ff' }),
      coil: ctx.label(sideCD, 'Armature coil', { steps: [0], at: [0, -0.35, 0], offset: [-120, -60] }),
      axle: ctx.label(axle, 'Axle', { steps: [0], at: [0, 0.4, 0], offset: [40, -170] }),
      comm: ctx.label([0, 0.17, COMM_Z], 'Split-ring commutator', { steps: [0, 4], offset: [-40, -95] }),
      brush: ctx.label(brushR, 'Carbon brushes', { steps: [0], at: [0.05, 0, 0.05], offset: [130, -20] }),
      battery: ctx.label(battery, 'Battery (+ on the right)', { steps: [0], at: [0, -0.13, 0], offset: [140, 40] }),
      ab: ctx.label(sideAB, 'AB', { steps: [2, 3, 4], at: [0, 0.35, 0], offset: [40, 30], color: theme.accent }),
      cd: ctx.label(sideCD, 'CD', { steps: [2, 3, 4], at: [0, 0.35, 0], offset: [-40, 30], color: theme.accent }),
      field: ctx.label([0, 0.42, -0.4], 'B: N → S', { steps: [1], offset: [-20, -90], color: theme.violet }),
      cur: ctx.label([0.78, -0.2, 1.32], 'Current I: + to −', { steps: [1], offset: [80, 10], color: theme.flow }),
      els: ctx.label([-0.62, -0.28, 1.36], 'Electrons e⁻: − to +', { steps: [1], offset: [-70, 30], color: E_COL }),
      fab: ctx.label(sideAB, 'F = BIL (down)', { steps: [2], at: [0, -0.15, 0], offset: [110, 60], color: theme.force }),
      fcd: ctx.label(sideCD, 'F = BIL (up)', { steps: [2], at: [0, 0.2, 0], offset: [-30, -110], color: theme.force }),
      hb: ctx.label([HAND[0] + 0.5, HAND[1], HAND[2]], 'First finger: Field B', { steps: [2], offset: [70, -40], color: theme.violet }),
      hi: ctx.label([HAND[0], HAND[1], HAND[2] + 0.5], 'seCond finger: Current I', { steps: [2], offset: [-80, 50], color: theme.flow }),
      hf: ctx.label([HAND[0], HAND[1] + 0.5, HAND[2]], 'thuMb: Force F', { steps: [2], offset: [-60, -30], color: theme.force }),
      hand: ctx.label(palm, 'Left hand (for CD)', { steps: [2], offset: [-140, 10] }),
      plus: ctx.label(brushR, '+ brush', { steps: [4], at: [0.05, -0.05, 0.05], offset: [90, 50], color: theme.accent }),
      minus: ctx.label(brushL, '− brush', { steps: [4], at: [-0.05, -0.05, 0.05], offset: [-90, 50] }),
    };

    Object.assign(s, { arm, half1, half2, brass1, brass2, electrons, eMat, iLead, iAB, iCD, lineMat, tipMat, tips, fieldLines, fAB, fCD, palm, handB, handI, handF, HAND, rotArc, rotHead, sideAB, sideCD, brushR, brushL });
    return s;
  },

  update(ctx, s, f) {
    const { kit, theme } = ctx;
    const I = f.params.current;

    // ---- coil angle: held horizontal in steps 0–2 (eased back to it), turning clockwise from step 3.
    // Accumulated with f.dt (cosmetic spin) so it can start gently and keep turning after the step's narration ends.
    const sec = f.t * DUR[f.step];
    s.angle = s.angle ?? 0;
    if (f.step < 3) {
      const rest = Math.round(s.angle / (Math.PI * 2)) * Math.PI * 2;
      s.angle += (rest - s.angle) * Math.min(1, 3 * f.dt);
    } else {
      s.angle += OMEGA * (f.step === 3 ? kit.smooth(0, 2, sec) : 1) * f.dt;
    }
    const phi = -s.angle;
    s.arm.rotation.z = phi;

    // ---- current: the right brush feeds whichever half-ring is on the right.
    // Near the vertical position the brushes sit on the gaps and I → 0.
    const c = Math.cos(phi);
    const cur = Math.sign(c || 1) * kit.smooth(0.07, 0.2, Math.abs(c)); // +1: AB on the right, current A→B (away from viewer)
    const showE = f.visible([1, 4]); // electrons
    const vel = 0.55 * (0.5 + I / 6);
    s.coilDist += vel * cur * f.dt;
    s.extDist += vel * Math.abs(cur) * f.dt;
    s.electrons.visible = showE > 0.01;
    s.eMat.opacity = showE;
    if (s.electrons.visible) {
      const { THREE } = ctx;
      const M = new THREE.Matrix4(), p = new THREE.Vector3(), toCam = new THREE.Vector3(), size = new THREE.Vector3();
      let n = 0;
      const put = (x, y, z, k) => {
        if (k < 0.03 || n >= 90) return;
        p.set(x, y, z);
        toCam.copy(ctx.camera.position).sub(p).normalize();
        p.addScaledVector(toCam, 0.11); // just in front of the wire, not buried in it
        s.electrons.setMatrixAt(n++, M.compose(p, ctx.camera.quaternion, size.setScalar(k)));
      };
      const along = ({ pts, d }, x) => {
        let i = 1;
        while (i < d.length - 1 && d[i] < x) i++;
        const k = (x - d[i - 1]) / (d[i] - d[i - 1]);
        return pts[i].map((v, j) => kit.lerp(pts[i - 1][j], v, k));
      };
      const ends = (x, a, b) => kit.smooth(0, 0.07, Math.min(x - a, b - x)); // shrink in and out at the ends of a route
      const first = (offset, from) => from + ((((offset - from) % E_GAP) + E_GAP) % E_GAP);

      // battery leads, brushes, and across the face of the commutator to where the coil wire is fixed
      const tilt = Math.atan(Math.tan(phi)); // how far the half-ring on each brush has turned from the brush, ±90°
      const arc = Math.abs(tilt) * RING_R;
      for (const [name, side, dir] of [['right', 1, 1], ['left', -1, -1]]) {
        const r = s.routes[name];
        for (let x = first(dir * s.extDist, -arc); x < r.len; x += E_GAP) {
          const k = ends(x, -arc, r.len);
          if (x >= 0) put(...along(r, x), k);
          else {
            const a = Math.sign(tilt) * (-x / RING_R) + (side > 0 ? 0 : Math.PI);
            put(Math.cos(a) * RING_R, Math.sin(a) * RING_R, RING_Z, k * Math.abs(cur));
          }
        }
      }
      // round the coil (which turns)
      const cs = Math.cos(phi), sn = Math.sin(phi);
      for (let x = first(-s.coilDist, 0); x < s.routes.coil.len; x += E_GAP) {
        const [px, py, pz] = along(s.routes.coil, x);
        put(px * cs - py * sn, px * sn + py * cs, pz, ends(x, 0, s.routes.coil.len));
      }
      s.electrons.count = n;
      s.electrons.instanceMatrix.needsUpdate = true;
    }

    // ---- current arrows (conventional current: + to −)
    const out = 0.11; // beside the wire, on the outside of the coil
    const [ox, oy] = [(W + out) * Math.cos(phi), (W + out) * Math.sin(phi)];
    const iDir = cur >= 0 ? -1 : 1; // along AB: away from the viewer when AB is on the right
    const iOn = f.visible([2]);
    s.iAB.set([ox, oy, -iDir * 0.25], [0, 0, iDir], 0.5).opacity = iOn;
    s.iCD.set([-ox, -oy, iDir * 0.25], [0, 0, -iDir], 0.5).opacity = iOn;
    s.iLead.set([0.76, -0.4, 1.5], [0, 0.4, -0.32], 0.46).opacity = f.visible([1]);

    // ---- magnetic field lines: faint once the forces are the subject, gone for the commutator
    const showB = f.visible([1, 2, 3]) * f.track([1, 1, 0.6, 0.45, 0.45]);
    s.lineMat.opacity = 0.55 * showB;
    s.tipMat.opacity = showB;
    s.lineMat.visible = s.tips.visible = showB > 0.01;
    if (s.tips.visible) {
      const M = new ctx.THREE.Matrix4(), at = new ctx.THREE.Vector3(), still = new ctx.THREE.Quaternion(), size = new ctx.THREE.Vector3();
      s.fieldLines.forEach((l, i) => {
        const u = (f.time * 0.16 + l.phase) % 1; // drifts slowly from N to S
        s.tips.setMatrixAt(i, M.compose(at.set((2 * u - 1) * l.half, l.y, l.z), still, size.setScalar(Math.max(kit.smooth(0, 0.12, Math.min(u, 1 - u)), 0.001))));
      });
      s.tips.instanceMatrix.needsUpdate = true;
    }

    // ---- forces F = BIL on the long sides (always vertical; scale with I and with the current reaching the coil)
    const fLen = Math.max(0.09 * I * Math.abs(cur), 0.0001);
    const showF = f.visible([2, 3, 4]) * (Math.abs(cur) > 0.05 ? 1 : 0);
    const ab = [W * Math.cos(phi), W * Math.sin(phi), 0.0];
    const cd = [-ab[0], -ab[1], 0.0];
    // the side on the right is pushed down, the side on the left up
    const dirAB = cur >= 0 ? -1 : 1;
    s.fAB.set([ab[0], ab[1] + dirAB * 0.04, ab[2]], [0, dirAB, 0], fLen).opacity = showF;
    s.fCD.set([cd[0], cd[1] - dirAB * 0.04, cd[2]], [0, -dirAB, 0], fLen).opacity = showF;

    // ---- Fleming's left-hand rule symbol (for CD in the horizontal position: B +x, I +z, F +y)
    const showHand = f.visible([2]);
    const H = s.HAND;
    s.handB.set(H, [1, 0, 0], 0.5).opacity = showHand;
    s.handI.set(H, [0, 0, 1], 0.5).opacity = showHand;
    s.handF.set(H, [0, 1, 0], 0.5).opacity = showHand;
    s.palm.visible = showHand > 0.05;

    // ---- rotation indicator
    const showRot = f.visible([3, 4]);
    s.rotArc.visible = s.rotHead.visible = showRot > 0.3;

    // ---- commutator: the half-ring touching the + brush glows
    const feed = f.visible([4]);
    const onPlus1 = cur > 0.05 ? 1 : 0;
    const onPlus2 = cur < -0.05 ? 1 : 0;
    s.brass1.emissive.set(theme.accent);
    s.brass2.emissive.set(theme.accent);
    s.brass1.emissiveIntensity = 0.7 * feed * onPlus1;
    s.brass2.emissiveIntensity = 0.7 * feed * onPlus2;

    if (f.step === 2) ctx.highlight([s.sideAB, s.sideCD]);
    if (f.step === 4) ctx.highlight([s.half1, s.half2]);

    // ---- HUD
    const F = B_T * I * L_M;
    const sinT = Math.abs(c);
    const tech = f.params.tech >= 0.5;
    if (s.hudStep !== f.step || s.hudTech !== tech) {
      ctx.hud.clear();
      s.hudStep = f.step;
      s.hudTech = tech;
    }
    if (!tech && f.step === 2) {
      ctx.hud.note('n', 'More current: a bigger push on each side');
    } else if (!tech && f.step === 3) {
      ctx.hud.note('n', 'Strongest turning when the coil is flat, none when it is upright');
    } else if (f.step === 2) {
      ctx.hud.math('f', 'F = B\\,I\\,L');
      ctx.hud.value('F', 'Force on each side $F$', F * 1000, 'mN', 0);
      ctx.hud.note('vals', `B = ${B_T} T, L = ${L_M * 100} cm, I = ${I.toFixed(1)} A`);
    } else if (f.step === 3) {
      ctx.hud.math('t', '\\tau = F\\,b\\,\\sin\\theta = B\\,I\\,A\\,\\sin\\theta');
      ctx.hud.value('sin', '$\\sin\\theta$ (θ: coil normal to B)', sinT, '', 2);
      ctx.hud.value('tau', 'Torque $\\tau$ / maximum', sinT * Math.abs(cur), '', 2);
    } else if (f.step === 4) {
      const txt = Math.abs(cur) < 0.05
        ? 'Coil vertical: brushes on the gaps, I = 0. It coasts past.'
        : cur > 0 ? 'AB on the right: current A → B (away from you)' : 'CD on the right: current D → C (away from you)';
      ctx.hud.note('dir', txt);
      ctx.hud.note('e', 'The electrons (e⁻) go the opposite way to the current');
    }
  },
};
