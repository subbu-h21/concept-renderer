// Why a car needs a differential: in a corner the outer wheel has further to go than the inner one.
// With both driven wheels fixed to one solid axle they must turn equally, so the tyres scrub and skid.
//
// All distances come from the geometry of the corner: a wheel `w` metres off the car's path rolls
// (R + w) × angle. Left = inside = blue, right = outside = orange.

const L1 = 2.6; // straight before the corner
const L2 = 2.2; // and after it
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
const inCorner = (s) => Math.min(Math.max(s - L1, 0), ARC);
const TOTAL = L1 + ARC + L2;
const S_SOLID_END = L1 + ARC * 0.86; // where the solid-axle car has got to when that step ends
const DUR = [2, 13.6, 14.6, 15.5, 4];
const END = pathAt(S_SOLID_END);
// a point near the parked car, in its own directions: `back` metres behind the axle, `side` to the right
const near = (back, side, y) => [END.x + Math.sin(END.phi) * back + Math.cos(END.phi) * side, y, END.z + Math.cos(END.phi) * back - Math.sin(END.phi) * side];

export default {
  title: 'Why a car needs a differential',
  kind: '3d',
  params: { tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true } },
  steps: [
    { title: 'One engine, two driven wheels', caption: 'The engine turns a long shaft, and the shaft drives the two back wheels.', duration: DUR[0], camera: { pos: [3.1, 2.5, 6.6], target: [0, 0.35, 1.5] } },
    { title: 'Two wheels, two different paths', caption: 'In a left turn the left wheel takes a short path and the right wheel a longer one, in the same time.', duration: DUR[1], camera: { pos: [2.6, 8.6, 8.6], target: [-2.3, 0, -1.3] } },
    { title: 'How different?', caption: 'Pulled out straight: about 6 m (3 turns) on the inside, more than 8 m (over 4 turns) on the outside.', duration: DUR[2], camera: { pos: [-1.1, 13.4, 10.6], target: [-1.3, 0, -0.3] } },
    { title: 'What if one solid bar joined them?', caption: 'Both wheels are forced to turn equally, but the corner does not allow it. The tyres are dragged across the road.', duration: DUR[3], camera: { pos: [2.4, 7.0, 7.2], target: [-2.0, 0, -1.6] } },
    { title: 'The answer is in the middle of the axle', caption: 'Something that drives both wheels, yet lets each turn at its own speed: the differential.', duration: DUR[4], camera: { pos: near(2.25, 0.8, 0.66), target: near(0, 0, 0.4) } },
  ],

  setup(ctx) {
    const { THREE, kit, theme } = ctx;
    ctx.add(buildRoad(ctx, -2.2, TOTAL + 3.4));
    const v = buildCar(ctx);
    ctx.add(v.car);

    // start and end of the corner, painted on the road
    const paint = new THREE.MeshStandardNodeMaterial({ color: 0x8b96a3, roughness: 0.7, side: THREE.DoubleSide });
    for (const s of [L1, L1 + ARC]) ctx.add(strip(THREE, s - 0.03, s + 0.03, 0, 4.4, 0.007, paint, 2));

    // ---- the two wheels' paths
    const colour = (c) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.7, emissive: c, emissiveIntensity: 0.35, side: THREE.DoubleSide });
    const N = 200;
    const tracks = [-1, 1].map((side) => {
      const c = side < 0 ? 0x4f9cec : 0xf08a45;
      const off = (side * TRACK) / 2;
      const full = strip(THREE, 0, TOTAL, off, 0.2, 0.014, colour(c), N); // while driving
      const black = strip(THREE, L1, S_SOLID_END, off, 0.2, 0.013, new THREE.MeshBasicNodeMaterial({ color: 0x050607, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), N); // scrub marks
      // the corner part alone, as a strip that can be straightened out
      const len = (R + off) * TURN;
      const g = new THREE.BufferGeometry();
      const n = 80, pos = new Float32Array((n + 1) * 6), idx = [];
      for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setIndex(idx);
      const bend = new THREE.Mesh(g, colour(c));
      bend.frustumCulled = false;
      // a white tick at every full turn of the wheel
      const ticks = [];
      for (let d = CIRC; d < len; d += CIRC) {
        const t = kit.box([0.06, 0.02, 0.5], { radius: 0.005, material: new THREE.MeshStandardNodeMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5 }) });
        t.castShadow = false;
        ticks.push({ t, d });
        ctx.add(t);
      }
      const tip = kit.group();
      ctx.add(full, black, bend, tip);
      const [x0, z0] = beside(L1, off);
      const zEnd = side < 0 ? 2.2 : 3.3; // where the straightened strip lies
      /** k = 0: the curved path on the road; k = 1: pulled straight, left to right. */
      const set = (k) => {
        const kap = (1 - k) / (R + off); // curvature
        const a0 = (1 - k) * (Math.PI / 2); // start heading: up the screen -> to the right
        const sx = x0 + (-5.2 - x0) * k, sz = z0 + (zEnd - z0) * k;
        // heading angle a: direction (cos a, -sin a); turning left increases it
        const point = (d) => {
          const th = d * kap;
          if (Math.abs(th) < 1e-4) return [sx + Math.cos(a0) * d, sz - Math.sin(a0) * d, a0];
          return [sx + (Math.sin(a0 + th) - Math.sin(a0)) / kap, sz + (Math.cos(a0 + th) - Math.cos(a0)) / kap, a0 + th];
        };
        for (let i = 0; i <= n; i++) {
          const [x, z, a] = point((len * i) / n);
          const nx = Math.sin(a), nz = Math.cos(a);
          [-0.1, 0.1].forEach((o, j) => pos.set([x + nx * o * (1 + k), 0.018 + 0.02 * k, z + nz * o * (1 + k)], (i * 2 + j) * 3));
        }
        g.attributes.position.needsUpdate = true;
        g.computeVertexNormals();
        ticks.forEach(({ t, d }) => {
          const [x, z, a] = point(d);
          t.position.set(x, 0.045, z);
          t.rotation.y = a;
        });
        const [x, z] = point(len);
        tip.position.set(x, 0.05, z);
      };
      set(0);
      return { side, full, black, bend, ticks, set, len, tip };
    });

    const at = (x, y, z, parent = v.car) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    const BL = '#7dbbff', OR = '#ffa36a';
    const turns = (t) => `${t.len.toFixed(1)} m = ${(t.len / CIRC).toFixed(1)} turns`;
    const L = {
      engine: ctx.label(at(0, 0.8, -2.2), 'Engine', { steps: [0], offset: [90, -70] }),
      shaft: ctx.label(at(0, R_W + 0.06, -0.8), 'Shaft', { steps: [0], offset: [150, -20] }),
      lw0: ctx.label(at(-TRACK / 2, 0.45, 0.15), 'Left wheel', { steps: [0], offset: [-130, 10], color: BL }),
      rw0: ctx.label(at(TRACK / 2, 0.5, 0.15), 'Right wheel', { steps: [0], offset: [120, 50], color: OR }),
      lw: ctx.label(at(-TRACK / 2, 0.66, 0), '', { steps: [1, 3], offset: [-120, -60], color: BL }),
      rw: ctx.label(at(TRACK / 2, 0.66, 0), '', { steps: [1, 3], offset: [110, -60], color: OR }),
      lt: ctx.label(tracks[0].tip, `Inside wheel: ${turns(tracks[0])}`, { steps: [2], offset: [60, -50], color: BL }),
      rt: ctx.label(tracks[1].tip, `Outside wheel: ${turns(tracks[1])}`, { steps: [2], offset: [10, 60], color: OR }),
      bar: ctx.label(at(0.1, R_W + 0.1, 0), 'One solid bar', { steps: [3], offset: [120, 90], color: theme.force }),
      diff: ctx.label(at(0, R_W + 0.1, 0.1), 'The differential', { steps: [4], offset: [150, 120], color: theme.accent }),
    };
    return { v, tracks, L };
  },

  update(ctx, s, f) {
    const { v, tracks, L } = s;
    const sec = f.t * DUR[f.step];
    const tech = f.params.tech >= 0.5;

    // ---- where the car is along its path
    let d = 0;
    if (f.step === 1) d = TOTAL * drive((sec - 1.2) / 9);
    else if (f.step === 2) d = TOTAL;
    else if (f.step === 3) d = S_SOLID_END * drive((sec - 5) / 10);
    else if (f.step === 4) d = S_SOLID_END;
    const p = pathAt(d);
    v.car.position.set(p.x, 0, p.z);
    v.car.rotation.y = p.phi;
    v.steer(steerAt(d));

    const solid = f.step === 3;
    v.wheels[0].spin((solid ? d : rolled(d, -TRACK / 2)) / R_W);
    v.wheels[1].spin((solid ? d : rolled(d, TRACK / 2)) / R_W);
    v.wheels[2].spin(rolled(d, -TRACK / 2) / R_W);
    v.wheels[3].spin(rolled(d, TRACK / 2) / R_W);
    v.prop.rotation.z = (d / R_W) * 3.7;
    v.solid.visible = solid;
    v.axle.visible = !solid;

    // ---- tyre tracks
    const straight = f.step === 2 ? smooth((sec - 1.2) / 3.6) : 0;
    const a = inCorner(d);
    tracks.forEach((t) => {
      const n = t.full.geometry.index.count;
      t.full.visible = f.step === 1;
      t.full.geometry.setDrawRange(0, Math.floor(((d / TOTAL) * n) / 6) * 6);
      t.bend.visible = f.step === 2;
      t.ticks.forEach(({ t: m }) => (m.visible = f.step === 2 && straight > 0.9));
      if (f.step === 2) t.set(straight);
      t.black.visible = f.step >= 3;
      t.black.geometry.setDrawRange(0, Math.floor((Math.min(a / (S_SOLID_END - L1), 1) * n) / 6) * 6);
    });
    L.lt.opacity = L.rt.opacity = straight > 0.95 ? 1 : 0;

    // ---- counters over the wheels, counted from the start of the corner
    const tl = (a * (R - TRACK / 2)) / R / CIRC, tr = (a * (R + TRACK / 2)) / R / CIRC, same = a / CIRC;
    L.lw.text = solid ? `${same.toFixed(1)} turns` : `Inside: ${tl.toFixed(1)} turns`;
    L.rw.text = solid ? `${same.toFixed(1)} turns` : `Outside: ${tr.toFixed(1)} turns`;
    L.lw.opacity = L.rw.opacity = a > 0.01 ? 1 : 0;

    // ---- the skid: both tyres scrub all the way round the corner
    const moving = solid && d > L1 + 0.1 && d < S_SOLID_END - 0.02;
    ctx.sound.skid('axle').set(moving ? 0.5 + 0.14 * Math.sin(f.time * 9) : 0, 0.92, -0.15);
    if (f.step === 4) ctx.highlight([v.housing]);
    else if (f.step === 0) ctx.highlight([v.prop, v.axle]);

    const hud = ctx.hud;
    if (solid) {
      hud.value('l', 'Inside tyre spins too far by', (a * TRACK) / 2 / R, 'm', 1);
      hud.value('r', 'Outside tyre is dragged', (a * TRACK) / 2 / R, 'm', 1);
    } else {
      hud.remove('l');
      hud.remove('r');
    }
    if (tech && (f.step === 1 || f.step === 2)) {
      hud.math('a', 's_{in} = (R - \\tfrac{w}{2})\\,\\theta,\\quad s_{out} = (R + \\tfrac{w}{2})\\,\\theta');
      hud.math('b', `R = ${R}\\text{ m},\\; w = ${TRACK}\\text{ m},\\; \\theta = 90^\\circ`);
      hud.math('c', '\\dfrac{\\omega_{out}}{\\omega_{in}} = \\dfrac{R + w/2}{R - w/2} = ' + ((R + TRACK / 2) / (R - TRACK / 2)).toFixed(2));
    } else ['a', 'b', 'c'].forEach((k) => hud.remove(k));
  },
};
