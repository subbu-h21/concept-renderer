// The same corner, with a differential: no skidding. Then the differential's one weakness (a wheel on ice)
// and the cure (locking it).
//
// The camera rides with the car: the car stays at the origin and the road moves under it. A large copy of
// the differential floats above the axle; its gears follow the real wheels: cage = (left + right) / 2,
// planet spin = (right - left) / 2 × 16/10.

const L1 = 8; // straight before the corner
const L2 = 3;
const R_W = 0.31; // wheel radius (m)
const TRACK = 1.5; // left to right wheel
const BASE = 2.5; // back to front wheel
const R = 4.5; // corner radius, to the middle of the back axle
const TURN = Math.PI / 2; // a 90° left-hand corner
const ARC = R * TURN;
const CIRC = 2 * Math.PI * R_W;

// The path of the middle of the back axle: straight, a quarter circle to the left, straight.
// Driving starts towards -z (away from the viewer). phi = how far the car has turned to the left.
function pathAt(s) {
  const u = s - L1;
  if (u <= 0) return { x: 0, z: -u, phi: 0 };
  if (u <= ARC) {
    const phi = u / R;
    return { x: -R + R * Math.cos(phi), z: -R * Math.sin(phi), phi };
  }
  return { x: -R - (u - ARC), z: -R, phi: TURN };
}
// a point `side` metres to the right of the path
function beside(s, side) {
  const p = pathAt(s);
  return [p.x + side * Math.cos(p.phi), p.z - side * Math.sin(p.phi)];
}
// metres rolled by a wheel `side` metres to the right of the path, from the start
const rolled = (s, side) => s + (side / R) * Math.min(Math.max(s - L1, 0), ARC);
const smooth = (k) => { const x = Math.min(Math.max(k, 0), 1); return x * x * (3 - 2 * x); };
/** 0..1 -> 0..1: pull away, steady speed, slow down */
const drive = (k) => (k < 0 ? 0 : k > 1 ? 1 : k < 0.15 ? (k * k) / 0.255 : k > 0.85 ? 1 - ((1 - k) * (1 - k)) / 0.255 : (k - 0.075) / 0.85);
/** how hard the front wheels are turned at distance s (eases in and out of the corner) */
const steerAt = (s) => smooth((s - L1 + 0.5) / 1.0) * (1 - smooth((s - L1 - ARC + 0.5) / 1.0));

/** A flat strip along the path: from s0 to s1, centred `side` metres to the right, `width` wide. */
function strip(THREE, s0, s1, side, width, y, material, n = 160) {
  const pos = new Float32Array((n + 1) * 6), idx = [];
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    [side - width / 2, side + width / 2].forEach((o, j) => {
      const [x, z] = beside(s, o);
      pos.set([x, y, z], (i * 2 + j) * 3);
    });
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

function buildRoad(ctx, s0, s1) {
  const { THREE, kit } = ctx;
  const road = kit.group();
  const asphalt = new THREE.MeshStandardNodeMaterial({ color: 0x2f353c, roughness: 0.9, side: THREE.DoubleSide });
  const paint = new THREE.MeshStandardNodeMaterial({ color: 0xd7dce2, roughness: 0.6, side: THREE.DoubleSide });
  road.add(strip(THREE, s0, s1, 0, 5.0, 0, asphalt, 220));
  for (const side of [-2.3, 2.3]) road.add(strip(THREE, s0, s1, side, 0.09, 0.006, paint, 220));
  return road;
}

/** The car's chassis: a detailed rear-wheel-drive running gear. Origin under the middle of the back axle, forward = -z. */
function buildCar(ctx) {
  const { THREE, kit } = ctx;
  const std = (o) => new THREE.MeshStandardNodeMaterial(o);
  const mat = {
    frame: std({ color: 0x46515e, metalness: 0.6, roughness: 0.45 }),
    cast: std({ color: 0x66717e, metalness: 0.55, roughness: 0.5 }),
    steel: std({ color: 0xaeb6c0, metalness: 0.95, roughness: 0.28 }),
    engine: std({ color: 0x7a848f, metalness: 0.6, roughness: 0.5 }),
    cover: std({ color: 0xb4382f, metalness: 0.4, roughness: 0.35 }),
    black: std({ color: 0x24282d, roughness: 0.7 }),
    seat: std({ color: 0x363c44, roughness: 0.85 }),
    left: std({ color: 0x4f9cec, metalness: 0.6, roughness: 0.32 }),
    right: std({ color: 0xf08a45, metalness: 0.6, roughness: 0.32 }),
    alloy: std({ color: 0xc3c8cf, metalness: 0.85, roughness: 0.32 }),
  };
  const car = kit.group();
  const put = (mesh, x, y, z, parent = car) => {
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const alongX = (m) => ((m.rotation.z = -Math.PI / 2), kit.group(m)); // turned about Y -> about x
  const alongZ = (m) => ((m.rotation.x = -Math.PI / 2), kit.group(m)); // profile height -> -z (towards the front)

  // ---- wheels: [rear left, rear right, front left, front right]; spin(angle) rolls it forward
  const wheels = [[-1, 0], [1, 0], [-1, -BASE], [1, -BASE]].map(([side, z], i) => {
    const w = kit.wheel({ radius: R_W, width: 0.21, rim: i === 0 ? mat.left : i === 1 ? mat.right : mat.alloy });
    const steer = kit.group(w);
    w.rotation.order = 'YXZ';
    w.rotation.y = (side * Math.PI) / 2; // outer face outwards
    put(steer, (side * TRACK) / 2, R_W, z);
    return { steer, side, spin: (a) => (w.rotation.z = -side * a) };
  });

  // ---- back axle: tubes, differential housing, shaft from the engine
  const axle = kit.group();
  for (const s of [-1, 1]) axle.add(alongX(kit.revolve([[0.03, s * 0.1], [0.1, s * 0.1], [0.062, s * 0.24], [0.055, s * 0.56], [0.085, s * 0.585], [0.085, s * 0.63], [0.03, s * 0.63]], { material: mat.cast, segments: 40 })));
  const housing = kit.group();
  housing.add(alongX(kit.revolve([[0, -0.17], [0.1, -0.165], [0.165, -0.1], [0.185, 0], [0.165, 0.1], [0.1, 0.165], [0, 0.17]], { material: mat.cast, segments: 48 })));
  const coverRing = kit.cylinder({ radius: 0.17, height: 0.03, material: mat.cast });
  coverRing.rotation.x = Math.PI / 2;
  put(coverRing, 0, 0, 0.12, housing);
  const dome = kit.revolve([[0, 0.14], [0.15, 0.135], [0.13, 0.18], [0.07, 0.205], [0, 0.21]], { material: mat.cast, segments: 48 });
  dome.rotation.x = Math.PI / 2;
  housing.add(dome);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    put(kit.bolt({ radius: 0.009, length: 0.02, material: mat.steel }), Math.cos(a) * 0.158, Math.sin(a) * 0.158, 0.136, housing);
  }
  housing.add(alongZ(kit.revolve([[0, 0.12], [0.11, 0.13], [0.07, 0.26], [0.055, 0.34], [0.075, 0.345], [0.075, 0.37], [0, 0.37]], { material: mat.cast, segments: 40 })));
  axle.add(housing);
  put(axle, 0, R_W, 0);
  const prop = kit.group();
  prop.add(alongZ(kit.revolve([[0, 0.38], [0.065, 0.38], [0.065, 0.41], [0.03, 0.43], [0.04, 0.5], [0.04, 1.2], [0.03, 1.27], [0.065, 1.3], [0.065, 1.33], [0, 1.33]], { material: mat.steel, segments: 32 })));
  for (const z of [-0.45, -1.25]) {
    put(kit.box([0.15, 0.03, 0.03], { radius: 0.008, material: mat.black }), 0, 0, z, prop);
    put(kit.box([0.03, 0.15, 0.03], { radius: 0.008, material: mat.black }), 0, 0, z, prop);
  }
  put(prop, 0, R_W + 0.02, 0);

  // ---- gearbox and engine
  put(alongZ(kit.revolve([[0, 1.34], [0.085, 1.34], [0.1, 1.5], [0.13, 1.75], [0.2, 1.9], [0.21, 1.98], [0, 1.98]], { material: mat.cast, segments: 40 })), 0, R_W + 0.04, 0);
  put(kit.box([0.46, 0.36, 0.6], { radius: 0.04, material: mat.engine }), 0, 0.52, -2.28);
  put(kit.box([0.52, 0.1, 0.5], { radius: 0.04, material: mat.black }), 0, 0.31, -2.28); // sump
  put(kit.box([0.3, 0.1, 0.56], { radius: 0.035, material: mat.cover }), 0, 0.75, -2.28);
  for (let k = 0; k < 4; k++) car.add(kit.pipe([[0.2, 0.62, -2.06 - k * 0.145], [0.32, 0.6, -2.06 - k * 0.145], [0.36, 0.48, -2.1 - k * 0.12]], { radius: 0.026, material: mat.steel }));
  car.add(kit.pipe([[0.36, 0.46, -2.5], [0.36, 0.4, -2.0], [0.3, 0.34, -1.4], [0.3, 0.36, -0.5], [0.3, 0.46, -0.1], [0.3, 0.4, 0.5]], { radius: 0.028, material: mat.steel })); // exhaust
  const can = kit.cylinder({ radius: 0.085, height: 0.6, material: mat.steel });
  can.rotation.x = Math.PI / 2;
  put(can, 0.3, 0.33, -0.85);
  for (const [x, y, r] of [[0, 0.42, 0.11], [-0.13, 0.6, 0.06], [0.13, 0.62, 0.07]]) {
    const pulley = kit.cylinder({ radius: r, height: 0.04, material: mat.black });
    pulley.rotation.x = Math.PI / 2;
    put(pulley, x, y, -2.61);
  }
  put(kit.box([0.72, 0.42, 0.06], { radius: 0.02, material: mat.black }), 0, 0.56, -2.86); // radiator

  // ---- frame, springs, seats, front axle and steering (right-hand drive)
  for (const s of [-1, 1]) {
    put(kit.box([0.07, 0.11, 3.55], { radius: 0.015, material: mat.frame }), s * 0.45, 0.5, -1.25);
    car.add(kit.pipe([[s * 0.52, 0.5, 0.48], [s * 0.52, 0.38, 0.22], [s * 0.52, 0.35, 0], [s * 0.52, 0.38, -0.22], [s * 0.52, 0.5, -0.48]], { radius: 0.02, material: mat.black }));
    put(kit.cylinder({ radius: 0.03, height: 0.3, material: mat.steel }), s * 0.5, 0.5, -BASE + 0.02);
    put(kit.spring({ radius: 0.06, wire: 0.012, turns: 6, length: 0.26, material: mat.cover }), s * 0.5, 0.38, -BASE + 0.02);
    const seat = kit.group(kit.box([0.42, 0.12, 0.44], { radius: 0.05, material: mat.seat }));
    const backrest = kit.box([0.42, 0.52, 0.12], { radius: 0.05, material: mat.seat });
    backrest.position.set(0, 0.3, 0.22);
    backrest.rotation.x = 0.18;
    seat.add(backrest);
    put(seat, s * 0.34, 0.66, -0.75);
  }
  for (const z of [0.5, -0.35, -1.55, -2.95]) put(kit.box([0.95, 0.08, 0.08], { radius: 0.015, material: mat.frame }), 0, 0.5, z);
  put(kit.box([1.45, 0.14, 0.1], { radius: 0.045, material: mat.frame }), 0, 0.48, -3.12); // bumpers
  put(kit.box([1.25, 0.07, 0.09], { radius: 0.02, material: mat.cast }), 0, R_W, -BASE);
  const rod = kit.cylinder({ radius: 0.018, height: 1.2, material: mat.steel });
  rod.rotation.z = Math.PI / 2;
  put(rod, 0, R_W + 0.04, -BASE + 0.18);
  const column = kit.cylinder({ radius: 0.02, height: 0.8, material: mat.steel });
  column.rotation.x = -1.05;
  put(column, 0.34, 0.78, -1.6);
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 12, 40), mat.black);
  const swHold = kit.group(steeringWheel);
  swHold.rotation.x = -0.5;
  put(swHold, 0.34, 0.98, -1.25);

  // ---- "what if": one solid bar instead of the differential
  const solid = kit.cylinder({ radius: 0.1, height: TRACK - 0.1, material: std({ color: 0xd8453c, metalness: 0.4, roughness: 0.35, emissive: 0xd8453c, emissiveIntensity: 0.25 }) });
  solid.rotation.z = Math.PI / 2;
  put(solid, 0, R_W, 0);
  solid.visible = false;

  return {
    car, wheels, axle, housing, prop, solid, mat,
    /** Steer the front wheels for a car turning left with strength k (0 straight, 1 the corner). */
    steer(k) {
      wheels[2].steer.rotation.y = k * Math.atan(BASE / (R - TRACK / 2));
      wheels[3].steer.rotation.y = k * Math.atan(BASE / (R + TRACK / 2));
      steeringWheel.rotation.z = k * 1.6;
    },
  };
}
const TOTAL = L1 + ARC + L2;
const S_PARK = 5.4; // where the car waits before the corner
const S_ICE = 2.2; // where it stands on the ice
const DUR = [2, 12, 17.3, 15.6];
const SIDE_T = 16, PLANET_T = 10, MOD = 0.075;

export default {
  title: 'The same corner, with a differential',
  kind: '3d',
  params: { tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true } },
  steps: [
    { title: 'Now with a differential', caption: 'The larger copy floating above the axle shows what the gears inside are doing.', duration: DUR[0], camera: { pos: [2.5, 3.5, 6.2], target: [0, 1.2, -0.3] } },
    { title: 'Round the corner, without a sound', caption: 'The inside wheel slows, the planets roll, the outside wheel speeds up. Both are driven, nothing skids.', duration: DUR[1], camera: { pos: [1.3, 4.6, 6.8], target: [0, 1.0, -0.5] } },
    { title: 'Its one weakness: ice', caption: 'A differential always pushes both wheels equally hard. Ice cannot push back, so neither wheel gets a proper push.', duration: DUR[2], camera: { pos: [1.5, 3.2, 6.0], target: [0, 1.05, -0.2] } },
    { title: 'The cure: lock it', caption: 'With both sides locked together, the wheel on the dry road gets the push it needs.', duration: DUR[3], camera: { pos: [1.7, 3.4, 6.2], target: [0, 1.05, -0.3] } },
  ],

  setup(ctx) {
    const { THREE, kit, theme } = ctx;
    const world = kit.group(); // everything that is not the car
    world.userData.ignoreBounds = true;
    world.add(buildRoad(ctx, -6, TOTAL + 8));
    ctx.add(world);
    ctx.fog(15, 34);
    const v = buildCar(ctx);
    ctx.add(v.car);

    // roadside posts, so movement can be seen
    const postMat = new THREE.MeshStandardNodeMaterial({ color: 0x8793a0, roughness: 0.6 });
    const red = new THREE.MeshStandardNodeMaterial({ color: 0xd8453c, roughness: 0.5 });
    for (let d = -5; d < TOTAL + 8; d += 1.7)
      for (const side of [-2.75, 2.75]) {
        const [x, z] = beside(d, side);
        const post = kit.cylinder({ radius: 0.045, height: 0.5, material: postMat });
        post.position.set(x, 0.25, z);
        const band = kit.cylinder({ radius: 0.05, height: 0.1, material: red });
        band.position.set(x, 0.4, z);
        world.add(post, band);
      }
    // clean rolling tracks (coloured) through the corner
    const col = (c) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.7, emissive: c, emissiveIntensity: 0.35, side: THREE.DoubleSide });
    const tracks = [-1, 1].map((side) => strip(THREE, S_PARK, TOTAL, (side * TRACK) / 2, 0.16, 0.014, col(side < 0 ? 0x4f9cec : 0xf08a45), 240));
    world.add(...tracks);
    // ice under the back left wheel
    const shape = new THREE.Shape();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2, r = 0.62 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5);
      shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 1.25);
    }
    const ice = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshPhysicalNodeMaterial({ color: 0xbfe6ff, roughness: 0.08, metalness: 0, clearcoat: 1, emissive: 0x4a8fb8, emissiveIntensity: 0.35, transparent: true, opacity: 0.9 }));
    ice.rotation.x = -Math.PI / 2;
    const [ix, iz] = beside(S_ICE, -TRACK / 2);
    ice.position.set(ix, 0.012, iz);
    ice.receiveShadow = true;
    world.add(ice);

    // ================================================================ the big differential above the axle
    const std = (o) => new THREE.MeshStandardNodeMaterial(o);
    const silver = std({ color: 0xeef1f5, metalness: 0.9, roughness: 0.2 }), steel = std({ color: 0xa3abb6, metalness: 0.95, roughness: 0.28 });
    const gold = std({ color: 0xd9b25a, metalness: 0.85, roughness: 0.28 }), dark = std({ color: 0x6b7683, metalness: 0.75, roughness: 0.42 });
    const big = kit.group();
    big.position.set(0, 1.95, 0);
    big.scale.setScalar(0.5);
    ctx.add(big);
    const cage = kit.group();
    const ringGear = kit.bevelGear({ teeth: 37, mate: 10, module: 2.9 / 37, face: 0.4, bore: 0.98, backing: 0.12, spiral: 35, material: steel });
    ringGear.rotation.y = -Math.PI / 2;
    const arms = [90, 270].map((a) => {
      const arm = kit.extrude(kit.arcBand(0.82, 0.96, a - 17, a + 17, 20), { depth: 0.9, bevel: 0.012, material: dark });
      arm.rotation.y = Math.PI / 2;
      arm.position.x = -0.18;
      return arm;
    });
    const rim = kit.extrude(kit.circle(1.1, 0, 0, 72), { depth: 0.1, holes: [kit.circle(0.82, 0, 0, 72)], material: dark });
    rim.rotation.y = Math.PI / 2;
    rim.position.x = -0.62;
    const pin = kit.cylinder({ radius: 0.112, height: 2.05, material: gold });
    const planets = [1, -1].map((s) => {
      const hold = kit.group();
      hold.rotation.x = (-s * Math.PI) / 2;
      const g = kit.bevelGear({ teeth: PLANET_T, mate: SIDE_T, module: MOD, face: 0.24, bore: 0.113, backing: 0.06, material: silver });
      hold.add(g);
      cage.add(hold);
      return g;
    });
    cage.add(ringGear, rim, pin, ...arms);
    const sides = [-1, 1].map((s) => {
      const m = s < 0 ? v.mat.left : v.mat.right;
      const hold = kit.group();
      hold.rotation.y = (s * Math.PI) / 2;
      const turn = kit.group();
      const g = kit.bevelGear({ teeth: SIDE_T, mate: PLANET_T, module: MOD, face: 0.24, bore: 0.16, backing: 0.08, hubRadius: 0.3, hubLength: 0.12, material: m });
      g.rotation.z = Math.PI / SIDE_T;
      const shaft = kit.cylinder({ radius: 0.15, height: 1.5, material: m });
      shaft.rotation.x = Math.PI / 2;
      shaft.position.z = 1.15;
      const end = kit.cylinder({ radius: 0.34, height: 0.1, material: m });
      end.rotation.x = Math.PI / 2;
      end.position.z = 1.9;
      turn.add(g, shaft, end);
      for (let k = 0; k < 4; k++) {
        const stud = kit.bolt({ radius: 0.04, length: 0.1, material: steel });
        const a = (k / 4) * Math.PI * 2;
        stud.position.set(Math.cos(a) * 0.23, Math.sin(a) * 0.23, 1.95);
        turn.add(stud);
      }
      hold.add(turn);
      big.add(hold);
      return { turn, s };
    });
    big.add(cage);
    // the lock: a red sleeve on the right shaft that slides in; its claws grip the cage's arms
    const lockMat = std({ color: 0xe0483f, metalness: 0.5, roughness: 0.32, emissive: 0xe0483f, emissiveIntensity: 0.2 });
    const lock = kit.group();
    const sleeve = kit.gear({ teeth: 22, module: 0.04, width: 0.26, bore: 0.34, material: lockMat });
    sleeve.rotation.y = Math.PI / 2;
    const claws = [90, 270].map((a) => {
      const claw = kit.extrude(kit.arcBand(0.4, 0.96, a - 15, a + 15, 16), { depth: 0.1, bevel: 0.012, material: lockMat });
      claw.rotation.y = Math.PI / 2;
      claw.position.x = -0.16;
      return claw;
    });
    lock.add(sleeve, ...claws);
    big.add(lock);

    // pushes on the road, from the two back wheels
    const push = [-1, 1].map((s) => {
      const a = kit.arrow({ color: theme.ok, thickness: 0.035 });
      ctx.add(a);
      return { a, s };
    });

    const at = (x, y, z, parent) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent ? parent.add(g) : ctx.add(g);
      return g;
    };
    const BL = '#7dbbff', OR = '#ffa36a';
    const L = {
      big: ctx.label(at(0.5, 0.9, 0, big), 'Inside the differential (enlarged)', { steps: [0], offset: [110, -60], color: theme.accent }),
      real: ctx.label(at(0, R_W + 0.15, 0.1), 'The real one', { steps: [0], offset: [150, 60] }),
      lw: ctx.label(at(-TRACK / 2 - 0.1, 0.4, 0.1), '', { steps: [1, 2, 3], offset: [-110, 30], color: BL }),
      rw: ctx.label(at(TRACK / 2 + 0.1, 0.4, 0.1), '', { steps: [1, 2, 3], offset: [100, 40], color: OR }),
      pl: ctx.label(at(0, 0.85, 0.3, big), '', { steps: [1, 2], offset: [190, -20] }),
      pl0: ctx.label(at(-TRACK / 2 - 0.3, 0.1, 0.1), 'Tiny push', { steps: [2], offset: [-120, -70], color: theme.ok }),
      pl1: ctx.label(at(TRACK / 2 + 0.3, 0.1, 0.1), '', { steps: [2, 3], offset: [130, -60], color: theme.ok }),
      ice: ctx.label(at(-TRACK / 2 - 0.35, 0.03, 0.4), 'Ice', { steps: [2], offset: [-70, 70], color: '#bfe6ff' }),
      lock: ctx.label(at(0, 0.5, 0.2, lock), 'Lock: joins both sides', { steps: [3], offset: [170, 60], color: theme.force }),
    };
    return { world, v, big, cage, planets, sides, lock, tracks, push, ice, L, A: { l: 0 }, last: -1 };
  },

  update(ctx, s, f) {
    const { v, L } = s;
    const sec = f.t * DUR[f.step];
    const tech = f.params.tech >= 0.5;

    // ---- distance along the road, and the two wheels' turning
    let d = S_PARK;
    if (f.step !== s.last) {
      s.last = f.step;
      s.A.l = 0;
    }
    const locked = f.step === 3 ? smooth((sec - 2.2) / 1.6) : 0;
    let wl = 0, wr = 0; // rpm shown
    if (f.step === 1) d = S_PARK + (TOTAL - S_PARK) * drive((sec - 1) / 10);
    if (f.step === 2) {
      d = S_ICE;
      const k = smooth((sec - 3) / 2);
      s.A.l += 5.5 * k * f.dt; // only the wheel on ice turns
      wl = 200 * k;
    }
    if (f.step === 3) {
      const go = smooth((sec - 4.5) / 8);
      d = S_ICE + 3.6 * go;
      const free = Math.max(1 - locked * 2, 0);
      s.A.l += 5.5 * free * f.dt;
      wl = free > 0 ? 200 * free : go > 0.001 && go < 0.999 ? 100 : 0;
      wr = free > 0 ? 0 : wl;
    }
    const p = pathAt(d);
    const c = Math.cos(p.phi), sn = Math.sin(p.phi);
    s.world.rotation.y = -p.phi; // the road turns and slides under the car
    s.world.position.set(-(p.x * c - p.z * sn), 0, -(p.x * sn + p.z * c));
    v.steer(f.step === 1 ? steerAt(d) : 0);
    const rl = rolled(d, -TRACK / 2) / R_W + s.A.l, rr = rolled(d, TRACK / 2) / R_W;
    v.wheels[0].spin(rl);
    v.wheels[1].spin(rr);
    v.wheels[2].spin(rolled(d, -TRACK / 2) / R_W);
    v.wheels[3].spin(rolled(d, TRACK / 2) / R_W);
    v.prop.rotation.z = ((rl + rr) / 2) * 3.7;

    // ---- the big differential follows the wheels
    const cage = (rl + rr) / 2, diff = (rr - rl) / 2;
    s.cage.rotation.x = -cage;
    s.sides.forEach(({ turn, s: side }) => (turn.rotation.z = -side * (side < 0 ? rl : rr)));
    s.planets.forEach((g) => (g.rotation.z = (diff * SIDE_T) / PLANET_T));
    s.lock.visible = f.step === 3;
    s.lock.position.x = 1.55 - 0.72 * locked;
    s.lock.rotation.x = -cage;

    // ---- tracks and ice
    s.tracks.forEach((t) => {
      t.visible = f.step === 1;
      const n = t.geometry.index.count;
      t.geometry.setDrawRange(0, Math.floor((((d - S_PARK) / (TOTAL - S_PARK)) * n) / 6) * 6);
    });
    s.ice.visible = f.step >= 2;

    // ---- how hard each wheel pushes the car
    const pushing = f.step === 2 ? smooth((sec - 5) / 2) : f.step === 3 ? 1 : 0;
    s.push.forEach(({ a, s: side }) => {
      const len = 0.28 + (side > 0 ? 1.15 * smooth((locked - 0.6) / 0.4) : 0);
      a.set([side * (TRACK / 2 + 0.3), 0.1, 0.3], [0, 0, -1], len);
      a.opacity = pushing;
    });

    // ---- labels
    if (f.step === 1) {
      const k = d > L1 && d < L1 + ARC ? 1 : 0, moving = sec > 1.3 && sec < 10.8 ? 1 : 0;
      L.lw.text = `Inside: ${Math.round(100 * moving * (1 - (k * TRACK) / 2 / R))} rpm`;
      L.rw.text = `Outside: ${Math.round(100 * moving * (1 + (k * TRACK) / 2 / R))} rpm`;
      L.pl.text = k ? 'Planets rolling' : 'Planets not spinning';
      L.pl.opacity = moving;
    } else {
      L.lw.text = `On ice: ${Math.round(wl)} rpm`;
      L.rw.text = wr > 0 ? `On dry road: ${Math.round(wr)} rpm` : 'On dry road: not turning';
      L.pl.text = 'Planets rolling';
      L.pl.opacity = wl > 20 ? 1 : 0;
    }

    L.pl0.opacity = L.pl1.opacity = pushing;
    L.pl1.text = f.step === 3 && locked > 0.8 ? 'Strong push' : 'Tiny push';

    const hud = ctx.hud;
    if (f.step === 2) {
      hud.value('car', 'Car speed', 0, 'km/h', 0);
      hud.note('n', 'Equal push on both wheels: almost none');
      if (tech) hud.math('t', 'T_L = T_R = \\mu_{ice} N r\\;:\\; F_{total} = 2\\,\\mu_{ice} N');
      else hud.remove('t');
    } else if (f.step === 3) {
      hud.remove('n');
      hud.value('car', 'Differential', locked > 0.9 ? 'locked' : 'open');
      if (tech) hud.math('t', '\\omega_L = \\omega_R,\\quad T_R \\gg T_L');
      else hud.remove('t');
    } else {
      hud.remove('car');
      hud.remove('n');
      if (tech && f.step === 1) hud.math('t', '\\omega_{L,R} = \\omega_{cage}\\left(1 \\mp \\dfrac{w}{2R}\\right)');
      else hud.remove('t');
    }
  },
};
