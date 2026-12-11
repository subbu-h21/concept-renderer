// Four-stroke petrol engine — single cylinder, DOHC, half-section view.
//
// Everything is driven by ONE number: the crank angle θ (degrees, 0 = TDC at the
// start of the intake stroke, 720 = end of the cycle). The crank turns clockwise
// as seen from the front (+Z). Units: bore 0.8, stroke 0.8 (crank radius 0.4),
// connecting rod 1.4 (L/r = 3.5). Crank centre at the origin, cylinder axis = +Y.
//
// Piston pin height (exact slider-crank):  y = r cosθ + sqrt(L² − r² sin²θ)
// Camshaft angle ψ = θ/2 (driven by a toothed belt, 18-tooth crank sprocket,
// 36-tooth cam sprockets).
// Valve timing used (typical road engine):
//   intake  opens 5° BTDC (θ = −5),  closes 45° ABDC (θ = 225)
//   exhaust opens 45° BBDC (θ = 495), closes 5° ATDC (θ = 725)
// Spark at TDC (simplified; real engines fire 10–30° before TDC).

const R = 0.4; // crank radius
const L = 1.4; // connecting-rod length
const PIN_TO_CROWN = 0.25;
const DECK = 2.1; // cylinder top / roof edge
const ROOF_PEAK = 2.23; // pent-roof peak (spark plug)
const BETA = (18 * Math.PI) / 180; // valve inclination
const SEAT_Y = 2.165; // valve seat centres at x = ±0.2
const LIFT_MAX = 0.13; // valve lift (≈40 % exaggerated)
const VALVE_DUR = 230; // crank degrees each valve is open
const IVO = -5;
const EVO = 495;
const CAM_BASE = 0.09;
const CAM_DIST = 0.99; // seat → cam centre along the valve axis
const Z_DRIVE = -0.9; // plane of the timing belt (behind the engine)
const P_SPROCKET_R = 0.15; // crank sprocket pitch radius

const pinY = (th) => R * Math.cos(th) + Math.sqrt(L * L - R * R * Math.sin(th) ** 2);
const mod = (a, n) => ((a % n) + n) % n;
const sm = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const liftAt = (c, open) => {
  const u = mod(c - open, 720) / VALVE_DUR;
  return u >= 0 && u <= 1 ? LIFT_MAX * Math.pow(Math.sin(Math.PI * u), 1.5) : 0;
};
const quad = (p0, p1, p2, n = 14) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
    return [a * p0[0] + b * p1[0] + c * p2[0], a * p0[1] + b * p1[1] + c * p2[1]];
  });

// valve geometry helpers, s = −1 intake (left), +1 exhaust (right)
const seat = (s) => [0.2 * s, SEAT_Y];
const axisOf = (s) => [s * Math.sin(BETA), Math.cos(BETA)];
const outOf = (s) => [s * Math.cos(BETA), -Math.sin(BETA)];
const add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
const camCentre = (s) => add(seat(s), axisOf(s), CAM_DIST);

// cylinder volume per unit bore area (gas height), for the pressure model
const V_TDC = DECK - (pinY(0) + PIN_TO_CROWN) + 0.065;
const V_BDC = DECK - (pinY(Math.PI) + PIN_TO_CROWN) + 0.065;

function pressure(c, V) {
  const pComp = 0.95 * Math.pow(V_BDC / V, 1.3);
  if (c < 180) return 0.95;
  if (c <= 360) return pComp;
  if (c < 540) {
    const burn = sm(360, 378, c);
    const p = pComp * (1 - burn) + 4 * pComp * burn;
    return p + (1.1 - p) * sm(EVO, 560, c);
  }
  return 1.1;
}

function strokeName(c) {
  return c < 180 ? 'Intake' : c < 360 ? 'Compression' : c < 540 ? 'Power' : 'Exhaust';
}

export default {
  title: 'Four-stroke petrol engine',
  kind: '3d',
  steps: [
    {
      title: 'The engine in section',
      caption: 'A single-cylinder petrol engine cut in half. The connecting rod turns the piston’s up-and-down motion into rotation of the crankshaft. Two overhead camshafts open the valves; the spark plug sits in the middle of the head.',
      duration: 1.5,
      camera: { pos: [2.4, 2.7, 9.3], target: [0, 1.32, 0] },
    },
    {
      title: 'Intake stroke (0° → 180°)',
      caption: 'The piston moves down from TDC with the intake valve open. Pressure in the cylinder falls below atmospheric, so fresh air–fuel mixture (blue) rushes in. The valve stays open a little past BDC so the charge keeps filling.',
      duration: 3.2,
      camera: { pos: [1.2, 2.5, 8.4], target: [0, 1.42, 0] },
    },
    {
      title: 'Compression stroke (180° → 360°)',
      caption: 'Both valves are now closed. The rising piston squeezes the mixture into the small space above it (compression ratio about 8 : 1 here), so its pressure and temperature rise.',
      duration: 3.2,
    },
    {
      title: 'Power stroke (360° → 540°)',
      caption: 'The spark plug fires at TDC. The burning gas (orange) reaches about 50 bar and drives the piston down: the only stroke that delivers work to the crankshaft. The exhaust valve opens just before BDC.',
      duration: 3.2,
    },
    {
      title: 'Exhaust stroke (540° → 720°)',
      caption: 'The exhaust valve is open. The rising piston pushes the burnt gas (grey) out through the exhaust port. At TDC the intake valve is just starting to open again for the next cycle.',
      duration: 3.2,
    },
    {
      title: 'Two crank turns per cycle: camshaft at half speed',
      caption: 'One cycle takes 720° of crank rotation, but each valve opens only once. So the camshafts turn at half crank speed: seen here from behind, the cam sprockets have twice as many teeth as the crank sprocket.',
      duration: 8,
      camera: { pos: [-3.0, 2.4, -8.6], target: [0, 1.32, -0.5] },
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;
    const s = { extra: 0 };

    const ironMat = kit.mat.castIron();
    const alu = kit.mat.aluminium();
    const twoMat = (mesh, side) => {
      mesh.material = [kit.mat.section(), side];
      return mesh;
    };

    // ------------------------------------------------------------ cylinder block
    const block = kit.revolve([[0.4, 0.72], [0.58, 0.72], [0.58, DECK], [0.4, DECK]], { cut: 180, material: ironMat });
    ctx.add(block);

    // crankcase: U-shaped section (front face hatched) + back wall
    const cav = [];
    for (let i = 0; i <= 24; i++) {
      const a = (-16 - (i / 24) * 148) * (Math.PI / 180); // from −16° round the bottom to −164°
      cav.push([Math.cos(a) * 0.72, Math.sin(a) * 0.72]);
    }
    const ccOutline = [
      [-0.85, -0.88], [0.85, -0.88], [0.85, 0.72], [0.4, 0.72], [0.4, 0.6], [0.72, 0.6],
      ...cav,
      [-0.72, 0.6], [-0.4, 0.6], [-0.4, 0.72], [-0.85, 0.72],
    ];
    const crankcase = twoMat(kit.extrude(ccOutline, { depth: 0.6, bevel: 0 }), ironMat);
    crankcase.position.z = -0.3;
    const ccBack = kit.extrude([[-0.85, -0.88], [0.85, -0.88], [0.85, 0.72], [-0.85, 0.72]], { depth: 0.06, material: ironMat });
    ccBack.position.z = -0.63;
    ctx.add(crankcase, ccBack);

    // ------------------------------------------------------------ cylinder head (pent roof, two ports)
    const wall = (sg) => {
      const S = seat(sg), A = axisOf(sg), O = outOf(sg);
      const eIn = add(S, O, -0.13), eOut = add(S, O, 0.13);
      return {
        eIn, eOut,
        inner: quad(eIn, add(eIn, A, 0.35), [0.75 * sg, 2.62]),
        outer: quad(eOut, add(eOut, A, 0.12), [0.75 * sg, 2.4]),
      };
    };
    const WI = wall(-1), WE = wall(1);
    const headMain = [
      [-0.75, 2.8],
      ...WI.inner.slice().reverse(),
      [0, ROOF_PEAK],
      ...WE.inner,
      [0.75, 2.8],
    ];
    const sliver = (W, sg) => [W.eOut, [0.4 * sg, DECK], [0.75 * sg, DECK], ...W.outer.slice(1).reverse().slice(0, -1)];
    const headFront = kit.group(
      twoMat(kit.extrude(headMain, { depth: 0.25, bevel: 0 }), alu),
      twoMat(kit.extrude(sliver(WI, -1), { depth: 0.25, bevel: 0 }), alu),
      twoMat(kit.extrude(sliver(WE, 1), { depth: 0.25, bevel: 0 }), alu),
    );
    headFront.position.z = -0.125;
    const headBack = kit.extrude(
      [[-0.75, DECK], [-0.4, DECK], [0, ROOF_PEAK], [0.4, DECK], [0.75, DECK], [0.75, 2.8], [-0.75, 2.8]],
      { depth: 0.17, bevel: 0, material: kit.mat.aluminium() },
    );
    headBack.position.z = -0.335;
    const headRear = kit.extrude([[-0.75, DECK], [0.75, DECK], [0.75, 2.8], [-0.75, 2.8]], { depth: 0.2, bevel: 0.01, material: kit.mat.aluminium() });
    headRear.position.z = -0.52;
    ctx.add(headFront, headBack, headRear);

    // inlet and exhaust runners continuing the ports
    for (const sg of [-1, 1]) {
      const x0 = 0.75 * sg, x1 = 1.3 * sg;
      const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      const top = twoMat(kit.extrude([[lo, 2.62], [hi, 2.62], [hi, 2.69], [lo, 2.69]], { depth: 0.25, bevel: 0 }), alu);
      const bot = twoMat(kit.extrude([[lo, 2.33], [hi, 2.33], [hi, 2.4], [lo, 2.4]], { depth: 0.25, bevel: 0 }), alu);
      top.position.z = bot.position.z = -0.125;
      const back = kit.extrude([[lo, 2.4], [hi, 2.4], [hi, 2.62], [lo, 2.62]], { depth: 0.05, bevel: 0, material: kit.mat.darkSteel() });
      back.position.z = -0.22;
      ctx.add(top, bot, back);
    }

    // ------------------------------------------------------------ gas in the cylinder
    const gasMat = kit.mat.fluid(theme.flow, 0.55);
    gasMat.depthWrite = false;
    const gasSlab = kit.extrude([[-0.398, 0], [0.398, 0], [0.398, 1], [-0.398, 1]], { depth: 0.4, bevel: 0, material: gasMat });
    gasSlab.position.z = -0.205;
    const gasRoof = kit.extrude([[-0.4, DECK], [0.4, DECK], [0, ROOF_PEAK - 0.005]], { depth: 0.4, bevel: 0, material: gasMat });
    gasRoof.position.z = -0.205;
    gasSlab.castShadow = gasRoof.castShadow = false;
    ctx.add(gasSlab, gasRoof);

    // ------------------------------------------------------------ piston
    const piston = kit.group();
    const pistonBody = kit.revolve(
      [
        [0, 0.17], [0.33, 0.17], [0.33, -0.3], [0.395, -0.3], [0.395, 0.12], [0.375, 0.12], [0.375, 0.145],
        [0.395, 0.145], [0.395, 0.18], [0.375, 0.18], [0.375, 0.205], [0.395, 0.205], [0.395, PIN_TO_CROWN], [0, PIN_TO_CROWN],
      ],
      { cut: 180, material: kit.mat.aluminium() },
    );
    const gPin = kit.cylinder({ radius: 0.05, height: 0.4, material: kit.mat.steel() });
    gPin.rotation.x = Math.PI / 2;
    gPin.position.z = -0.13;
    piston.add(pistonBody, gPin);
    ctx.add(piston);

    // ------------------------------------------------------------ connecting rod (big end at origin, small end at +Y·L)
    const rod = kit.group();
    const rodMat = kit.mat.steel();
    rod.add(
      kit.extrude(kit.circle(0.16), { depth: 0.1, holes: [kit.circle(0.095)], material: rodMat }),
      kit.extrude([[-0.065, 0.12], [0.065, 0.12], [0.045, L - 0.07], [-0.045, L - 0.07]], { depth: 0.08, material: rodMat }),
    );
    const small = kit.extrude(kit.circle(0.09), { depth: 0.1, holes: [kit.circle(0.052)], material: rodMat });
    small.position.y = L;
    rod.add(small);
    ctx.add(rod);

    // ------------------------------------------------------------ crankshaft (overhung crank, web behind the rod)
    const crank = kit.group();
    const cw = [];
    for (let i = 0; i <= 20; i++) {
      const a = ((200 + (i / 20) * 140) * Math.PI) / 180;
      cw.push([Math.cos(a) * 0.55, Math.sin(a) * 0.55]);
    }
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      cw.push([Math.cos(a) * 0.17, 0.4 + Math.sin(a) * 0.17]);
    }
    const web = kit.extrude(cw, { depth: 0.08, material: kit.mat.darkSteel() });
    web.position.z = -0.14;
    const crankPin = kit.cylinder({ radius: 0.09, height: 0.22, material: kit.mat.steel() });
    crankPin.rotation.x = Math.PI / 2;
    crankPin.position.set(0, R, -0.04);
    const journal = kit.cylinder({ radius: 0.1, height: 0.72, material: kit.mat.steel() });
    journal.rotation.x = Math.PI / 2;
    journal.position.z = -0.54;
    const crankSprocket = kit.gear({ teeth: 18, module: (2 * P_SPROCKET_R) / 18, width: 0.07, bore: 0.05, material: kit.mat.brass() });
    crankSprocket.position.z = Z_DRIVE;
    const crankMark = kit.box([0.04, 0.09, 0.02], { radius: 0.006, material: kit.mat.glow(theme.accent, 1.4) });
    crankMark.position.set(0, 0.1, Z_DRIVE - 0.045);
    crank.add(web, crankPin, journal, crankSprocket, crankMark);
    ctx.add(crank);

    // ------------------------------------------------------------ valve trains
    const camPts = [];
    for (let i = 0; i < 120; i++) {
      const phi = -180 + (i / 120) * 360; // degrees from the nose
      const u = (phi + VALVE_DUR / 4) / (VALVE_DUR / 2);
      const r = CAM_BASE + (u >= 0 && u <= 1 ? LIFT_MAX * Math.pow(Math.sin(Math.PI * u), 1.5) : 0);
      const a = ((90 + phi) * Math.PI) / 180;
      camPts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    function valveTrain(sg) {
      const frame = kit.group(); // origin at the seat, +Y along the valve axis
      frame.position.set(...seat(sg), 0);
      frame.rotation.z = -sg * BETA;
      const moving = kit.group();
      const valve = kit.revolve(
        [[0, -0.01], [0.15, -0.01], [0.15, 0.015], [0.09, 0.06], [0.03, 0.11], [0.028, 0.78], [0, 0.78]],
        { material: sg < 0 ? kit.mat.steel() : kit.mat.darkSteel() },
      );
      const retainer = kit.cylinder({ radius: 0.075, height: 0.02, material: kit.mat.darkSteel() });
      retainer.position.y = 0.75;
      const bucket = kit.cylinder({ radius: 0.085, height: 0.12, material: kit.mat.steel() });
      bucket.position.y = 0.84;
      moving.add(valve, retainer, bucket);
      const spring = kit.spring({ radius: 0.062, wire: 0.012, turns: 7, length: 0.3 });
      spring.position.y = 0.45;
      frame.add(moving, spring);

      const cc = camCentre(sg);
      const cam = kit.group();
      cam.position.set(cc[0], cc[1], 0);
      const lobe = kit.extrude(camPts, { depth: 0.12, material: kit.mat.darkSteel() });
      const shaft = kit.cylinder({ radius: 0.045, height: 0.92, material: kit.mat.steel() });
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = -0.44;
      const sprocket = kit.gear({ teeth: 36, module: (4 * P_SPROCKET_R) / 36, width: 0.07, bore: 0.06, material: kit.mat.brass() });
      sprocket.position.z = Z_DRIVE;
      const mark = kit.box([0.05, 0.1, 0.02], { radius: 0.006, material: kit.mat.glow(theme.accent, 1.4) });
      mark.position.set(0, 0.2, Z_DRIVE - 0.045);
      cam.add(lobe, shaft, sprocket, mark);
      // bearing pedestal on top of the head
      const ped = kit.box([0.2, cc[1] - 2.8 + 0.06, 0.1], { radius: 0.015, material: kit.mat.aluminium() });
      ped.position.set(cc[0], (cc[1] + 0.06 + 2.8) / 2, -0.45);
      ctx.add(frame, cam, ped);
      return { frame, moving, spring, cam, valve, sprocket };
    }
    const vIn = valveTrain(-1);
    const vEx = valveTrain(1);

    // ------------------------------------------------------------ spark plug
    const plug = kit.group();
    const plugThread = kit.cylinder({ radius: 0.045, height: 0.58, material: kit.mat.steel() });
    plugThread.position.y = 2.51;
    const plugHex = kit.revolve([[0, 0], [0.08, 0], [0.08, 0.1], [0, 0.1]], { segments: 6, material: kit.mat.steel() });
    plugHex.position.y = 2.8;
    const insulator = kit.cylinder({ radius: 0.042, height: 0.32, material: kit.mat.plastic(0xf2f0ea) });
    insulator.position.y = 3.06;
    const terminal = kit.cylinder({ radius: 0.022, height: 0.08, material: kit.mat.steel() });
    terminal.position.y = 3.25;
    plug.add(plugThread, plugHex, insulator, terminal);
    const sparkMat = kit.mat.glow(0xfff1c0, 4);
    sparkMat.transparent = true;
    const spark = kit.sphere(0.06, sparkMat);
    spark.position.set(0, 2.2, 0.08);
    spark.castShadow = false;
    ctx.add(plug, spark);

    // ------------------------------------------------------------ timing belt (behind the engine)
    const circ = (cx, cy, r, n) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * 2 * Math.PI) * r, cy + Math.sin((i / n) * 2 * Math.PI) * r]);
    const ccI = camCentre(-1), ccE = camCentre(1);
    const cloud = [...circ(0, 0, P_SPROCKET_R + 0.015, 20), ...circ(ccI[0], ccI[1], 2 * P_SPROCKET_R + 0.015, 30), ...circ(ccE[0], ccE[1], 2 * P_SPROCKET_R + 0.015, 30)];
    cloud.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [], upper = [];
    for (const p of cloud) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
      lower.push(p);
    }
    for (const p of cloud.slice().reverse()) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
      upper.push(p);
    }
    const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)]; // CCW
    const dense = [];
    for (let i = 0; i < hull.length; i++) {
      const a = hull[i], b = hull[(i + 1) % hull.length];
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12));
      for (let k = 0; k < n; k++) dense.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, Z_DRIVE]);
    }
    const belt = kit.pipe(dense, { radius: 0.018, closed: true, tension: 0.5, material: kit.mat.rubber() });
    const beltCurve = belt.userData.curve;
    const beltLen = beltCurve.getLength();
    const beltTeeth = kit.flow(beltCurve, { count: 70, size: 0.022, color: theme.accent, jitter: 0 });
    ctx.add(belt, beltTeeth);

    // ------------------------------------------------------------ gas flow particles
    const ZP = 0.2;
    const inPath = [[-1.3, 2.51], [-0.75, 2.51], [-0.5, 2.45], [-0.37, 2.33], [-0.335, 2.15], [-0.3, 2.0], [-0.17, 1.94], [0.0, 1.93]].map(([x, y]) => [x, y, ZP]);
    const exPath = inPath.map(([x, y, z]) => [-x, y, z]).reverse();
    const inFlow = kit.flow(inPath, { count: 34, size: 0.028, color: theme.flow });
    const exFlow = kit.flow(exPath, { count: 34, size: 0.03, color: 0x9aa1a8 });
    ctx.add(inFlow, exFlow);

    // ------------------------------------------------------------ gas-force arrows on the piston crown
    const fArrows = [kit.arrow({ color: theme.force, thickness: 0.03 }), kit.arrow({ color: theme.force, thickness: 0.03 })];
    fArrows.forEach((a) => ctx.add(a));

    // ------------------------------------------------------------ labels
    s.labels = [
      ctx.label(plug, 'Spark plug', { steps: [0], at: [0, 3.27, 0], offset: [0, -60] }),
      ctx.label(vIn.moving, 'Intake valve', { steps: [0], at: [0, 0.35, 0.03], offset: [-170, -40] }),
      ctx.label(vEx.moving, 'Exhaust valve', { steps: [0], at: [0, 0.35, 0.03], offset: [170, -40] }),
      ctx.label(vIn.cam, 'Camshaft (½ crank speed)', { steps: [0], at: [-0.1, 0.12, 0.06], offset: [-150, -50] }),
      ctx.label([0.5, 1.5, 0], 'Cylinder', { steps: [0], offset: [190, -20] }),
      ctx.label(piston, 'Piston', { steps: [0], at: [0.39, 0.1, 0], offset: [210, 10] }),
      ctx.label(rod, 'Connecting rod', { steps: [0], at: [0, 0.7, 0.05], offset: [-220, 30] }),
      ctx.label(crankPin, 'Crankshaft', { steps: [0], at: [0, 0, 0.1], offset: [230, 30] }),
      ctx.label(web, 'Counterweight', { steps: [0], at: [0, -0.4, 0.05], offset: [-200, 40] }),
      ctx.label([-1.25, 2.51, 0], 'Air–fuel mixture in', { steps: [0, 1], offset: [-40, -70], color: theme.flow }),
      ctx.label([1.25, 2.51, 0], 'Exhaust out', { steps: [0, 4], offset: [40, 80] }),
      ctx.label(vIn.moving, 'Intake valve', { steps: [1], at: [0, 0.35, 0.03], offset: [-170, -40], color: theme.accent }),
      ctx.label([0, 2.15, 0.05], 'Both valves closed', { steps: [2], offset: [-280, -150], color: theme.accent }),
      ctx.label([0, 2.2, 0.08], 'Spark plug fires at TDC', { steps: [3], offset: [-250, -120], color: theme.accent }),
      ctx.label(vEx.moving, 'Exhaust valve', { steps: [4], at: [0, 0.35, 0.03], offset: [190, 20], color: theme.accent }),
      ctx.label(crankSprocket, 'Crank sprocket, 18 teeth', { steps: [5], at: [0.2, -0.05, 0], offset: [-150, 70] }),
      ctx.label(vIn.sprocket, 'Cam sprocket, 36 teeth', { steps: [5], at: [0.2, 0.25, 0], offset: [-160, -50] }),
    ];
    s.forceLabel = ctx.label([0.22, 1.5, 0.12], 'Gas force on piston', { steps: [3], offset: [190, 0], color: theme.force });

    Object.assign(s, { piston, rod, crank, vIn, vEx, gasSlab, gasMat, spark, sparkMat, inFlow, exFlow, beltTeeth, beltLen, fArrows, crankSprocket, plug });
    s.cBlue = new THREE.Color(theme.flow);
    s.cBright = new THREE.Color(0xa8ecff);
    s.cFlash = new THREE.Color(0xffd890);
    s.cHot = new THREE.Color(0xff7a1a);
    s.cGrey = new THREE.Color(0x7f868e);
    s.tmp = new THREE.Color();
    return s;
  },

  update(ctx, s, f) {
    const { theme } = ctx;

    // ---- the one driving variable: crank angle θ (degrees)
    if (f.step === 5 && f.t >= 1) s.extra += f.dt * 90; // keep running once the demo cycle is done
    else s.extra = 0;
    const thetaDeg = f.track([0, 180, 360, 540, 720, 1440]) + s.extra;
    const c = mod(thetaDeg, 720);
    const th = (thetaDeg * Math.PI) / 180;

    // ---- slider-crank
    s.crank.rotation.z = -th; // clockwise seen from the front
    const cpx = R * Math.sin(th), cpy = R * Math.cos(th);
    const yPin = pinY(th);
    s.piston.position.y = yPin;
    s.rod.position.set(cpx, cpy, 0);
    s.rod.rotation.z = Math.atan2(cpx, yPin - cpy); // +Y of the rod points at the piston pin
    const crown = yPin + PIN_TO_CROWN;

    // ---- valves and camshafts (ψ = θ/2)
    const psi = thetaDeg / 2;
    const liftI = liftAt(c, IVO), liftE = liftAt(c, EVO);
    for (const [v, lift, sg] of [[s.vIn, liftI, -1], [s.vEx, liftE, 1]]) {
      v.moving.position.y = -lift;
      v.spring.setLength(0.74 - lift - 0.45);
      const noseAtMax = 180 + sg * (180 / Math.PI) * BETA; // nose points down the valve axis at max lift
      const psiMax = (sg < 0 ? IVO : EVO) / 2 + VALVE_DUR / 4;
      v.cam.rotation.z = (-(psi - psiMax + noseAtMax) * Math.PI) / 180;
    }

    // ---- gas state
    const V = DECK - crown + 0.065;
    const p = pressure(c, V);
    const col = s.tmp;
    let intensity;
    if (c < 60) {
      col.copy(s.cGrey).lerp(s.cBlue, sm(0, 60, c));
      intensity = 0.25;
    } else if (c < 180) {
      col.copy(s.cBlue);
      intensity = 0.3;
    } else if (c <= 360) {
      const k = sm(180, 360, c);
      col.copy(s.cBlue).lerp(s.cBright, k);
      intensity = 0.3 + 0.9 * k * k;
    } else if (c < 540) {
      const flash = sm(360, 368, c) * (1 - sm(372, 420, c));
      col.copy(s.cHot).lerp(s.cFlash, flash);
      intensity = 0.9 + 2.6 * flash + 0.8 * (1 - sm(380, 540, c));
      const blow = sm(EVO, 565, c);
      col.lerp(s.cGrey, blow);
      intensity = intensity * (1 - blow) + 0.2 * blow;
    } else if (c < 600) {
      col.copy(s.cHot).lerp(s.cGrey, sm(EVO, 565, c));
      intensity = 0.2 + 0.7 * (1 - sm(EVO, 565, c));
    } else {
      col.copy(s.cGrey);
      intensity = 0.2;
    }
    s.gasMat.color.copy(col);
    s.gasMat.emissive.copy(col);
    s.gasMat.emissiveIntensity = intensity;
    s.gasSlab.position.y = crown;
    s.gasSlab.scale.y = Math.max(DECK - crown, 0.001);

    // ---- spark
    const sparkOn = c > 360.5 && c < 378 ? 1 - sm(370, 378, c) : 0;
    s.spark.visible = sparkOn > 0.02;
    s.sparkMat.opacity = sparkOn;
    s.spark.scale.setScalar(0.6 + 0.8 * sparkOn);

    // ---- flows
    s.inFlow.update(f.time, 0.35, sm(0.3, 0.75, liftI / LIFT_MAX));
    s.exFlow.update(f.time, 0.35, sm(0.3, 0.75, liftE / LIFT_MAX));
    s.beltTeeth.update(-(P_SPROCKET_R * th) / s.beltLen, 1, f.visible([5]));

    // ---- gas force on the piston (length ∝ gauge pressure; 50 bar ≈ 0.9 units)
    const showF = f.visible([2, 3]);
    const len = Math.max((p - 1) * 0.018, 0);
    s.fArrows.forEach((a, i) => {
      a.set([i ? 0.22 : -0.22, crown - 0.08, 0.14], [0, -1, 0], Math.max(len, 0.001));
      a.opacity = len > 0.03 ? showF : 0;
    });
    s.forceLabel.opacity = len > 0.03 ? 1 : 0;

    // ---- highlights
    if (f.step === 1) ctx.highlight([s.vIn.moving]);
    if (f.step === 3) ctx.highlight([s.plug]);
    if (f.step === 4) ctx.highlight([s.vEx.moving]);
    if (f.step === 5) ctx.highlight([s.crankSprocket, s.vIn.sprocket, s.vEx.sprocket]);

    // ---- HUD
    if (f.step >= 1) {
      // at a dead centre, name the stroke that has just been completed
      ctx.hud.note('stroke', `${strokeName(f.step < 5 ? mod(thetaDeg - 0.01, 720) : c)} stroke`);
      ctx.hud.value('theta', 'Crank angle θ', c, '°', 0);
      ctx.hud.value('psi', 'Camshaft angle θ/2', mod(psi, 360), '°', 0);
      ctx.hud.value('p', 'Cylinder pressure', p, 'bar', 1);
      if (f.step === 5) ctx.hud.math('half', 'N_{cam} = \\dfrac{N_{crank}}{2} = N_{crank}\\,\\dfrac{18}{36}');
      else ctx.hud.remove('half');
    } else ctx.hud.clear();
  },
};
