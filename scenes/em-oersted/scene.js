// Oersted's experiment: a current makes a magnetic field (Class 10 / Class 12).
//
// Scale: 1 unit = 2 cm. A copper rod stands vertically through a horizontal card at the origin (card top at y = 0.02).
// North is −Z (away from the default camera). The Earth's horizontal field, 40 µT, points north.
// Current up the rod (+Y) makes a field B = µ0 I / (2π r) going round it, anticlockwise seen from above:
// at a point (x, z) its direction is (z, 0, −x) / r. Every compass needle and iron filing lines up with the SUM of the
// wire's field and the Earth's field, so close to the wire they go round in circles and further out they lean north.
// The battery's + terminal feeds the switch and the bottom of the rod, so the current flows up; turning the battery
// round (step 5) makes it flow down.
// Needles swing with a damped oscillation after each change of current; all of it is a function of the time into the
// step (f.t × the step's duration), so any step can be shown on its own.

const UNIT_M = 0.02; // metres per unit
const BE = 40e-6; // Earth's horizontal field, tesla
const R_IN = 0.5; // inner compass ring radius (1.0 cm)
const R_OUT = 1.05; // outer compass ring (2.1 cm)
const CARD = 1.3; // half-size of the card
const ROD_TOP = 1.36;
const BASE_Y = -0.94; // top of the base board
const BAT = [2.15, BASE_Y, -0.3]; // battery centre on the base
const DUR = [16.5, 8.6, 13.3, 11.5, 13.6, 11.5];
// current through the rod during each step: [seconds into the step, +1 up / 0 off / −1 down]
const EVENTS = [
  [[0, 0]],
  [[0, 0], [0.9, 1]],
  [[0, 1]],
  [[0, 1]],
  [[0, 1], [1.3, 0], [3.5, -1]],
  [[0, -1]],
];

export default {
  title: 'A current makes a magnetic field',
  kind: '3d',
  params: {
    current: { label: 'Current I', min: 0, max: 20, step: 0.5, value: 10, unit: 'A' },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Oersted’s experiment',
      caption: 'A copper wire goes straight down through a card, with a ring of compasses around it. The switch is open: every needle points north.',
      duration: DUR[0],
      camera: { pos: [3.4, 3.3, 5.6], target: [0.45, 0.05, 0] },
    },
    {
      title: 'Switch on: the needles swing round',
      caption: 'A current flows up the wire. The needles stop pointing north and point around the wire, in a circle.',
      duration: DUR[1],
      camera: { pos: [1.0, 4.2, 3.2], target: [0.1, 0.0, 0.05] },
    },
    {
      title: 'The field lines are circles',
      caption: 'Iron filings, tapped gently, line up in circles too. A current makes a magnetic field, and its field lines are circles around the wire.',
      duration: DUR[2],
      camera: { pos: [0.5, 4.6, 2.3], target: [0.05, 0.0, 0.05] },
    },
    {
      title: 'The right-hand grip rule',
      caption: 'Point the thumb of your right hand along the current and curl your fingers: they curl the way the field goes.',
      duration: DUR[3],
      camera: { pos: [2.4, 2.0, 3.9], target: [0, 0.55, 0] },
    },
    {
      title: 'Reverse the current, reverse the field',
      caption: 'Turn the battery round: the current flows down. Every needle turns right round. The filings don’t change: they show the shape of the field, not its direction.',
      duration: DUR[4],
      camera: { pos: [2.6, 3.9, 4.2], target: [0.6, -0.05, 0] },
    },
    {
      title: 'Strong near the wire, weaker further out',
      caption: 'The field gets weaker with distance, and the Earth’s field starts to win. Try a smaller current and watch the outer compasses.',
      duration: DUR[5],
      camera: { pos: [1.0, 4.4, 3.0], target: [0.1, 0.0, 0.05] },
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

    // ---------------------------------------------------------------- bench, card, wire
    const base = kit.box([4.6, 0.12, 3.0], { radius: 0.03, material: kit.mat.plastic(0x3b4048) });
    base.position.set(0.55, BASE_Y - 0.06, 0);
    const card = kit.box([2 * CARD, 0.04, 2 * CARD], { radius: 0.012, material: kit.mat.plastic(0xf1efe8) });
    s.card = card;
    ctx.add(base, card);
    for (const [x, z] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]]) ctx.add(rod([x, BASE_Y, z], [x, -0.02, z], 0.025, kit.mat.steel()));
    // north arrow printed on the card
    const northArrow = kit.extrude([[-0.035, 0.0], [0.035, 0.0], [0.035, -0.22], [0.08, -0.22], [0, -0.34], [-0.08, -0.22], [-0.035, -0.22]], { depth: 0.006, material: kit.mat.plastic(0x59626e) });
    northArrow.rotation.x = Math.PI / 2;
    northArrow.scale.setScalar(1.5);
    northArrow.position.set(-1.05, 0.024, -0.72);
    ctx.add(northArrow);

    const copper = kit.mat.copper();
    const wire = rod([0, BASE_Y, 0], [0, ROD_TOP, 0], 0.04, copper);
    const foot = kit.cylinder({ radius: 0.09, height: 0.08, material: kit.mat.brass() });
    foot.position.set(0, BASE_Y + 0.04, 0);
    ctx.add(wire, foot);

    // ---------------------------------------------------------------- battery (turns round in step 5)
    const battery = kit.group();
    const body = kit.box([0.55, 0.6, 0.44], { radius: 0.03, material: kit.mat.paint(0x2b3a55) });
    body.position.y = 0.3;
    const band = kit.box([0.56, 0.16, 0.45], { radius: 0.01, material: kit.mat.paint(0xe8b13a) });
    band.position.y = 0.36;
    const plus = kit.cylinder({ radius: 0.05, height: 0.1, material: kit.mat.paint(0xd8443c) });
    plus.position.set(0.13, 0.65, 0);
    const minus = kit.cylinder({ radius: 0.05, height: 0.1, material: kit.mat.plastic(0x23262b) });
    minus.position.set(-0.13, 0.65, 0);
    battery.add(body, band, plus, minus);
    battery.position.set(...BAT);
    ctx.add(battery);
    const TERM_R = [BAT[0] + 0.13, BASE_Y + 0.7, BAT[2]]; // right terminal (+ until it is turned round)
    const TERM_L = [BAT[0] - 0.13, BASE_Y + 0.7, BAT[2]];

    // ---------------------------------------------------------------- knife switch
    const SW = [1.0, BASE_Y, 0.85];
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

    // ---------------------------------------------------------------- leads (insulated)
    const red = kit.mat.plastic(0xc4392f);
    const black = kit.mat.plastic(0x24272c);
    const topLead = kit.pipe([[0, ROD_TOP - 0.03, 0], [0, 1.5, 0], [0.25, 1.62, -0.08], [1.0, 1.66, -0.2], [1.85, 1.58, -0.3], [TERM_L[0], 1.3, TERM_L[2]], [TERM_L[0], 0.5, TERM_L[2]], [TERM_L[0], TERM_L[1], TERM_L[2]]], { radius: 0.022, material: black });
    const lowLead = kit.pipe([[0.06, BASE_Y + 0.05, 0.03], [0.3, BASE_Y + 0.03, 0.3], [0.6, BASE_Y + 0.03, 0.75], [SW[0] - 0.22, BASE_Y + 0.08, SW[2]]], { radius: 0.02, material: red });
    const swLead = kit.pipe([[SW[0] + 0.22, BASE_Y + 0.08, SW[2]], [1.5, BASE_Y + 0.04, 0.75], [TERM_R[0] + 0.05, BASE_Y + 0.08, 0.3], [TERM_R[0] + 0.12, BASE_Y + 0.5, 0.05], [TERM_R[0], TERM_R[1] + 0.12, TERM_R[2] + 0.02], [TERM_R[0], TERM_R[1], TERM_R[2]]], { radius: 0.02, material: red });
    ctx.add(topLead, lowLead, swLead);

    // ---------------------------------------------------------------- compasses
    const needleMat = { n: kit.mat.paint(0xd8443c), s: kit.mat.paint(0x3d4a5c) };
    const caseMat = kit.mat.brass();
    const faceMat = kit.mat.plastic(0xfbfaf6);
    const makeCompass = (x, z) => {
      const g = kit.group();
      const cs = kit.cylinder({ radius: 0.19, height: 0.07, material: caseMat });
      cs.position.y = 0.035;
      const face = kit.cylinder({ radius: 0.168, height: 0.012, material: faceMat });
      face.position.y = 0.072;
      const needle = kit.group();
      const nHalf = kit.extrude([[0, -0.032], [0.15, 0], [0, 0.032]], { depth: 0.012, bevel: 0.002, material: needleMat.n });
      const sHalf = kit.extrude([[0, -0.032], [-0.15, 0], [0, 0.032]], { depth: 0.012, bevel: 0.002, material: needleMat.s });
      nHalf.rotation.x = sHalf.rotation.x = -Math.PI / 2;
      const pin = kit.sphere(0.016, caseMat);
      needle.add(nHalf, sHalf, pin);
      needle.position.y = 0.09;
      g.add(cs, face, needle);
      g.position.set(x, 0.02, z);
      ctx.add(g);
      const r = Math.hypot(x, z);
      return { g, needle, x, z, r };
    };
    s.inner = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      return makeCompass(R_IN * Math.cos(a), R_IN * Math.sin(a));
    });
    s.outer = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      return makeCompass(R_OUT * Math.cos(a), R_OUT * Math.sin(a));
    });

    // ---------------------------------------------------------------- iron filings
    const NF = 2600;
    const filGeo = new THREE.BoxGeometry(1, 1, 1);
    const filMat = new THREE.MeshStandardNodeMaterial({ color: 0x34363b, metalness: 0.7, roughness: 0.45 });
    const filings = new THREE.InstancedMesh(filGeo, filMat, NF);
    filings.frustumCulled = false;
    filings.castShadow = false;
    filings.receiveShadow = true;
    ctx.add(filings);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    s.fil = [];
    while (s.fil.length < NF) {
      const x = (rnd() * 2 - 1) * (CARD - 0.06);
      const z = (rnd() * 2 - 1) * (CARD - 0.06);
      const r = Math.hypot(x, z);
      if (r < 0.07) continue;
      s.fil.push({ x, z, r, a0: rnd() * Math.PI, len: 0.022 + rnd() * 0.03, delay: rnd(), jit: rnd() * 2 - 1 });
    }
    s.filings = filings;

    // ---------------------------------------------------------------- field-line circles with drifting arrowheads
    const lineMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true, depthWrite: false });
    const tipMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true });
    s.rings = [
      { r: 0.34, y: 0.035 },
      { r: 0.78, y: 0.035 },
      { r: 1.2, y: 0.035 },
      { r: 0.34, y: 0.8 },
    ];
    s.ringMeshes = s.rings.map((ring) => {
      const t = new THREE.Mesh(new THREE.TorusGeometry(ring.r, 0.007, 8, 160), lineMat);
      t.rotation.x = Math.PI / 2;
      t.position.y = ring.y;
      return ctx.add(t);
    });
    s.HEADS = 3;
    const tips = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 0.09, 16), tipMat, s.rings.length * s.HEADS);
    tips.frustumCulled = false;
    ctx.add(tips);

    // ---------------------------------------------------------------- arrows: current, right-hand grip
    const iArrow = kit.arrow({ color: theme.flow, thickness: 0.026 });
    const thumb = kit.arrow({ color: theme.flow, thickness: 0.04 });
    ctx.add(iArrow, thumb);
    const GRIP = [-1.0, 0.75, 0.25]; // the right-hand grip symbol stands beside the wire, not on it
    const CURL_R = 0.24, CURL_Y = GRIP[1] + 0.05;
    const curlPts = Array.from({ length: 28 }, (_, i) => {
      const a = kit.deg(-150 + i * 10); // anticlockwise seen from above: x = r cos a, z = −r sin a
      return [GRIP[0] + CURL_R * Math.cos(a), CURL_Y + i * 0.004, GRIP[2] - CURL_R * Math.sin(a)];
    });
    const curlMat = kit.mat.glow(theme.violet, 1.1);
    curlMat.transparent = true;
    const curl = kit.pipe(curlPts, { radius: 0.022, material: curlMat });
    const aEnd = kit.deg(-150 + 27 * 10 + 6);
    const curlHead = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 20), curlMat);
    curlHead.position.set(GRIP[0] + CURL_R * Math.cos(aEnd), CURL_Y + 0.11, GRIP[2] - CURL_R * Math.sin(aEnd));
    curlHead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(aEnd), 0, -Math.cos(aEnd)));
    ctx.add(curl, curlHead);

    // ---------------------------------------------------------------- labels
    const c0 = s.inner[1];
    const o0 = s.outer[1];
    s.labels = {
      wire: ctx.label(wire, 'Copper wire', { steps: [0], at: [0, 0.75, 0], offset: [-120, -40] }),
      comp: ctx.label(s.inner[2].g, 'Compasses', { steps: [0], at: [0, 0.1, 0], offset: [-170, 40] }),
      card: ctx.label(card, 'Card', { steps: [0], at: [1.2, 0.02, -1.2], offset: [70, -30] }),
      sw: ctx.label(bladePivot, 'Switch (open)', { steps: [0], at: [0.2, 0.05, 0], offset: [40, 70] }),
      bat: ctx.label(battery, 'Battery', { steps: [0], at: [0, 0.6, 0], offset: [70, -60] }),
      north: ctx.label(northArrow, 'North', { steps: [0], at: [0, -0.34, 0], offset: [-50, -40] }),
      cur: ctx.label([-0.1, 0.75, 0.1], 'Current I', { steps: [1], offset: [-110, -30], color: theme.flow }),
      filings: ctx.label([-0.75, 0.03, 0.75], 'Iron filings', { steps: [2], offset: [-90, 70] }),
      lines: ctx.label([0.78 * Math.cos(0.5), 0.04, -0.78 * Math.sin(0.5)], 'Field lines: circles', { steps: [2], offset: [130, -50], color: theme.violet }),
      thumb: ctx.label([GRIP[0], GRIP[1] - 0.2, GRIP[2]], 'Thumb: current', { steps: [3], offset: [-120, 50], color: theme.flow }),
      hand: ctx.label([GRIP[0], GRIP[1] + 0.5, GRIP[2]], 'Right-hand grip rule', { steps: [3], offset: [-20, -50] }),
      curl: ctx.label(curlPts[22], 'Fingers curl: field', { steps: [3], offset: [130, -30], color: theme.violet }),
      batRev: ctx.label(battery, 'Battery turned round', { steps: [4], at: [0, 0.6, 0], offset: [60, -70], color: theme.accent }),
      curRev: ctx.label([-0.1, 0.75, 0.1], 'Current now flows down', { steps: [4], offset: [-150, -40], color: theme.flow }),
      near: ctx.label(c0.g, 'Near: strong field', { steps: [5], at: [0, 0.1, 0], offset: [-60, 120] }),
      far: ctx.label(o0.g, 'Further out: weaker', { steps: [5], at: [0, 0.1, 0], offset: [90, 110] }),
    };

    s.GRIP = GRIP;
    Object.assign(s, { battery, bladePivot, wire, lineMat, tipMat, tips, iArrow, thumb, curl, curlHead, curlMat, faceMat });
    return s;
  },

  update(ctx, s, f) {
    const { kit, theme, THREE } = ctx;
    const I = f.params.current;
    const tech = f.params.tech >= 0.5;
    const step = f.step;
    const sec = f.t * DUR[step]; // seconds into this step

    // ---- current state over time inside this step (0 off, ±1 on), and the current right now
    const ev = EVENTS[step];
    let now = ev[0][1];
    for (const [t0, v] of ev) if (sec >= t0) now = v;
    const B_wire = (r) => (2e-7 * I) / (r * UNIT_M); // tesla, at r units from the wire
    const fieldAt = (x, z, dir) => {
      const r = Math.max(Math.hypot(x, z), 1e-3);
      const b = dir * B_wire(r);
      return [(b * z) / r, -BE - (b * x) / r]; // (Bx, Bz): wire + Earth (north is −Z)
    };
    const angleOf = ([bx, bz]) => Math.atan2(-bz, bx); // needle's +X end (north end) along B
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

    // ---- needles: damped swing after each change of current
    const needleAngle = (c) => {
      let theta = angleOf(fieldAt(c.x, c.z, ev[0][1]));
      for (let k = 1; k < ev.length; k++) {
        const [tk, v] = ev[k];
        if (sec < tk) break;
        const tNext = k + 1 < ev.length ? Math.min(sec, ev[k + 1][0]) : sec;
        const target = angleOf(fieldAt(c.x, c.z, v));
        const d0 = wrap(theta - target);
        const tau = tNext - tk;
        theta = target + d0 * Math.exp(-2.4 * tau) * Math.cos(6.5 * tau);
      }
      return theta;
    };

    const showInner = step <= 1 ? 1 : step === 4 ? kit.smooth(0, 0.8, sec) : step === 5 ? 1 : step === 2 ? 1 - kit.smooth(0, 1.2, sec) : 0;
    const lift = step === 2 ? kit.smooth(0, 1.2, sec) * 0.6 : step === 4 ? (1 - kit.smooth(0, 0.8, sec)) * 0.6 : step === 3 ? 0.6 : 0;
    for (const c of s.inner) {
      c.g.visible = showInner > 0.02;
      c.g.position.y = 0.02 + lift;
      c.g.scale.setScalar(Math.max(showInner, 0.02));
      c.needle.rotation.y = needleAngle(c);
    }
    const showOuter = step === 5 ? kit.smooth(0, 1.2, sec) : 0;
    for (const c of s.outer) {
      c.g.visible = showOuter > 0.02;
      c.g.scale.setScalar(Math.max(showOuter, 0.02));
      c.needle.rotation.y = needleAngle(c);
    }

    // ---- switch: open in step 1 until 0.3 s, closes by 0.9 s; opens 1.0–1.3 s and closes 3.2–3.5 s in step 5
    let closed = 0;
    if (step === 1) closed = kit.smooth(0.3, 0.9, sec);
    else if (step === 2 || step === 3 || step === 5) closed = 1;
    else if (step === 4) closed = 1 - kit.smooth(1.0, 1.3, sec) + kit.smooth(3.2, 3.5, sec);
    s.bladePivot.rotation.z = kit.deg(65) * (1 - closed);

    // ---- battery turned round in step 5 (1.5–3.0 s): the + terminal moves to the top lead
    const turn = step === 4 ? kit.smooth(1.5, 3.0, sec) : step === 5 ? 1 : 0;
    s.battery.rotation.y = Math.PI * turn;
    s.battery.position.y = BASE_Y + 0.12 * Math.sin(Math.PI * turn);

    // ---- current arrow beside the wire
    const dirNow = now;
    const showI = (step === 1 || step === 2 || step === 4 || step === 5) && dirNow !== 0 ? 1 : 0;
    const ramp = step === 1 ? kit.smooth(0.9, 1.3, sec) : step === 4 ? kit.smooth(3.5, 3.9, sec) : 1;
    s.iArrow.set([-0.1, dirNow >= 0 ? 0.42 : 1.08, 0.1], [0, dirNow >= 0 ? 1 : -1, 0], 0.66).opacity = showI * ramp;

    // ---- iron filings: sprinkled 1.5–3.5 s, tapped into line 4.0–6.5 s (step 3); stay for steps 4 and 5
    const filVis = step === 2 ? kit.smooth(1.5, 2.0, sec) : step === 3 || step === 4 ? 1 : 0;
    s.filings.visible = filVis > 0.01;
    if (s.filings.visible) {
      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
      const align = step === 2 ? kit.smooth(4.0, 6.5, sec) : 1;
      const tap = step === 2 && sec > 4 && sec < 6.5 ? Math.abs(Math.sin((sec - 4) * Math.PI * 3)) * (1 - align) : 0;
      // the filings line up with the field as it was when they were tapped: current up, at this current
      s.fil.forEach((g, i) => {
        const fall = step === 2 ? kit.smooth(1.5 + g.delay * 1.6, 1.9 + g.delay * 1.6, sec) : 1;
        const target = angleOf(fieldAt(g.x, g.z, 1));
        let d = wrap(target - g.a0);
        if (d > Math.PI / 2) d -= Math.PI;
        if (d < -Math.PI / 2) d += Math.PI;
        const a = g.a0 + d * align + g.jit * 0.08;
        q.setFromAxisAngle(Y, a);
        p.set(g.x, 0.026 + (1 - fall) * 0.5 + tap * 0.012 * (0.5 + g.delay), g.z);
        sc.set(g.len, 0.006, 0.008).multiplyScalar(fall > 0.01 ? 1 : 0.0001);
        s.filings.setMatrixAt(i, M.compose(p, q, sc));
      });
      s.filings.instanceMatrix.needsUpdate = true;
    }

    // ---- field-line circles: drawn once the filings have lined up (step 3, 9.5–11 s), shown in steps 3–5
    let ringVis = step === 2 ? kit.smooth(9.5, 11, sec) : step === 3 ? 1 : step === 4 ? 1 - kit.smooth(1.0, 1.3, sec) + kit.smooth(3.5, 3.9, sec) : 0;
    ringVis *= I > 0 ? 1 : 0;
    s.lineMat.opacity = 0.75 * ringVis;
    s.tipMat.opacity = ringVis;
    s.tips.visible = ringVis > 0.01;
    for (const m of s.ringMeshes) m.visible = s.tips.visible;
    if (s.tips.visible) {
      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), tan = new THREE.Vector3();
      const dir = dirNow === 0 ? (step === 4 && sec > 2 ? -1 : 1) : dirNow;
      let n = 0;
      for (const ring of s.rings) {
        for (let h = 0; h < s.HEADS; h++) {
          const a = (h / s.HEADS) * Math.PI * 2 + dir * f.time * (0.16 / ring.r);
          p.set(ring.r * Math.cos(a), ring.y, -ring.r * Math.sin(a));
          tan.set(-Math.sin(a), 0, -Math.cos(a)).multiplyScalar(dir);
          q.setFromUnitVectors(Y, tan);
          s.tips.setMatrixAt(n++, M.compose(p, q, one));
        }
      }
      s.tips.instanceMatrix.needsUpdate = true;
    }

    // ---- right-hand grip rule (step 4): thumb at 3–4 s, fingers at 5.5–7 s
    const showThumb = step === 3 ? kit.smooth(3, 4, sec) : 0;
    s.thumb.set([s.GRIP[0], s.GRIP[1] - 0.42, s.GRIP[2]], [0, 1, 0], 0.9).opacity = showThumb;
    const showCurl = step === 3 ? kit.smooth(5.5, 7, sec) : 0;
    s.curlMat.opacity = showCurl;
    s.curl.visible = s.curlHead.visible = showCurl > 0.01;

    if (step === 4 && sec > 1.4 && sec < 3.2) ctx.highlight([s.battery]);

    // ---- labels appear with what they name
    const L = s.labels;
    L.cur.opacity = step === 1 ? kit.smooth(0.9, 1.3, sec) : 1;
    L.filings.opacity = step === 2 ? kit.smooth(2.0, 2.6, sec) : 1;
    L.lines.opacity = step === 2 ? kit.smooth(9.5, 11, sec) : 1;
    L.thumb.opacity = showThumb;
    L.curl.opacity = showCurl;
    L.hand.opacity = showThumb;
    L.batRev.opacity = step === 4 ? kit.smooth(1.5, 2.2, sec) : 1;
    L.curRev.opacity = step === 4 ? kit.smooth(3.5, 3.9, sec) : 1;
    L.far.opacity = step === 5 ? kit.smooth(0.8, 1.4, sec) : 1;

    // ---- HUD
    if (s.hudStep !== step || s.hudTech !== tech) {
      ctx.hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    const bIn = B_wire(R_IN) * 1e6;
    const bOut = B_wire(R_OUT) * 1e6;
    if (step === 5) {
      if (tech) {
        ctx.hud.math('f', 'B = \\dfrac{\\mu_0\\, I}{2\\pi r}');
        ctx.hud.value('bi', 'Inner ring, $r$ = 1.0 cm', bIn, 'µT', 0);
        ctx.hud.value('bo', 'Outer ring, $r$ = 2.1 cm', bOut, 'µT', 0);
        ctx.hud.note('e', 'Earth’s field here: about 40 µT, pointing north');
      } else {
        ctx.hud.note('n', 'Twice as far from the wire: half the field');
      }
    } else if (tech && step >= 1) {
      ctx.hud.value('i', 'Current $I$', now === 0 ? 0 : I, 'A', 1);
      if (step === 1 || step === 4) ctx.hud.value('b', 'Field at the compasses', now === 0 ? 0 : bIn, 'µT', 0);
    }
  },
};
