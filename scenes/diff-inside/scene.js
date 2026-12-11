// Inside the differential: a real open bevel-gear differential in its axle housing, opened up, taken apart,
// then run straight ahead, round a corner, and with one wheel held.
//
// Seen from BEHIND the car: left wheel on the left (-x), right wheel on the right (+x), the engine's shaft
// comes in from the front of the car (-z). Colours: blue = left side, orange = right side, silver = planets.
//
// All gears share one apex at the origin (that is how bevel gears mesh), and every angle follows from two
// numbers, the cage's angle and the left/right difference:
//   left = cage - diff,  right = cage + diff,  planet spin on its pin = diff × (side teeth / planet teeth),
//   pinion = cage × (ring teeth / pinion teeth).

const SIDE_T = 16, PLANET_T = 10; // side (sun) gears, planet gears
const RING_T = 37, PINION_T = 10; // final drive 3.7 : 1
const M_IN = 0.075; // module of the gears in the cage
const M_FD = 2.9 / RING_T; // module of ring and pinion
const RPM = 100; // "cage speed" shown to the class
const HUB_X = 2.75;
const DUR = [2, 7.1, 10, 14.4, 15.6, 15.2, 13.9, 10.4, 3];
const [S_OPEN, S_BARE, S_APART, S_DRIVE, S_STRAIGHT, S_TURN, S_HOLD, S_TRY] = [1, 2, 3, 4, 5, 6, 7, 8];

export default {
  title: 'Inside the differential',
  kind: '3d',
  params: {
    steer: { label: 'Steer: left ← → right', min: -100, max: 100, value: 40, step: 1 },
    tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'The back axle', caption: 'Seen from behind: the engine’s shaft comes in at the front; the bulge in the middle is the differential.', duration: DUR[0], camera: { pos: [9.5, 7.5, 22], target: [0, -0.2, -0.6] } },
    { title: 'Take off the cover', caption: 'Undo the bolts, pull off the cover: a large gear with a steel cage bolted to its side.', duration: DUR[1], camera: { pos: [1.1, 1.7, 8.0], target: [0.1, -0.1, 0] } },
    { title: 'The main parts', caption: 'The small pinion (on the engine’s shaft) drives the big ring gear. The ring gear turns the cage.', duration: DUR[2], camera: { pos: [3.6, 2.9, 5.6], target: [-0.1, -0.1, -0.6] } },
    { title: 'Taken apart', caption: 'Inside the cage: a pin with two planet gears that spin freely on it, and two side gears, one for each wheel.', duration: DUR[3], camera: { pos: [0.9, 4.2, 13.2], target: [-0.35, 0.1, -0.5] } },
    { title: 'The engine turns the ring gear', caption: 'The drive turns a corner, out towards the wheels. 10 teeth drive 37, so it turns 3.7 times slower and pushes 3.7 times harder.', duration: DUR[4], camera: { pos: [2.6, 5.6, 3.4], target: [-0.2, 0, -0.8] } },
    { title: 'Driving straight: all as one', caption: 'The cage carries the planets round; they push both side gears equally. The planets do not spin on their pin.', duration: DUR[5], camera: { pos: [1.5, 1.9, 6.4], target: [0, 0, 0] } },
    { title: 'Turning left: the planets roll', caption: 'The left wheel slows, the planets roll round the slower blue gear and push the orange gear faster. What one loses, the other gains.', duration: DUR[6], camera: { pos: [0.9, 2.2, 5.2], target: [0, 0, 0] } },
    { title: 'Stop one wheel', caption: 'With the left wheel held still, the right wheel turns at twice the speed of the cage.', duration: DUR[7], camera: { pos: [1.5, 1.9, 6.4], target: [0, 0, 0] } },
    { title: 'Your turn', caption: 'Drag the slider to steer, and watch the planets.', duration: DUR[8] },
  ],

  async setup(ctx) {
    const { THREE, kit, theme } = ctx;
    const std = (o) => new THREE.MeshStandardNodeMaterial(o);
    const mat = {
      left: std({ color: 0x4f9cec, metalness: 0.72, roughness: 0.3 }),
      right: std({ color: 0xf08a45, metalness: 0.72, roughness: 0.3 }),
      planet: std({ color: 0xeef1f5, metalness: 0.9, roughness: 0.2 }),
      drive: std({ color: 0xa3abb6, metalness: 0.95, roughness: 0.28 }),
      pin: std({ color: 0xd9b25a, metalness: 0.85, roughness: 0.28 }),
      cage: std({ color: 0x6b7683, metalness: 0.75, roughness: 0.42, transparent: true }),
      housing: std({ color: 0x586472, metalness: 0.35, roughness: 0.55, transparent: true, side: THREE.DoubleSide }),
      face: std({ color: 0x8f99a5, metalness: 0.8, roughness: 0.4, transparent: true }),
      cageBolt: std({ color: 0xb9c0c9, metalness: 0.95, roughness: 0.3, transparent: true }),
      bolt: std({ color: 0xb9c0c9, metalness: 0.95, roughness: 0.3, transparent: true }),
      bronze: std({ color: 0xb98243, metalness: 0.85, roughness: 0.35 }),
    };
    const xRev = (profile, material, o = {}) => {
      const m = kit.revolve(profile, { material, ...o });
      m.rotation.z = -Math.PI / 2; // turned about Y -> about X (profile height becomes x)
      return kit.group(m);
    };
    const xCyl = (radius, x0, x1, material, inner) => {
      const c = kit.cylinder({ radius, height: Math.abs(x1 - x0), inner, material });
      c.rotation.z = Math.PI / 2;
      c.position.x = (x0 + x1) / 2;
      return c;
    };
    const zCyl = (radius, z0, z1, material, inner) => {
      const c = kit.cylinder({ radius, height: Math.abs(z1 - z0), inner, material });
      c.rotation.x = Math.PI / 2;
      c.position.z = (z0 + z1) / 2;
      return c;
    };

    // ================================================================ the rotating parts
    // ---- cage: left end (with the ring gear's flange), two arms that hold the pin, right end
    const cage = kit.group(); // turns about x
    const cageA = kit.group(), cageB = kit.group();
    cageA.add(xRev([[0.18, -1.3], [0.4, -1.3], [0.4, -0.92], [0.56, -0.82], [0.92, -0.78], [1.24, -0.78], [1.24, -0.68], [0.95, -0.68], [0.95, -0.56], [0.31, -0.56], [0.31, -0.7], [0.18, -0.7]], mat.cage));
    for (const a of [90, 270]) {
      const arm = kit.extrude(kit.arcBand(0.8, 0.95, a - 33, a + 33, 28), { depth: 1.14, bevel: 0.012, material: mat.cage });
      arm.rotation.y = Math.PI / 2;
      const boss = kit.cylinder({ radius: 0.2, height: 0.1, inner: 0.115, material: mat.cage });
      boss.position.y = a === 90 ? 0.97 : -0.97;
      cageA.add(arm, boss);
    }
    cageB.add(xRev([[0.31, 0.56], [0.95, 0.56], [0.95, 0.68], [0.56, 0.82], [0.4, 0.92], [0.4, 1.3], [0.18, 1.3], [0.18, 0.7], [0.31, 0.7]], mat.cage));
    for (let k = 0; k < 8; k++) {
      const b = kit.bolt({ radius: 0.042, length: 0.2, material: mat.cageBolt });
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      b.position.set(0.69, Math.cos(a) * 0.84, Math.sin(a) * 0.84);
      b.rotation.y = Math.PI / 2;
      cageB.add(b);
    }
    // ---- ring gear (crown wheel), bolted to the cage's flange
    const ringG = kit.group();
    const ring = kit.bevelGear({ teeth: RING_T, mate: PINION_T, module: M_FD, face: 0.4, bore: 0.98, backing: 0.12, spiral: 35, material: mat.drive });
    ring.rotation.y = -Math.PI / 2; // own axis -> -x
    ringG.add(ring);
    const ringBolts = kit.group();
    for (let k = 0; k < 10; k++) {
      const b = kit.bolt({ radius: 0.048, length: 0.2, material: mat.cageBolt });
      const a = (k / 10) * Math.PI * 2;
      b.position.set(-0.78, Math.cos(a) * 1.11, Math.sin(a) * 1.11);
      b.rotation.y = -Math.PI / 2;
      ringBolts.add(b);
    }
    // ---- pin and planets
    const pin = kit.cylinder({ radius: 0.112, height: 2.04, material: mat.pin });
    const planets = [1, -1].map((s) => {
      const g = kit.group();
      g.rotation.x = (-s * Math.PI) / 2; // own axis -> ±y
      const gear = kit.bevelGear({ teeth: PLANET_T, mate: SIDE_T, module: M_IN, face: 0.24, bore: 0.113, backing: 0.06, material: mat.planet });
      const washer = kit.cylinder({ radius: 0.27, height: 0.03, inner: 0.115, material: mat.bronze });
      washer.rotation.x = Math.PI / 2;
      washer.position.z = 0.728;
      g.add(gear, washer);
      return { g, gear, s };
    });
    cage.add(cageA, cageB, ringG, ringBolts, pin, ...planets.map((p) => p.g));

    // ---- side gears with their shafts and hubs (one per wheel)
    const sides = [-1, 1].map((s) => {
      const m = s < 0 ? mat.left : mat.right;
      const axis = kit.group();
      axis.rotation.y = (s * Math.PI) / 2; // own axis -> ±x
      const turn = kit.group(); // spin with rotation.z
      const gear = kit.bevelGear({ teeth: SIDE_T, mate: PLANET_T, module: M_IN, face: 0.24, bore: 0.16, backing: 0.08, hubRadius: 0.3, hubLength: 0.12, material: m });
      gear.rotation.z = Math.PI / SIDE_T; // a gap faces each planet tooth
      const shaftG = kit.group();
      const shaft = zCyl(0.142, 0.4, HUB_X, m);
      const spline = kit.gear({ teeth: 26, module: 0.0118, width: 0.5, material: m });
      spline.position.z = 0.64;
      const flange = kit.cylinder({ radius: 0.62, height: 0.11, chamfer: 0.02, material: m });
      flange.rotation.x = Math.PI / 2;
      flange.position.z = HUB_X;
      const nose = kit.cylinder({ radius: 0.24, height: 0.16, chamfer: 0.03, material: m });
      nose.rotation.x = Math.PI / 2;
      nose.position.z = HUB_X + 0.1;
      shaftG.add(shaft, spline, flange, nose);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const stud = kit.bolt({ radius: 0.045, length: 0.2, material: mat.bolt });
        stud.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, HUB_X + 0.06);
        shaftG.add(stud);
      }
      turn.add(gear, shaftG);
      axis.add(turn);
      return { axis, turn, gear, shaftG, s };
    });

    // ---- cage bearings
    const bearings = [-1, 1].map((s) => {
      const b = kit.bearing({ inner: 0.4, outer: 0.7, width: 0.26, rollers: 18 });
      b.rotation.y = (s * Math.PI) / 2;
      b.position.x = s * 1.1;
      return b;
    });

    // ---- pinion with its shaft, bearings and the flange the propeller shaft bolts to
    const pinion = kit.group(); // moved as a whole when taken apart
    const pinionTurn = kit.group();
    pinionTurn.rotation.y = Math.PI; // own axis -> -z (towards the front of the car)
    const pinGear = kit.bevelGear({ teeth: PINION_T, mate: RING_T, module: M_FD, face: 0.4, bore: 0.02, backing: 0.06, hubRadius: 0.2, hubLength: 0.1, spiral: -35, material: mat.drive });
    const pinSpin = kit.group(pinGear, zCyl(0.2, 1.55, 2.95, mat.drive));
    const coFlange = kit.group(zCyl(0.42, 2.95, 3.07, mat.drive), zCyl(0.24, 2.8, 2.95, mat.drive));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const b = kit.bolt({ radius: 0.045, length: 0.2, material: mat.bolt });
      b.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 3.07);
      coFlange.add(b);
    }
    // universal joint and propeller shaft
    const prop = kit.group();
    const fork = (z, rot) => {
      const g = kit.group();
      for (const s of [-1, 1]) {
        const ear = kit.box([0.1, 0.2, 0.34], { radius: 0.03, material: mat.drive });
        ear.position.set(s * 0.22, 0, z);
        g.add(ear);
      }
      g.rotation.z = rot;
      return g;
    };
    const crossA = kit.cylinder({ radius: 0.06, height: 0.5, material: mat.bolt });
    crossA.rotation.z = Math.PI / 2;
    const crossB = kit.cylinder({ radius: 0.06, height: 0.5, material: mat.bolt });
    const cross = kit.group(crossA, crossB);
    cross.position.z = 3.42;
    prop.add(zCyl(0.4, 3.08, 3.18, mat.drive), fork(3.33, 0), cross, fork(3.52, Math.PI / 2), zCyl(0.26, 3.6, 3.74, mat.drive), zCyl(0.2, 3.7, 6.6, mat.drive));
    pinSpin.add(coFlange, prop);
    const pBearA = kit.bearing({ inner: 0.2, outer: 0.44, width: 0.24, rollers: 14 });
    pBearA.position.z = 1.86;
    const pBearB = kit.bearing({ inner: 0.2, outer: 0.44, width: 0.24, rollers: 14 });
    pBearB.position.z = 2.5;
    pinionTurn.add(pinSpin, pBearA, pBearB);
    pinion.add(pinionTurn);
    // pinion: local rotation z; a tooth points at the ring gear's gap when both are at 0

    ctx.add(cage, ...sides.map((x) => x.axis), ...bearings, pinion);

    // ================================================================ the housing (an axle casing, with its rear cover)
    const housing = kit.group();
    const zRev = (profile, material, o = {}) => {
      const m = kit.revolve(profile, { material, ...o });
      m.rotation.x = Math.PI / 2; // turned about Y -> about Z
      return m;
    };
    housing.add(zRev([[1.95, 0.95], [1.95, -0.6], [1.8, -1.02], [1.25, -1.46], [0.66, -1.68], [0.6, -2.62], [0.68, -2.7], [0.68, -2.8], [0.46, -2.8], [0.46, -1.6], [1.1, -1.3], [1.66, -0.9], [1.82, -0.55], [1.82, 0.95]], mat.housing));
    housing.add(zRev([[1.82, 0.84], [2.2, 0.84], [2.2, 0.95], [1.82, 0.95]], mat.housing));
    for (const s of [-1, 1]) {
      housing.add(xRev([[0.5, s * 1.74], [0.98, s * 1.74], [0.7, s * 1.98], [0.52, s * 2.2], [0.46, s * 2.32], [0.46, s * 2.5], [0.58, s * 2.52], [0.58, s * 2.62], [0.3, s * 2.62], [0.3, s * 1.74]], mat.housing));
    }
    // the long axle tubes and the wheels: only for the opening shot, they slide away when we go in
    const outer = [-1, 1].map((s) => {
      const g = kit.group();
      g.userData.ignoreBounds = true;
      g.add(xRev([[0.62, s * 2.4], [0.74, s * 2.4], [0.7, s * 2.9], [0.56, s * 3.6], [0.56, s * 5.2], [0.95, s * 5.25], [0.95, s * 5.5], [0.4, s * 5.5], [0.4, s * 3.6], [0.62, s * 2.9]], mat.housing));
      const w = kit.wheel({ radius: 3.5, width: 2.3 });
      const turn = kit.group(w);
      const hold = kit.group(turn);
      hold.position.x = s * 6.3;
      hold.rotation.y = (s * Math.PI) / 2;
      g.add(hold);
      ctx.add(g);
      return { g, turn, s };
    });
    // rear cover: flange + dome
    const cover = kit.group();
    cover.add(zRev([[2.2, 0.96], [2.2, 1.06], [1.92, 1.09], [1.86, 1.28], [1.62, 1.58], [1.15, 1.8], [0.5, 1.9], [0, 1.91], [0, 1.83], [0.5, 1.82], [1.1, 1.72], [1.54, 1.52], [1.78, 1.22], [1.8, 0.96]], mat.housing));
    const plug = kit.bolt({ radius: 0.12, length: 0.1, material: mat.bolt });
    plug.position.set(0, -0.95, 1.83);
    plug.rotation.x = 0.35;
    cover.add(plug);
    const coverBolts = [];
    for (let k = 0; k < 12; k++) {
      const a = ((k + 0.5) / 12) * Math.PI * 2;
      const b = kit.bolt({ radius: 0.062, length: 0.3, material: mat.bolt });
      b.position.set(Math.cos(a) * 2.06, Math.sin(a) * 2.06, 1.07);
      coverBolts.push({ b, a });
    }
    // the machined face the cover sits on
    const gasket = zRev([[1.83, 0.951], [2.19, 0.951], [2.19, 0.957], [1.83, 0.957]], mat.face);
    housing.add(gasket);
    ctx.add(housing, cover, ...coverBolts.map((x) => x.b));

    // ================================================================ labels
    const anchor = (x, y, z, parent) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent ? parent.add(g) : ctx.add(g);
      return g;
    };
    const lab = (t, text, steps, offset, color) => ctx.label(t, text, { steps, offset, color });
    const BL = '#7dbbff', OR = '#ffa36a';
    const L = {
      eng: lab(anchor(0, 0.2, -5.6), 'Shaft from the engine', [0], [110, -110]),
      dif: lab(anchor(0, 1.6, 1.2), 'Differential', [0], [-60, -170], theme.accent),
      lw: lab(anchor(-6.3, 3.2, 0), 'Left wheel', [0], [-60, -60], BL),
      rw: lab(anchor(6.3, 3.2, 0), 'Right wheel', [0], [70, -60], OR),
      ringO: lab(anchor(-0.5, 1.1, 0.95), 'Ring gear', [S_OPEN], [-170, -60]),
      cageO: lab(anchor(0.75, -0.5, 0.75), 'Cage', [S_OPEN], [170, 90]),
      pinB: lab(anchor(0.1, 0.3, -1.5), 'Pinion (on the engine’s shaft)', [S_BARE], [160, -130], theme.accent),
      ringB: lab(anchor(-0.45, 1.35, 0), 'Ring gear', [S_BARE], [-150, -60]),
      cageB: lab(anchor(0.75, -0.55, 0.6), 'Cage', [S_BARE], [130, 120]),
      ringX: lab(anchor(-0.5, 1.45, 0, ringG), 'Ring gear', [S_APART], [-20, -80]),
      cageX: lab(anchor(-0.9, -0.6, 0.4, cageA), 'Cage', [S_APART], [-20, 110]),
      cageY: lab(anchor(0.8, -0.8, 0.4, cageB), 'Cage end', [S_APART], [0, 90]),
      plX: lab(anchor(0.2, 0.2, 0.62, planets[0].g), 'Planet gears', [S_APART], [90, -60]),
      pnX: lab(anchor(0.1, -0.1, 0.1, pin), 'Pin', [S_APART], [60, 90], '#e6c36d'),
      sgL: lab(anchor(0, 0.5, 0.45, sides[0].gear), 'Side gear (left wheel)', [S_APART], [-30, 190], BL),
      sgR: lab(anchor(0, 0.5, 0.45, sides[1].gear), 'Side gear (right wheel)', [S_APART], [40, 175], OR),
      brg: lab(anchor(0, 0.65, 0, bearings[1]), 'Bearing', [S_APART], [30, -70]),
      pinX: lab(anchor(0, 0.3, -1.5, pinion), 'Pinion', [S_APART], [-90, -70], theme.accent),
      pinD: lab(anchor(0.2, 0.25, -1.4), 'Pinion: 10 teeth', [S_DRIVE], [150, -70], theme.accent),
      ringD: lab(anchor(-0.5, 0.6, 1.2), 'Ring gear: 37 teeth', [S_DRIVE], [-150, 60]),
      plS: lab(anchor(0, 0.72, 0.28), '', [S_STRAIGHT, S_TURN, S_HOLD, S_TRY], [10, -150]),
      wl: lab(anchor(-1.9, 0.15, 0.1), '', [S_STRAIGHT, S_TURN, S_HOLD, S_TRY], [-60, -150], BL),
      wr: lab(anchor(1.9, 0.15, 0.1), '', [S_STRAIGHT, S_TURN, S_HOLD, S_TRY], [60, -150], OR),
      cg: lab(anchor(-0.65, -1.15, 0.4), '', [S_STRAIGHT, S_TURN, S_HOLD, S_TRY], [-110, 90]),
    };

    return { outer, mat, cage, cageA, cageB, ringG, ringBolts, pin, planets, sides, bearings, pinion, pinSpin, pBearA, pBearB, prop, coFlange, cross, housing, cover, coverBolts, L, A: { cage: 0, diff: 0 } };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const tech = f.params.tech >= 0.5;
    const smooth = (k) => { const x = Math.min(Math.max(k, 0), 1); return x * x * (3 - 2 * x); };
    /** value per step, reached `secs` after the step starts (steps last as long as their narration) */
    const go = (vals, secs = 2.4, delay = 0) => {
      const b = vals[f.step];
      if (f.step === 0) return b;
      const a = vals[f.step - 1];
      return a + (b - a) * smooth((f.t * DUR[f.step] - delay) / secs);
    };
    const sec = f.t * DUR[f.step]; // seconds into this step

    // ---------------------------------------------------------------- speeds: cage, and left/right difference
    const steer = f.step === S_TRY ? f.params.steer / 100 : go([0, 0, 0, 0, 0, 0, 0.45, 1, 0.4], 3);
    const wc = f.step === 0 ? 0.5 : f.step < S_DRIVE ? 0 : go([0, 0, 0, 0, 0.75, 0.75, 0.6, 0.55, 0.6], 1.5);
    if (f.step < S_DRIVE && f.step > 0) s.A.cage = s.A.diff = 0; // rest position while it is being taken apart
    s.A.cage += wc * f.dt;
    s.A.diff += wc * steer * f.dt;
    const cageA = s.A.cage, diff = s.A.diff;
    // forward: the top of everything on the axle moves towards the front (-z), i.e. turns by -angle about +x
    s.cage.rotation.x = -cageA;
    s.sides.forEach(({ turn, s: side }) => {
      const ang = side < 0 ? cageA - diff : cageA + diff;
      turn.rotation.z = -side * ang;
    });
    s.planets.forEach(({ gear }) => (gear.rotation.z = (diff * SIDE_T) / PLANET_T));
    const pinA = (-cageA * RING_T) / PINION_T;
    s.pinSpin.rotation.z = pinA;
    s.pBearA.userData.spin(pinA);
    s.pBearB.userData.spin(pinA);
    s.bearings.forEach((b, i) => b.userData.spin(i ? -cageA : cageA));

    // ---------------------------------------------------------------- opening: bolts unscrew, the cover comes off, then the housing goes
    const open = f.step === 0 ? 0 : f.step === S_OPEN ? sec : 99;
    s.coverBolts.forEach(({ b, a }, i) => {
      const k = smooth((open - 0.2 - (i % 12) * 0.09) / 0.9), k2 = smooth((open - 1.6 - i * 0.04) / 0.9);
      b.rotation.z = -k * 14;
      b.position.set(Math.cos(a) * 2.06 * (1 + k2 * 1.2), Math.sin(a) * 2.06 * (1 + k2 * 1.2), 1.07 + k * 0.5 + k2 * 1.6);
      b.visible = f.step <= S_OPEN && k2 < 0.98;
    });
    const coverK = smooth((open - 2.0) / 2.4);
    s.cover.position.set(coverK * 4.6, -coverK * 3.4, coverK * 2.2);
    s.cover.rotation.y = coverK * 0.7;
    s.L.ringO.opacity = s.L.cageO.opacity = smooth((coverK - 0.7) / 0.3); // only once they can be seen
    s.cover.visible = coverK < 0.99 && f.step <= S_OPEN;
    const away = f.step === 0 ? 0 : f.step === S_OPEN ? smooth(sec / 1.6) : 1;
    s.outer.forEach(({ g, turn, s: side }) => {
      g.visible = away < 0.99;
      g.position.x = side * away * 9;
      turn.rotation.z = -side * cageA;
    });
    const hk = f.step < S_BARE ? 1 : f.step === S_BARE ? 1 - smooth((sec - 0.2) / 2) : 0;
    s.mat.housing.opacity = hk;
    s.mat.housing.depthWrite = s.mat.face.depthWrite = hk > 0.95;
    s.mat.face.opacity = hk;
    s.housing.visible = hk > 0.01;

    // ---------------------------------------------------------------- taken apart (step 3) and put back
    const e = go([0, 0, 0, 1, 0, 0, 0, 0, 0], 3.2, f.step === S_APART ? 0.4 : 0);
    s.cageA.position.x = -2.65 * e;
    s.ringG.position.x = -1.35 * e;
    s.ringBolts.position.x = -2.95 * e;
    s.cageB.position.x = 2.0 * e;
    s.bearings[0].position.x = -1.1 - 3.35 * e;
    s.bearings[1].position.x = 1.1 + 2.35 * e;
    s.planets.forEach(({ g, s: side }) => (g.position.y = side * 0.75 * e));
    s.pin.position.z = 0;
    s.sides.forEach(({ gear, shaftG, s: side }) => {
      gear.position.z = 0.62 * e;
      shaftG.position.z = (side < 0 ? 4.1 : 3.4) * e;
    });
    s.pinion.position.set(3.4 * e, 2.5 * e, -0.2 * e);
    s.pinion.rotation.y = -1.15 * e; // turned side-on so its teeth can be seen
    s.prop.visible = s.coFlange.visible = true;
    s.prop.position.z = 2.5 * e;
    s.prop.visible = e < 0.6;

    // ---------------------------------------------------------------- the cage turns to glass so the planets can be seen
    const glass = go([1, 1, 1, 1, 1, 0.3, 0.2, 0.2, 0.2], 2);
    s.mat.cage.opacity = glass;
    s.mat.cage.depthWrite = s.mat.cageBolt.depthWrite = glass > 0.9;
    s.mat.cageBolt.opacity = Math.max(0, (glass - 0.3) / 0.7); // (bolts must not float in the air round a glass cage)
    s.bearings.forEach((b) => (b.visible = glass > 0.6));
    if (f.step === S_DRIVE) ctx.highlight(sec < 5 ? [s.pinSpin, s.ringG] : []);
    else if (f.step === S_STRAIGHT && sec < 9) ctx.highlight([s.pin]);

    // ---------------------------------------------------------------- readouts
    const left = Math.round(RPM * (1 - steer)), right = Math.round(RPM * (1 + steer));
    s.L.wl.text = `Left wheel: ${left} rpm`;
    s.L.wr.text = `Right wheel: ${right} rpm`;
    s.L.cg.text = `Cage: ${RPM} rpm`;
    s.L.plS.text = Math.abs(steer) < 0.02 ? 'Planets: not spinning' : 'Planets: rolling';
    const hud = ctx.hud;
    if (f.step < S_DRIVE) hud.clear();
    else if (f.step === S_DRIVE) {
      hud.remove('eq'); hud.remove('eq2'); hud.remove('l'); hud.remove('c'); hud.remove('r'); hud.remove('tq');
      hud.value('p', 'Pinion', RPM * (RING_T / PINION_T), 'rpm', 0);
      hud.value('g', 'Ring gear', RPM, 'rpm', 0);
      if (tech) hud.math('i', 'i = \\dfrac{N_{ring}}{N_{pinion}} = \\dfrac{37}{10} = 3.7');
      else hud.remove('i');
    } else {
      hud.remove('p'); hud.remove('g'); hud.remove('i');
      hud.value('l', 'Left wheel', left, 'rpm', 0);
      hud.value('c', 'Cage', RPM, 'rpm', 0);
      hud.value('r', 'Right wheel', right, 'rpm', 0);
      if (tech) {
        hud.math('eq', '\\omega_L + \\omega_R = 2\\,\\omega_{cage}');
        hud.math('eq2', `${left} + ${right} = 2 \\times ${RPM}`);
        hud.math('tq', 'T_L = T_R = \\tfrac{1}{2}\\,T_{cage}');
      } else {
        hud.remove('eq'); hud.remove('eq2'); hud.remove('tq');
      }
    }
    void kit;
  },
};
