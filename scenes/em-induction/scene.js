// Electromagnetic induction: Faraday's magnet-and-coil experiment, and Lenz's law (Class 10 / Class 12).
//
// Scale: 1 unit = 4 cm. A coil (axis X, from x = −0.8 to 0.8, radius 0.42) is wired to a centre-zero meter. There is no
// battery. A bar magnet (length 1.2, N end facing the coil, i.e. toward −X) moves along the coil's axis.
// Physics: the magnet is modelled as two magnetic "charges" ±q at 0.1 units inside its ends (q = total flux out of
// the N pole = 0.1 T × the magnet's 1.2 cm × 1.2 cm face). The flux through one turn of radius a at x is
//   Φ = Σ (q_i / 2) · (−d_i / √(d_i² + a²)),   d_i = x − x_i      (positive = along +X; continuous when the magnet is inside)
// summed over N turns spread along the coil. EMF ε = −dΦ/dt = −(dΦ/dx_magnet) · v, current I = ε / R.
// Sign: I > 0 means the current makes the coil's field point +X, so the coil's RIGHT end becomes a north pole. An
// approaching N pole gives I > 0 (Lenz: like poles, it pushes back). The meter needle swings right for I > 0.
// The magnet's motion inside each step is a set of eased moves in seconds, so the velocity (and the needle) is exact
// and every step can be shown on its own. The teacher can grab the magnet in any step (ctx.draggable): from then on
// until the step changes, its position and speed come from the hand. Step 8 waits for the class to try it.

const UNIT_M = 0.04;
const COIL_L = 1.6;
const COIL_R = 0.42;
const MAG_HALF = 0.6;
const POLE_IN = 0.1; // the magnetic charges sit this far inside the ends
const X_OUT = 2.5; // magnet centre when out
const X_IN = 0.55; // magnet centre when in (its N end is near the middle of the coil)
const BASE_Y = -0.62;
const R_OHM = 20; // coil + meter
const DUR = [19.0, 6.9, 5.8, 8.8, 4.6, 12.0, 15.0, 12.0];
// moves per step: [start s, end s, from x, to x]
const MOVES = [
  [],
  [],
  [[1.0, 3.0, X_OUT, X_IN]],
  [],
  [[0.4, 2.4, X_IN, X_OUT]],
  [[0.3, 3.3, X_OUT, X_IN], [4.2, 4.8, X_IN, X_OUT]],
  [[1.5, 4.0, X_OUT, X_IN], [6.6, 9.1, X_IN, X_OUT]],
  [],
];
const START_X = [X_OUT, X_OUT, X_OUT, X_IN, X_IN, X_OUT, X_OUT, X_OUT];

export default {
  title: 'Moving a magnet makes a current',
  kind: '3d',
  params: {
    turns: { label: 'Turns of wire N', min: 100, max: 800, step: 50, value: 400, unit: '' },
    strength: { label: 'Magnet strength (at its end)', min: 0.05, max: 0.2, step: 0.01, value: 0.1, unit: 'T' },
    tech: { label: 'Show the numbers', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Faraday’s experiment',
      caption: 'A coil of copper wire is connected to a meter that shows tiny currents. There is no battery anywhere. And a bar magnet.',
      duration: DUR[0],
      camera: { pos: [2.3, 2.3, 6.4], target: [0.65, -0.1, 0.3] },
    },
    {
      title: 'A still magnet: no current',
      caption: 'The magnet’s field lines reach into the coil, but while the magnet is still, the needle stays at zero.',
      duration: DUR[1],
    },
    {
      title: 'Push it in: the needle kicks',
      caption: 'While the magnet moves into the coil, a current flows.',
      duration: DUR[2],
    },
    {
      title: 'Stop it: no current',
      caption: 'The magnet is right inside the coil, but it is not moving, so there is no current.',
      duration: DUR[3],
    },
    {
      title: 'Pull it out: the needle kicks the other way',
      caption: 'Moving the magnet out drives the current the other way round.',
      duration: DUR[4],
    },
    {
      title: 'Faster change, bigger current',
      caption: 'Slowly: a small current. Quickly: a big one. The faster the field through the coil changes, the bigger the current. This is electromagnetic induction.',
      duration: DUR[5],
    },
    {
      title: 'The coil pushes back (Lenz’s law)',
      caption: 'The current makes the coil a magnet that opposes the motion: N facing N as the magnet comes in, S facing N as it leaves. You have to push, and your work becomes electrical energy.',
      duration: DUR[6],
      camera: { pos: [2.6, 1.6, 4.6], target: [1.1, -0.05, 0.1] },
    },
    {
      title: 'Your turn: move the magnet',
      caption: 'Grab the magnet and move it in and out of the coil, slowly, then quickly. More turns or a stronger magnet also give a bigger current.',
      duration: DUR[7],
      camera: { pos: [2.3, 2.3, 6.4], target: [0.65, -0.1, 0.3] },
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;
    const s = {};

    // ---------------------------------------------------------------- bench and coil
    const base = kit.box([6.2, 0.1, 3.2], { radius: 0.025, material: kit.mat.plastic(0x3b4048) });
    base.position.set(0.55, BASE_Y - 0.05, 0.35);
    ctx.add(base);
    for (const x of [-0.55, 0.55]) {
      const block = kit.box([0.3, -BASE_Y - COIL_R + 0.02, 0.5], { radius: 0.02, material: kit.mat.plastic(0x8a6a4a) });
      block.position.set(x, (BASE_Y + (-COIL_R + 0.02)) / 2, 0);
      ctx.add(block);
    }
    const former = kit.cylinder({ radius: 0.385, height: COIL_L + 0.2, inner: 0.35, material: kit.mat.ghost(0xd6e6ff, 0.22) });
    former.rotation.z = Math.PI / 2;
    ctx.add(former);
    const VISIBLE_TURNS = 16;
    const coil = kit.spring({ radius: COIL_R, wire: 0.032, turns: VISIBLE_TURNS, length: COIL_L, material: kit.mat.copper() });
    coil.rotation.z = -Math.PI / 2; // spring axis +Y → +X
    coil.position.x = -COIL_L / 2;
    ctx.add(coil);
    // helix point in world coordinates, t from 0 (left end) to 1 (right end)
    const helix = (t) => {
      const a = t * VISIBLE_TURNS * Math.PI * 2;
      return [-COIL_L / 2 + COIL_L * t, -COIL_R * Math.cos(a), COIL_R * Math.sin(a)];
    };

    // ---------------------------------------------------------------- centre-zero meter (galvanometer)
    const meter = kit.group();
    const housing = kit.box([1.3, 1.15, 0.3], { radius: 0.05, material: kit.mat.plastic(0x2b2f36) });
    housing.position.y = 0.575;
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 384;
    const g = cv.getContext('2d');
    g.fillStyle = '#f6f3ea';
    g.fillRect(0, 0, 512, 384);
    const cx = 256, cy = 330, R = 230;
    g.strokeStyle = '#1d2026';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(cx, cy, R, kit.deg(-90 - 50), kit.deg(-90 + 50));
    g.stroke();
    g.font = "800 56px 'Inter Tight', system-ui, sans-serif";
    g.textAlign = 'center';
    g.fillStyle = '#1d2026';
    for (let k = -10; k <= 10; k++) {
      const a = kit.deg(-90 + k * 5);
      const big = k % 2 === 0;
      const r0 = R - (big ? 28 : 16);
      g.lineWidth = big ? 4 : 2.5;
      g.beginPath();
      g.moveTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
      g.lineTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
      g.stroke();
      if (k % 10 === 0) g.fillText(k === 0 ? '0' : k < 0 ? '−' : '+', cx + (R - 62) * Math.cos(a), cy + (R - 62) * Math.sin(a) + 14);
    }
    g.font = "800 46px 'Inter Tight', system-ui, sans-serif";
    g.fillStyle = '#c4392f';
    g.fillText('G', cx, cy - 70);
    const faceTex = new THREE.CanvasTexture(cv);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.84), new THREE.MeshStandardNodeMaterial({ map: faceTex, roughness: 0.6 }));
    face.position.set(0, 0.66, 0.152);
    const needlePivot = kit.group();
    needlePivot.position.set(0, 0.66 - 0.84 / 2 + ((384 - cy) / 384) * 0.84, 0.162);
    const needle = kit.box([0.016, 0.55, 0.006], { radius: 0.002, material: kit.mat.paint(0xc4392f) });
    needle.position.y = 0.275;
    const hub = kit.cylinder({ radius: 0.03, height: 0.02, material: kit.mat.plastic(0x1d2026) });
    hub.rotation.x = Math.PI / 2;
    needlePivot.add(needle, hub);
    const termA = kit.cylinder({ radius: 0.04, height: 0.08, material: kit.mat.brass() });
    termA.position.set(-0.4, 0.13, 0.17);
    termA.rotation.x = Math.PI / 2;
    const termB = termA.clone();
    termB.position.x = 0.4;
    meter.add(housing, face, needlePivot, termA, termB);
    meter.position.set(-1.35, BASE_Y, 1.2);
    meter.rotation.y = 0.32;
    ctx.add(meter);
    meter.updateMatrixWorld(true);
    const tA = termA.getWorldPosition(new THREE.Vector3()).toArray();
    const tB = termB.getWorldPosition(new THREE.Vector3()).toArray();

    // leads: meter terminal A → left end of the coil; right end of the coil → terminal B
    const start = helix(0), end = helix(1);
    const leadA = [tA, [tA[0] - 0.05, BASE_Y + 0.06, tA[2] - 0.2], [-1.1, BASE_Y + 0.05, 0.4], [start[0] - 0.05, BASE_Y + 0.08, 0.15], [start[0], start[1] - 0.06, start[2] + 0.02], start];
    const leadB = [end, [end[0], end[1] - 0.06, end[2] + 0.02], [end[0] + 0.05, BASE_Y + 0.08, 0.2], [0.4, BASE_Y + 0.05, 0.9], [tB[0] + 0.1, BASE_Y + 0.06, tB[2] - 0.15], tB];
    const leadMat = kit.mat.plastic(0xc4392f);
    ctx.add(kit.pipe(leadA, { radius: 0.02, material: leadMat }), kit.pipe(leadB, { radius: 0.02, material: kit.mat.plastic(0x24272c) }));

    // current path for the flow markers: A → lead → helix → lead → B (positive I runs backwards along it)
    const pathPts = [];
    const leadCurveA = new THREE.CatmullRomCurve3(leadA.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15);
    const leadCurveB = new THREE.CatmullRomCurve3(leadB.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15);
    for (let i = 0; i <= 40; i++) pathPts.push(leadCurveA.getPoint(i / 40).toArray());
    for (let i = 1; i <= VISIBLE_TURNS * 40; i++) {
      const p = helix(i / (VISIBLE_TURNS * 40));
      pathPts.push([p[0], p[1] * 1.12, p[2] * 1.12]); // just outside the wire, so the markers are not buried in it
    }
    for (let i = 1; i <= 40; i++) pathPts.push(leadCurveB.getPoint(i / 40).toArray());
    const flowCurve = new THREE.CatmullRomCurve3(pathPts.map((p) => new THREE.Vector3(...p)));
    flowCurve.arcLengthDivisions = 6000; // the path is long and wound: keep the markers evenly spaced
    const flow = kit.flow(flowCurve, { count: 120, size: 0.02, color: theme.flow });
    ctx.add(flow);

    // ---------------------------------------------------------------- bar magnet with its field lines (local: N end at −X)
    const magnet = kit.group();
    const nHalf = kit.box([MAG_HALF, 0.3, 0.3], { radius: 0.02, material: kit.mat.paint(0xd8443c) });
    nHalf.position.x = -MAG_HALF / 2;
    const sHalf = kit.box([MAG_HALF, 0.3, 0.3], { radius: 0.02, material: kit.mat.paint(0x2f6fd6) });
    sHalf.position.x = MAG_HALF / 2;
    const body = kit.group(nHalf, sHalf); // the part you can grab (not the field lines)
    magnet.add(body);
    const qN = [-(MAG_HALF - POLE_IN), 0], qS = [MAG_HALF - POLE_IN, 0];
    const Bat = (x, y) => {
      let bx = 0, by = 0;
      for (const [px, py, q] of [[qN[0], qN[1], 1], [qS[0], qS[1], -1]]) {
        const dx = x - px, dy = y - py, r3 = Math.pow(dx * dx + dy * dy, 1.5) + 1e-9;
        bx += (q * dx) / r3;
        by += (q * dy) / r3;
      }
      return [bx, by];
    };
    const lineMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true, depthWrite: false });
    const headMat = new THREE.MeshBasicNodeMaterial({ color: theme.violet, transparent: true });
    s.fieldMeshes = [];
    for (const deg of [0, 22, -22, 48, -48, 80, -80, 118, -118]) {
      const a = kit.deg(180 - deg); // measured from the −X axis
      let x = qN[0] + 0.07 * Math.cos(a), y = 0.07 * Math.sin(a);
      const pts = [[x, y, 0]];
      for (let k = 0; k < 900; k++) {
        const [bx, by] = Bat(x, y);
        const n = Math.hypot(bx, by);
        x += (0.012 * bx) / n;
        y += (0.012 * by) / n;
        if (k % 4 === 3) pts.push([x, y, 0]);
        if (Math.hypot(x - qS[0], y) < 0.07 || x < -3.4 || Math.abs(y) > 2.2 || x > 3) break;
      }
      // drop the part inside the magnet body
      const outside = pts.filter(([px, py]) => !(Math.abs(px) < MAG_HALF + 0.01 && Math.abs(py) < 0.16));
      if (outside.length < 4) continue;
      const m = kit.pipe(outside, { radius: 0.0065, material: lineMat });
      m.castShadow = false;
      magnet.add(m);
      s.fieldMeshes.push(m);
      // one arrowhead part-way along, pointing along the field
      const i = Math.floor(outside.length * (deg === 0 ? 0.35 : 0.3));
      const p0 = outside[i], p1 = outside[Math.min(i + 1, outside.length - 1)];
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 14), headMat);
      head.position.set(...p0);
      head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], 0).normalize());
      magnet.add(head);
      s.fieldMeshes.push(head);
    }
    ctx.add(magnet);

    // ---------------------------------------------------------------- arrows: magnet motion, the coil's push back
    const moveArrow = kit.arrow({ color: theme.accent, thickness: 0.035 });
    const backArrow = kit.arrow({ color: theme.force, thickness: 0.04 });
    ctx.add(moveArrow, backArrow);

    // ---------------------------------------------------------------- flux model
    const q0 = 0.1 * Math.pow(0.3 * UNIT_M, 2); // Wb out of the N pole at 0.1 T (scaled by the strength slider)
    const LOOPS = 40;
    const aM = COIL_R * UNIT_M;
    s.fluxPerTurn = (xm) => {
      // average flux per turn (Wb, along +X) with the magnet centre at xm, for q = q0
      let sum = 0;
      const xN = (xm - (MAG_HALF - POLE_IN)) * UNIT_M, xS = (xm + (MAG_HALF - POLE_IN)) * UNIT_M;
      for (let i = 0; i < LOOPS; i++) {
        const xc = (-COIL_L / 2 + (COIL_L * (i + 0.5)) / LOOPS) * UNIT_M;
        const dN = xc - xN, dS = xc - xS;
        sum += (q0 / 2) * (-dN / Math.hypot(dN, aM)) + (-q0 / 2) * (-dS / Math.hypot(dS, aM));
      }
      return sum / LOOPS;
    };
    // full scale of the meter: the 2-second push of step 3 reaches half of it with the default settings
    // (the quick pull-out of step 6 then hits the end stop, as a real meter would)
    const peak = (() => {
      let best = 0;
      const t0 = 1.0, t1 = 3.0;
      for (let k = 1; k < 100; k++) {
        const u = k / 100;
        const v = ((X_OUT - X_IN) * 6 * u * (1 - u)) / (t1 - t0); // smoothstep speed
        const x = X_IN + (X_OUT - X_IN) * (u * u * (3 - 2 * u));
        const dPhi = (s.fluxPerTurn(x + 0.002) - s.fluxPerTurn(x - 0.002)) / 0.004;
        best = Math.max(best, Math.abs(400 * dPhi * v) / R_OHM);
      }
      return best;
    })();
    s.fullScale = peak / 0.5;

    // ---------------------------------------------------------------- labels
    s.labels = {
      coil: ctx.label(coil, 'Coil of copper wire', { steps: [0], at: [0.3, COIL_L * 0.5, 0.3], offset: [-60, -110] }),
      meter: ctx.label(housing, 'Meter (centre zero)', { steps: [0], at: [-0.4, 0.4, 0], offset: [-130, -40] }),
      nob: ctx.label([-0.4, BASE_Y + 0.1, 0.9], 'No battery!', { steps: [0], offset: [-120, 40], color: theme.accent }),
      magnet: ctx.label(sHalf, 'Bar magnet', { steps: [0], at: [0.1, 0.15, 0], offset: [40, -90] }),
      n: ctx.label(nHalf, 'N', { steps: [0, 1], at: [-0.2, 0.15, 0.15], offset: [-20, -60], color: '#ff8a80' }),
      lines: ctx.label([1.1, 0.62, 0], 'Field lines reach into the coil', { steps: [1], offset: [-40, -90], color: theme.violet }),
      zero: ctx.label(needlePivot, 'Zero', { steps: [1, 3], at: [0, 0.55, 0], offset: [90, -60] }),
      move: ctx.label(sHalf, 'Push in', { at: [-0.3, 0.42, 0], steps: [1, 2, 3, 4, 5, 6, 7], offset: [40, -70], color: theme.accent }),
      cur: ctx.label(helix(0.31), 'Current flows', { steps: [2, 4], offset: [-110, -70], color: theme.flow }),
      pole: ctx.label([COIL_L / 2 + 0.05, 0.45, 0], 'N', { steps: [6, 7], offset: [-20, -80], color: '#ff8a80' }),
      back: ctx.label(sHalf, 'It pushes back', { at: [0.62, -0.05, 0], steps: [6, 7], offset: [60, 70], color: theme.force }),
    };

    s.drag = ctx.draggable(body, { axis: [1, 0, 0], min: -0.2, max: 3.3 });
    s.labels.grab = ctx.label(sHalf, 'Grab me: drag in and out', { at: [0.2, 0.15, 0], steps: [7], offset: [60, -80], color: theme.accent });

    Object.assign(s, { magnet, needlePivot, flow, lineMat, headMat, moveArrow, backArrow, coil, nHalf, sHalf, flowDist: 0 });
    return s;
  },

  update(ctx, s, f) {
    const { kit, theme } = ctx;
    const step = f.step;
    const sec = f.t * DUR[step];
    const N = f.params.turns;
    const k = f.params.strength / 0.1;
    const tech = f.params.tech >= 0.5;

    // ---- magnet position and velocity (units, units/s)
    let x = START_X[step], v = 0;
    for (const [t0, t1, a, b] of MOVES[step]) {
      if (sec <= t0) break;
      const u = Math.min((sec - t0) / (t1 - t0), 1);
      x = a + (b - a) * u * u * (3 - 2 * u);
      if (u < 1) v = ((b - a) * 6 * u * (1 - u)) / (t1 - t0);
    }
    // once the teacher has grabbed the magnet in this step, the hand moves it
    if (s.drag.touched) {
      x = s.drag.value;
      v = s.drag.velocity;
    } else {
      s.drag.value = x;
    }
    s.magnet.position.x = x;
    // real seconds since the last frame, so the current markers still run if the magnet is moved while paused
    const now = performance.now() / 1000;
    const realDt = Math.min(Math.max(now - (s.lastNow ?? now), 0), 0.1);
    s.lastNow = now;

    // ---- induced EMF and current (I > 0: the coil's right end becomes N)
    const dPhi = (s.fluxPerTurn(x + 0.002) - s.fluxPerTurn(x - 0.002)) / 0.004; // Wb per unit of magnet travel
    const emf = -N * k * dPhi * v; // ε = −N dΦ/dt
    const I = emf / R_OHM;
    const defl = Math.max(-1.15, Math.min(1.15, I / s.fullScale));
    s.needlePivot.rotation.z = -kit.deg(50) * defl; // positive current swings the needle right

    // ---- current markers: run backwards along the path for I > 0; only while a current flows
    s.flowDist += -defl * 0.025 * (s.drag.held ? realDt : f.dt); // path-lengths per second (the path is about 48 units long)
    s.flow.update(s.flowDist, 1, kit.smooth(0.04, 0.15, Math.abs(defl)));

    // ---- field lines: shown from step 2, a little fainter once the meter is the subject
    const showB = f.visible([1, 2, 3, 4, 5, 6, 7]) * f.track([0, 1, 0.8, 0.8, 0.8, 0.8, 0.55, 0.55]);
    s.lineMat.opacity = 0.7 * showB;
    s.headMat.opacity = showB;
    for (const m of s.fieldMeshes) m.visible = showB > 0.01;

    // ---- motion arrow above the magnet while it moves
    const moving = Math.abs(v) > 0.05 ? 1 : 0;
    const dir = v < 0 ? -1 : 1;
    s.moveArrow.set([x - dir * 0.35, 0.42, 0], [dir, 0, 0], 0.7).opacity = moving * kit.smooth(0.05, 0.4, Math.abs(v));
    s.labels.move.text = dir < 0 ? 'Push in' : 'Pull out';
    s.labels.move.opacity = s.moveArrow.opacity;

    // ---- Lenz (steps 7 and 8): the coil's right end becomes N (pushes back) or S (pulls back); a red arrow on the magnet
    const lenz = step === 6 || step === 7 ? 1 : 0;
    // shown for the whole move; the red arrow grows with the current (the opposing force is proportional to it)
    const pushBack = lenz * kit.smooth(0.05, 0.4, Math.abs(v));
    const comingIn = v < 0;
    s.backArrow.set([x + MAG_HALF + 0.08, -0.05, 0], [comingIn ? 1 : -1, 0, 0], 0.25 + 0.9 * Math.min(Math.abs(defl), 1)).opacity = pushBack;
    s.labels.pole.text = comingIn ? 'Coil end becomes N: N faces N' : 'Coil end becomes S: S faces N';
    s.labels.pole.opacity = pushBack;
    s.labels.back.text = comingIn ? 'Pushes the magnet back' : 'Pulls the magnet back';
    s.labels.back.opacity = pushBack;

    s.labels.cur.opacity = kit.smooth(0.04, 0.15, Math.abs(defl));
    s.labels.grab.opacity = s.drag.touched ? 0 : 0.75 + 0.25 * Math.sin(f.time * 4);
    if (step === 0) ctx.highlight([s.coil]);

    // ---- HUD
    if (s.hudStep !== step || s.hudTech !== tech) {
      ctx.hud.clear();
      s.hudStep = step;
      s.hudTech = tech;
    }
    if (tech && step >= 1) {
      ctx.hud.math('f', '\\varepsilon = -N\\,\\dfrac{\\Delta\\Phi}{\\Delta t}');
      ctx.hud.value('phi', 'Flux through one turn $\\Phi$', Math.abs(s.fluxPerTurn(x) * k) * 1e6, 'µWb', 2);
      ctx.hud.value('emf', 'Induced EMF $\\varepsilon$', emf * 1000, 'mV', 1);
      ctx.hud.value('i', 'Current $I = \\varepsilon / R$', I * 1000, 'mA', 2);
      ctx.hud.note('r', `N = ${N} turns, R = ${R_OHM} Ω`);
    } else if (step === 5) {
      ctx.hud.note('n', 'Faster movement → bigger kick');
    } else if (step === 7) {
      ctx.hud.note('n', 'Slowly: a small kick. Quickly: a big one. Stop: none');
    }
  },
};
