// Inside the car: drivetrain, hydraulic brakes, and what ABS adds (wheel-speed sensors, control unit,
// valve block), shown as an X-ray of the moving car.
//
// Car shell: Kenney "Car Kit" sedan (CC0), made see-through. Everything inside is modelled here.
// Right-hand drive (as in India): pedal and master cylinder on the right.
// Physics: the same quarter-car + Burckhardt wet-asphalt model and 3-phase ABS valve as the street scenes;
// each wheel runs the ABS model slightly out of step with the others (each wheel is controlled on its own).
// Brake lines glow with that wheel's pressure. Sensor wires carry pulses at a rate set by the wheel's
// speed, so a locked wheel sends no pulses.

const KMH = 1 / 3.6;
const V0 = 50 * KMH;
const CAR_LEN = 4.4;
const DUR = [4.6, 8.2, 11.9, 12.6, 19.2, 11.7, 10.3, 12.1, 15.7, 12.1];
const T_LOCK = 1.4; // story seconds of the locked stop (step 3)
// step 4: the rear wheels lock (rear left first) and the car swings round (planar car model, below)
const LOCK_AT = [Infinity, Infinity, 0.15, 0.45]; // story time each wheel locks: FL, FR, RL, RR
const CAMBER = 0.02; // road crown, 2% down towards the left kerb (-z): the sideways nudge real roads give
const T_ABS = 1.0; // story seconds of the slow-motion ABS cycle (step 7)
const T_CLOSE = [0.1, 0.9]; // story seconds shown in the brake close-up (step 8)
const CLOSE = 2; // the close-up brake: rear left (clear of the engine and valve block)
const LOOP = 3.4; // real-time ABS stop + pause, repeated (step 9)
const S_ADD = 5, S_SENS = 6, S_CYCLE = 7, S_CLOSE = 8, S_REAL = 9; // step numbers after the spin step

const TYRE = { wet: [0.857, 33.82, 0.347] };
const mu = (c, s) => c[0] * (1 - Math.exp(-c[1] * s)) - c[2] * s;
function brakeSim(abs) {
  const c = TYRE.wet;
  const m = 1300 / 4, g = 9.81, N = m * g, r = 0.3, J = 1.2, Tmax = 1600, dt = 0.0005, every = 10;
  let v = V0, w = V0 / r, x = 0, p = 0, t = 0, rot = 0;
  const T = [], X = [], V = [], WR = [], S = [], P = [], ROT = [], VALVE = [];
  for (let i = 0; t < 8; i++, t += dt) {
    const pedal = Math.min(t / 0.15, 1);
    const s = Math.min(1, Math.max(0, (v - w * r) / Math.max(v, 1e-3)));
    let valve = 1;
    if (!abs) p += (pedal - p) * Math.min(dt / 0.04, 1);
    else {
      if (v < 1.5) valve = 1;
      else if (s > 0.2) valve = -1;
      else if (s < 0.1) valve = 1;
      else valve = 0;
      if (valve === 1) p = Math.min(pedal, p + 10 * dt);
      else if (valve === -1) p = Math.max(0, p - 20 * dt);
    }
    const Fx = v > 0.01 ? mu(c, s) * N : 0;
    w = Math.max(0, w + ((Fx * r - Tmax * p) / J) * dt);
    if (w * r > v) w = v / r;
    v = Math.max(0, v - (Fx / m) * dt);
    x += v * dt;
    rot += w * dt;
    if (i % every === 0) {
      T.push(t); X.push(x); V.push(v); WR.push(w * r); S.push(v > 0.05 ? s : 0); P.push(p); ROT.push(rot); VALVE.push(valve);
    }
    if (v <= 0.02) {
      T.push(t); X.push(x); V.push(0); WR.push(0); S.push(0); P.push(p); ROT.push(rot); VALVE.push(valve);
      break;
    }
  }
  const n = T.length, step = dt * every;
  const at = (time) => {
    if (time <= 0) return { x: V0 * time, v: V0, wr: V0, s: 0, p: 0, rot: (V0 * time) / r, valve: 1 };
    const f = Math.min(time / step, n - 1);
    const i = Math.floor(f), k = f - i, j = Math.min(i + 1, n - 1);
    const L = (A) => A[i] + (A[j] - A[i]) * k;
    return { x: L(X), v: L(V), wr: L(WR), s: L(S), p: L(P), rot: L(ROT), valve: VALVE[i] };
  };
  return { at, stopT: T[n - 1], stopX: X[n - 1], r };
}

// The car as a flat rigid body with four tyres (step 4). Locked tyres slide: friction mu_slide*N against
// their own sliding direction. Rolling tyres brake at 75% of peak grip and grip sideways with what is left
// (friction circle), lateral force ~ tanh(10*slip angle). Load moves to the front under braking.
// Car frame: x forward, z right; yaw psi turns towards +z. Wheel positions come from the model.
function spinSim(wheelXZ) {
  const c = TYRE.wet;
  const muPeak = 0.8, muSlide = mu(c, 1);
  const m = 1300, g = 9.81, Iz = 1900, hcg = 0.55, r = 0.3, dt = 0.0005, every = 20;
  const a = wheelXZ[0][0], b = -wheelXZ[2][0], L = a + b;
  let x = 0, z = 0, psi = 0, vx = V0, vz = 0, yawRate = 0, t = 0, dec = 0;
  const rot = [0, 0, 0, 0];
  const S = [];
  for (let i = 0; t < 6; i++, t += dt) {
    const h = [Math.cos(psi), Math.sin(psi)], l = [-Math.sin(psi), Math.cos(psi)];
    let Fx = 0, Fz = 0, tau = 0;
    const ramp = Math.min(t / 0.2, 1);
    const slide = [0, 0, 0, 0], u4 = [0, 0, 0, 0];
    wheelXZ.forEach(([dx, dz], k) => {
      const front = dx > 0;
      const dW = [dx * h[0] + dz * l[0], dx * h[1] + dz * l[1]];
      const vw = [vx - dW[1] * yawRate, vz + dW[0] * yawRate];
      const sp = Math.hypot(vw[0], vw[1]);
      const N = (m * g * (front ? b : a)) / (2 * L) + ((front ? 1 : -1) * m * dec * hcg) / (2 * L);
      const u = vw[0] * h[0] + vw[1] * h[1], q = vw[0] * l[0] + vw[1] * l[1];
      u4[k] = u;
      if (sp < 0.05) return;
      let f;
      if (t > LOCK_AT[k]) {
        f = [(-muSlide * N * vw[0]) / sp, (-muSlide * N * vw[1]) / sp];
        slide[k] = sp;
      } else {
        const fx = -Math.sign(u) * 0.75 * muPeak * N * ramp;
        const room = Math.sqrt(Math.max(0, 1 - (fx / (muPeak * N)) ** 2));
        const fy = -muPeak * N * Math.tanh(Math.atan2(q, Math.abs(u)) * 10) * room;
        f = [fx * h[0] + fy * l[0], fx * h[1] + fy * l[1]];
        rot[k] += (u / r) * dt;
      }
      Fx += f[0];
      Fz += f[1];
      tau += dW[0] * f[1] - dW[1] * f[0];
    });
    Fz += -CAMBER * m * g;
    vx += (Fx / m) * dt;
    vz += (Fz / m) * dt;
    yawRate += (tau / Iz) * dt;
    const spd = Math.hypot(vx, vz);
    dec = -(Fx * vx + Fz * vz) / Math.max(spd, 0.1) / m;
    x += vx * dt;
    z += vz * dt;
    psi += yawRate * dt;
    const done = spd < 0.05;
    if (i % every === 0 || done) S.push({ t, x, z, psi, v: spd, rot: [...rot], slide: [...slide], u: [...u4] });
    if (done) break;
  }
  const at = (T) => {
    if (T <= 0) return { ...S[0], t: T };
    const f = Math.min(T / (dt * every), S.length - 1);
    const i = Math.floor(f), k = f - i, A = S[i], B = S[Math.min(i + 1, S.length - 1)];
    const lerp = (p, q) => p + (q - p) * k;
    return { t: T, x: lerp(A.x, B.x), z: lerp(A.z, B.z), psi: lerp(A.psi, B.psi), v: lerp(A.v, B.v), rot: A.rot.map((v, j) => lerp(v, B.rot[j])), slide: A.slide.map((v, j) => lerp(v, B.slide[j])), u: A.u };
  };
  const last = S[S.length - 1];
  return { at, stopT: last.t, stopX: last.x, endYaw: last.psi, r };
}

// (steps live in a constant: setup aims the close-up camera at the caliper once the car model is loaded)
const STEPS = [
    { title: 'Inside the car', caption: 'An X-ray view of the car while it drives.', duration: DUR[0], camera: { pos: [4.6, 3.9, 4.4], target: [0, 0.35, 0] } },
    { title: 'Engine, shafts and axles', caption: 'Engine and gearbox at the front; the transmission shaft carries the drive to the rear axle and rear wheels.', duration: DUR[1], camera: { pos: [3.2, 4.4, 3.4], target: [-0.1, 0.3, 0] } },
    { title: 'The ordinary brakes', caption: 'Pedal → master cylinder → brake pipes → a caliper at each wheel squeezes a disc.', duration: DUR[2], camera: { pos: [0.3, 5.0, 1.5], target: [0, 0.3, 0] } },
    { title: 'Without ABS: the wheels lock', caption: 'Full pressure: the wheels stop turning while the car (and the road under it) keeps moving. Black skid marks, tyre smoke, a screech.', duration: DUR[3], camera: { pos: [2.3, 1.7, 4.3], target: [-0.2, 0.3, 0] } },
    { title: 'One wheel locks, then the car spins', caption: 'The rear wheels lock first (braking takes weight off them): rear left, then rear right. With no grip at the back, the rear slides away and the car turns sideways.', duration: DUR[4], camera: { pos: [0.2, 9.5, 3.2], target: [0, 0, 0] } },
    { title: 'What ABS adds', caption: 'A speed sensor at every wheel, a control unit (computer), and a valve block for each wheel’s brake pressure.', duration: DUR[4], camera: { pos: [2.9, 2.1, -2.6], target: [0.6, 0.45, -0.25] } },
    { title: 'Sensors watch every wheel', caption: 'Each sensor counts the teeth of a ring turning with the wheel: the computer knows every wheel’s speed.', duration: DUR[5], camera: { pos: [2.7, 1.15, 2.5], target: [1.25, 0.35, 0.65] } },
    { title: 'Release, hold, apply', caption: 'Slow motion: when a wheel is about to lock, its pressure is released, held, then applied again.', duration: DUR[6], camera: { pos: [0.3, 5.0, 1.5], target: [0, 0.3, 0] } },
    { title: 'The brake, up close', caption: 'Apply: the pistons push the pads onto the disc and clamp it. Release: the pads let go and the wheel speeds up again. (Pad movement exaggerated: really the pads stay touching and the squeeze rises and falls.)', duration: DUR[7], camera: { pos: [0, 1, 1], target: [0, 0, 0] } },
    { title: 'At real speed', caption: 'Up to 15 times a second. The wheels never stop, so the car keeps its grip and can be steered.', duration: DUR[8], camera: { pos: [0.3, 5.0, 1.5], target: [0, 0.3, 0] } },
];

export default {
  title: 'Inside the car: how ABS works',
  kind: '3d',
  params: {
    tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: STEPS,

  async setup(ctx) {
    return setupScene(ctx);
  },

  update(ctx, s, f) {
    updateScene(ctx, s, f);
  },
};

async function setupScene(ctx) {
    const { THREE, kit, theme } = ctx;
    const lockSim = brakeSim(false);
    const absSim = brakeSim(true);

    // ---------------------------------------------------------------- the car shell (becomes see-through)
    const carM = await kit.loadModel('abs/car/sedan.glb');
    const shell = carM.root;
    shell.updateWorldMatrix(true, true);
    {
      const b = new THREE.Box3().setFromObject(shell);
      const size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const S = CAR_LEN / size.z;
      shell.scale.setScalar(S);
      shell.position.set(-c.x * S, -b.min.y * S, -c.z * S);
    }
    const car = kit.group(shell);
    car.rotation.y = Math.PI / 2; // forward = +x; right side = +z
    ctx.add(car);
    const body = shell.getObjectByName('body');
    const bodyMeshes = [], tyreMeshes = [];
    shell.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone(); // the kit shares one material; we fade body and tyres separately
      o.material.transparent = true;
      let inBody = false;
      for (let p = o; p; p = p.parent) if (p === body) inBody = true;
      (inBody ? bodyMeshes : tyreMeshes).push(o);
    });
    const xray = kit.mat.ghost(0x9cc4ff, 0.05);
    const bodyGhost = body.clone();
    bodyGhost.traverse((o) => {
      if (o.isMesh) {
        o.material = xray;
        o.castShadow = false;
      }
    });
    body.parent.add(bodyGhost);
    const wheelNodes = ['front-left', 'front-right', 'back-left', 'back-right'].map((n) => {
      const w = shell.getObjectByName(`wheel-${n}`);
      if (!w) throw new Error(`sedan.glb has no wheel-${n}`);
      w.rotation.order = 'YXZ';
      return w;
    });
    car.updateWorldMatrix(true, true);
    const wheelR = new THREE.Box3().setFromObject(wheelNodes[0]).getSize(new THREE.Vector3()).y / 2;
    const W = wheelNodes.map((w) => w.getWorldPosition(new THREE.Vector3())); // hub centres, car frame
    const frontX = W[0].x, rearX = W[2].x, hubY = W[0].y, trackZ = Math.abs(W[0].z);

    // ---------------------------------------------------------------- the road underneath (moves)
    const ground = kit.group();
    ground.userData.ignoreBounds = true;
    ctx.add(ground);
    const roadMat = new THREE.MeshStandardNodeMaterial({ color: 0x24282d, roughness: 0.75 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(60, 7), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    ground.add(road);
    const dashMat = new THREE.MeshStandardNodeMaterial({ color: 0xcfd4da, roughness: 0.5 });
    const dashes = kit.group();
    for (let x = -30; x <= 30; x += 6) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(3, 0.01, 0.13), dashMat);
      d.position.set(x, 0.006, 1.75);
      dashes.add(d);
      const e = new THREE.Mesh(new THREE.BoxGeometry(6, 0.01, 0.1), dashMat);
      e.position.set(x, 0.006, -3.2);
      dashes.add(e);
    }
    ground.add(dashes);
    ctx.fog(12, 30);

    // ---------------------------------------------------------------- drivetrain (rear-wheel drive)
    const M = kit.mat;
    const engine = kit.box([0.62, 0.5, 0.62], { radius: 0.05, material: M.castIron() });
    engine.position.set(frontX + 0.05, 0.62, 0);
    const gearbox = kit.revolve([[0.001, 0], [0.2, 0], [0.17, 0.25], [0.12, 0.55], [0.001, 0.55]], { material: M.aluminium() });
    gearbox.rotation.z = Math.PI / 2; // axis along -x
    gearbox.position.set(frontX - 0.27, 0.5, 0);
    const shaftLen = frontX - 0.82 - (rearX + 0.18);
    const propShaft = kit.cylinder({ radius: 0.035, height: shaftLen, material: M.steel() });
    propShaft.rotation.z = Math.PI / 2;
    propShaft.position.set((frontX - 0.82 + rearX + 0.18) / 2, 0.42, 0);
    const diff = kit.sphere(0.16, M.castIron());
    diff.position.set(rearX, hubY, 0);
    const halfShafts = [-1, 1].map((side) => {
      const h = kit.cylinder({ radius: 0.03, height: trackZ - 0.3, material: M.steel() });
      h.rotation.x = Math.PI / 2;
      h.position.set(rearX, hubY, side * (0.15 + (trackZ - 0.3) / 2));
      return h;
    });
    const rack = kit.cylinder({ radius: 0.03, height: 2 * trackZ - 0.55, material: M.darkSteel() });
    rack.rotation.x = Math.PI / 2;
    rack.position.set(frontX - 0.2, hubY + 0.05, 0);
    const drivetrain = [engine, gearbox, propShaft, diff, ...halfShafts];
    ctx.add(...drivetrain, rack);

    // ---------------------------------------------------------------- brakes at each wheel: disc, caliper, tone ring, sensor
    const discs = [], rings = [], calipers = [], sensors = [], padSets = [], ports = [];
    const discR = wheelR * 0.62, halfT = 0.015;
    // caliper: fixed body straddling the disc edge, an opposed piston + pad on each side.
    // Pads move along the axle (z): clamped against the disc, or pulled back by GAP (exaggerated ~100×).
    const padT = discR * 0.07, padR = discR * 0.26, padL = discR * 0.55, GAP = discR * 0.14, cheekT = discR * 0.09, pistonL = discR * 0.16;
    const zCheek = halfT + padT * 1.5 + GAP + pistonL * 0.6 + cheekT / 2; // cheek centre, from the disc's mid-plane
    W.forEach((hub, i) => {
      const side = Math.sign(hub.z); // +1 right, -1 left
      const inboard = hub.z - side * 0.13;
      const disc = kit.cylinder({ radius: discR, height: 0.03, material: M.steel() });
      disc.rotation.x = Math.PI / 2;
      disc.position.set(hub.x, hub.y, inboard);
      const holder = kit.group(disc);
      // a few drilled holes so its rotation is visible
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const hole = kit.cylinder({ radius: 0.025, height: 0.034, material: M.darkSteel() });
        hole.position.set(Math.cos(a) * wheelR * 0.45, 0, Math.sin(a) * wheelR * 0.45); // disc's own frame: axis = y
        disc.add(hole);
      }
      const caliper = kit.group();
      caliper.position.set(hub.x, hub.y, inboard);
      caliper.rotation.z = Math.PI * 0.75; // local +x points to the caliper: up and to the rear of the disc
      const bodyMat = M.paint(0xd23b2f);
      const rx = discR - padR / 2; // radial centre of the pads
      for (const sz of [-1, 1]) {
        const cheek = kit.box([padR * 1.35, padL * 1.25, cheekT], { radius: cheekT * 0.3, material: bodyMat });
        cheek.position.set(rx + padR * 0.12, 0, sz * zCheek);
        caliper.add(cheek);
      }
      const bridge = kit.box([cheekT, padL * 1.25, 2 * zCheek + cheekT], { radius: cheekT * 0.3, material: bodyMat });
      bridge.position.set(discR + cheekT * 0.9, 0, 0);
      caliper.add(bridge);
      const padMat = new THREE.MeshStandardNodeMaterial({ color: 0x6e5440, roughness: 0.95, emissive: 0xff5a1f, emissiveIntensity: 0 });
      const pads = [-1, 1].map((sz) => {
        const g = kit.group();
        const pad = kit.box([padR, padL, padT], { radius: padT * 0.25, material: padMat });
        pad.position.set(0, 0, sz * padT / 2);
        const plate = kit.box([padR * 1.05, padL * 1.05, padT * 0.45], { radius: padT * 0.1, material: M.darkSteel() });
        plate.position.set(0, 0, sz * padT * 1.2);
        const piston = kit.cylinder({ radius: padL * 0.3, height: pistonL * 1.6, material: M.steel() });
        piston.rotation.x = Math.PI / 2;
        piston.position.set(0, 0, sz * (padT * 1.45 + pistonL * 0.8));
        g.add(pad, plate, piston);
        g.position.set(rx, 0, sz * halfT);
        caliper.add(g);
        return { g, sz };
      });
      padSets.push({ pads, padMat });
      caliper.updateWorldMatrix(true, true);
      ports.push(caliper.localToWorld(new THREE.Vector3(rx, 0, -side * (zCheek + cheekT / 2))));
      const ring = kit.gear({ teeth: 36, module: (wheelR * 0.42 * 2) / 36, width: 0.025, bore: 0.02, material: M.darkSteel() });
      ring.position.set(hub.x, hub.y, inboard - side * 0.06);
      const sensor = kit.box([0.05, 0.08, 0.05], { radius: 0.01, material: M.plastic(0x1f2a36) });
      const pitchR = ring.userData.pitchRadius ?? wheelR * 0.42;
      sensor.position.set(hub.x + pitchR * 0.7, hub.y + pitchR * 0.7 + 0.04, inboard - side * 0.06);
      sensor.rotation.z = -Math.PI / 4;
      discs.push(disc);
      rings.push(ring);
      calipers.push(caliper);
      sensors.push(sensor);
      ctx.add(holder, caliper, ring, sensor);
    });

    // ---------------------------------------------------------------- pedal, booster, master cylinder (right-hand drive)
    const mcZ = 0.42;
    const firewall = frontX - 0.62;
    const booster = kit.cylinder({ radius: 0.16, height: 0.16, material: M.darkSteel() });
    booster.rotation.z = Math.PI / 2;
    booster.position.set(firewall, 0.78, mcZ);
    const master = kit.cylinder({ radius: 0.045, height: 0.3, material: M.aluminium() });
    master.rotation.z = Math.PI / 2;
    master.position.set(firewall + 0.24, 0.78, mcZ);
    const reservoir = kit.box([0.12, 0.08, 0.1], { radius: 0.02, material: M.plastic(0xe9e3c9) });
    reservoir.position.set(firewall + 0.26, 0.86, mcZ);
    const pedalPivot = kit.group();
    pedalPivot.position.set(firewall - 0.35, 0.82, mcZ);
    const pedalArm = kit.box([0.04, 0.42, 0.03], { radius: 0.01, material: M.darkSteel() });
    pedalArm.position.set(0, -0.21, 0);
    const pedalPad = kit.box([0.05, 0.09, 0.12], { radius: 0.015, material: M.rubber() });
    pedalPad.position.set(-0.03, -0.42, 0);
    pedalPivot.add(pedalArm, pedalPad);
    ctx.add(booster, master, reservoir, pedalPivot);

    // ---------------------------------------------------------------- the ABS valve block (HCU) with its control unit (ECU)
    const hcuPos = new THREE.Vector3(frontX - 0.42, 0.66, -0.46);
    const hcu = kit.box([0.24, 0.16, 0.22], { radius: 0.02, material: M.aluminium() });
    hcu.position.copy(hcuPos);
    const ecu = kit.box([0.24, 0.06, 0.22], { radius: 0.015, material: M.plastic(0x23303d) });
    ecu.position.set(hcuPos.x, hcuPos.y + 0.11, hcuPos.z);
    const motor = kit.cylinder({ radius: 0.05, height: 0.12, material: M.darkSteel() });
    motor.rotation.z = Math.PI / 2;
    motor.position.set(hcuPos.x - 0.18, hcuPos.y - 0.02, hcuPos.z);
    // four valves (one per wheel) on the side facing the camera in the "what ABS adds" shot
    const valveMats = [], valves = [];
    for (let i = 0; i < 4; i++) {
      const vm = M.glow('#4b5560', 0.6);
      const v = kit.cylinder({ radius: 0.022, height: 0.05, material: vm });
      v.position.set(hcuPos.x - 0.075 + i * 0.05, hcuPos.y + 0.035, hcuPos.z + 0.135);
      v.rotation.x = Math.PI / 2;
      valveMats.push(vm);
      valves.push(v);
    }
    ctx.add(hcu, ecu, motor, ...valves);

    // ---------------------------------------------------------------- brake pipes (glow with pressure) and sensor wires (pulse with speed)
    const out = (i) => valves[i].position.clone().add(new THREE.Vector3(0, 0, 0.04));
    const mcOut = new THREE.Vector3(firewall + 0.36, 0.78, mcZ);
    const feed = kit.flowStream([[mcOut.x, mcOut.y, mcOut.z], [mcOut.x + 0.05, 0.7, 0.1], [hcuPos.x + 0.13, hcuPos.y, hcuPos.z + 0.05]], { radius: 0.014, deep: 0x5a0a12, bright: 0xff4b55, period: 0.25, taper: false });
    const lines = W.map((hub, i) => {
      const side = Math.sign(hub.z);
      const c = ports[i];
      const a = out(i);
      const pts = hub.x > 0
        ? [[a.x, a.y, a.z], [a.x + 0.08, 0.5, a.z + 0.2 * (side > 0 ? 1 : 0)], [c.x, 0.48, hub.z - side * 0.45], [c.x, c.y, c.z]]
        : [[a.x, a.y, a.z], [a.x - 0.1, 0.3, side * 0.18], [rearX + 0.6, 0.28, side * 0.2], [rearX + 0.2, 0.36, hub.z - side * 0.35], [c.x, c.y, c.z]];
      return kit.flowStream(pts, { radius: 0.012, deep: 0x4a0a10, bright: 0xff4b55, period: 0.3, taper: false });
    });
    const wires = W.map((hub, i) => {
      const side = Math.sign(hub.z);
      const s0 = sensors[i].position;
      const e = ecu.position;
      const pts = hub.x > 0
        ? [[s0.x, s0.y + 0.05, s0.z], [s0.x - 0.1, 0.8, hub.z - side * 0.3], [e.x + 0.05, e.y + 0.04, e.z]]
        : [[s0.x, s0.y + 0.05, s0.z], [rearX + 0.3, 0.55, side * 0.32], [0, 0.55, side * 0.28], [e.x - 0.08, e.y + 0.04, e.z]];
      return kit.flowStream(pts, { radius: 0.008, deep: 0x0c2a44, bright: 0x6fd0ff, period: 0.16, taper: false });
    });
    ctx.add(feed, ...lines, ...wires);

    // ---------------------------------------------------------------- the brake close-up (rear left): camera + squeeze arrows
    const cal0 = calipers[CLOSE];
    const focus = cal0.localToWorld(new THREE.Vector3(discR - padR / 2, 0, 0));
    // look along the disc's edge at the caliper (tangent to the disc there), so pad | disc | pad line up and the gaps show
    const tan = new THREE.Vector3(0, 1, 0).applyQuaternion(cal0.getWorldQuaternion(new THREE.Quaternion())); // caliper's local y
    const eye = focus.clone().addScaledVector(tan, -0.6).add(new THREE.Vector3(0, 0.16, -0.03));
    STEPS[S_CLOSE].camera = { pos: eye.toArray(), target: focus.toArray() };
    const tyre0 = [];
    wheelNodes[CLOSE].traverse((o) => o.isMesh && tyre0.push(o));
    const clampArrows = [-1, 1].map(() => kit.arrow({ color: theme.force, thickness: discR * 0.022 }));
    clampArrows.forEach((a) => cal0.add(a));
    clampArrows.geom = { rx: discR - padR / 2, halfT, padT, zCheek, padL };
    const padLabel = kit.group();
    padLabel.position.set(discR - padR / 2, padL * 0.55, -halfT - padT);
    cal0.add(padLabel);

    // ---------------------------------------------------------------- labels
    const lbl = (target, text, steps, offset, color) => ctx.label(target, text, { steps, offset, color });
    const L = {
      engine: lbl(engine, 'Engine', [1], [80, -70]),
      gearbox: ctx.label(gearbox, 'Gearbox', { steps: [1], at: [0, 0.32, 0], offset: [90, 60] }),
      shaft: lbl(propShaft, 'Transmission shaft', [1], [-40, -90], theme.accent),
      axle: lbl(halfShafts[1], 'Rear axle', [1], [-110, 70]),
      diff: lbl(diff, 'Differential', [1], [-150, -40]),
      pedal: lbl(pedalPad, 'Brake pedal', [2], [-140, 40]),
      master: lbl(master, 'Master cylinder', [2], [90, -70]),
      pipes: lbl(lines[3], 'Brake pipes', [2], [-120, -60], theme.force),
      caliper: ctx.label(calipers[0], 'Caliper squeezes the disc', { steps: [2, 3], at: [discR, 0, 0], offset: [90, 70] }),
      pads: ctx.label(padLabel, 'Brake pads', { steps: [S_CLOSE], offset: [-200, -60], color: theme.accent }),
      disc: ctx.label(discs[CLOSE], 'Disc (turns with the wheel)', { steps: [S_CLOSE], at: [discR * 0.75, 0, 0], offset: [150, 70] }),
      piston: ctx.label(cal0, 'Piston pushes the pad', { steps: [S_CLOSE], at: [discR - padR / 2, 0, zCheek], offset: [200, 40] }),
      sensor: lbl(sensors[0], 'Wheel-speed sensor', [S_ADD, S_SENS], [110, -60], theme.flow),
      ring: lbl(rings[0], 'Toothed ring (turns with the wheel)', [S_SENS], [-200, 80]),
      ecu: lbl(ecu, 'Control unit (computer)', [S_ADD], [-120, -80], theme.flow),
      hcu: lbl(hcu, 'Valve block: one valve per wheel', [S_ADD, S_CYCLE], [-170, 70], theme.accent),
    };
    // per-wheel readouts
    const speedLbl = W.map((hub, i) => {
      const anchor = kit.group();
      anchor.position.set(hub.x, hub.y + 0.45, hub.z + Math.sign(hub.z) * 0.15);
      ctx.add(anchor);
      return ctx.label(anchor, '', { steps: [3, 4, S_SENS, S_CYCLE, S_REAL], offset: [i % 2 ? 60 : -60, i < 2 ? -40 : 40], color: theme.flow });
    });

    // ---------------------------------------------------------------- make locking obvious: LOCKED badges
    const lockLbl = W.map((hub, i) => {
      const anchor = kit.group();
      anchor.position.set(hub.x, 0.05, hub.z + Math.sign(hub.z) * 0.3);
      ctx.add(anchor);
      return ctx.label(anchor, 'LOCKED', { steps: [3, 4], offset: [i % 2 ? 70 : -70, i < 2 ? 30 : -30], color: theme.force });
    });

    // everything that belongs to the car turns together in the spin step
    const root = car.parent;
    const rig = kit.group();
    for (const o of [...root.children]) if (o !== ground) rig.add(o);
    ctx.add(rig);

    // the two braking stories in the road's own frame: where each tyre touches the road at story time T
    const wheelXZ = W.map((p) => [p.x, p.z]);
    const spin = spinSim(wheelXZ);
    const contact = {
      lock: (i, T) => [lockSim.at(T).x + wheelXZ[i][0], wheelXZ[i][1]],
      spin: (i, T) => {
        const st = spin.at(T), c = Math.cos(st.psi), sn = Math.sin(st.psi);
        const [dx, dz] = wheelXZ[i];
        return [st.x + dx * c - dz * sn, st.z + dx * sn + dz * c];
      },
    };
    const slideOf = {
      lock: (i, T) => (T > 0 && lockSim.at(T).s > 0.5 ? lockSim.at(T).v : 0),
      spin: (i, T) => (T > 0 ? spin.at(T).slide[i] : 0),
    };
    const endT = { lock: T_LOCK, spin: spin.stopT };
    // skid marks: a ribbon per tyre, dark where it slid, revealed up to story time T
    const trails = {};
    for (const key of ['lock', 'spin']) {
      trails[key] = W.map((_, i) => {
        const SEG = 360, pos = new Float32Array((SEG + 1) * 6), at = new Float32Array((SEG + 1) * 2), mk = new Float32Array((SEG + 1) * 2);
        const idx = [];
        for (let k = 0; k <= SEG; k++) {
          const T = (endT[key] * k) / SEG;
          const p0 = contact[key](i, T), p1 = contact[key](i, Math.min(T + 0.01, endT[key] + 0.01));
          let dx = p1[0] - p0[0], dz = p1[1] - p0[1];
          const len = Math.hypot(dx, dz) || 1;
          dx /= len; dz /= len;
          const dark = slideOf[key](i, T) > 0.2 ? 0.85 : 0;
          for (let j = 0; j < 2; j++) {
            const o = (k * 2 + j) * 3, side = j ? 0.1 : -0.1;
            pos[o] = p0[0] - dz * side;
            pos[o + 1] = 0.012;
            pos[o + 2] = p0[1] + dx * side;
            at[k * 2 + j] = T;
            mk[k * 2 + j] = dark;
          }
          if (k < SEG) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('aT', new THREE.BufferAttribute(at, 1));
        g.setAttribute('aMark', new THREE.BufferAttribute(mk, 1));
        g.setIndex(idx);
        const T = THREE.TSL, reveal = T.uniform(-1), fade = T.uniform(0);
        const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
        m.colorNode = T.color(0x050506);
        m.opacityNode = T.attribute('aMark', 'float').mul(T.step(T.attribute('aT', 'float'), reveal)).mul(fade);
        m.polygonOffset = true;
        m.polygonOffsetFactor = -2;
        const mesh = new THREE.Mesh(g, m);
        mesh.renderOrder = 1;
        ground.add(mesh);
        return { reveal, fade };
      });
    }
    // tyre smoke: puffs left behind each sliding tyre, rising and growing, then gone (pure function of T)
    const PUFFS = 12;
    // soft round puffs that always face the camera (sprites with a radial fade), not solid balls
    const smokeMat = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    {
      const T = THREE.TSL;
      const d = T.uv().sub(0.5).length();
      smokeMat.colorNode = T.color(0xd4d8de);
      smokeMat.opacityNode = T.float(1).sub(T.smoothstep(0.1, 0.5, d)).mul(0.22);
    }
    const smoke = W.map(() =>
      Array.from({ length: PUFFS }, () => {
        const sp = new THREE.Sprite(smokeMat);
        sp.visible = false;
        ground.add(sp);
        return sp;
      }),
    );

    return { rig, spin, contact, slideOf, trails, smoke, PUFFS, lockLbl, tyre0, padGeom: { GAP, halfT, padT, padL, rx: discR - padR / 2 }, padSets, clampArrows, lockSim, absSim, car, shell, bodyMeshes, tyreMeshes, xray, ground, dashes, wheelNodes, wheelR, discs, rings, pedalPivot, valveMats, feed, lines, wires, drivetrain, rack, L, speedLbl, calipers, sensors, ecu, hcu, valves, lineD: [0, 0, 0, 0], wireD: [0, 0, 0, 0], feedD: 0, shaftA: 0 };
}

function updateScene(ctx, s, f) {
    const { theme } = ctx;
    const tech = f.params.tech >= 0.5;

    // ---- x-ray: the body fades out while a see-through shell fades in; tyres become semi-transparent
    const x = f.phase(0) > 0 ? 1 : 0;
    const xk = f.step === 0 ? f.e : 1;
    void x;
    for (const m of s.bodyMeshes) {
      m.material.opacity = 1 - xk;
      m.visible = xk < 0.99; // (fully faded: stop drawing it, so it can't hide what's inside)
    }
    // tyres more solid while locking is the topic
    const tyreK = (1 - 0.72 * xk) + 0.45 * xk * f.visible([3, 4]);
    for (const m of s.tyreMeshes) m.material.opacity = tyreK;
    const close = f.visible([S_CLOSE]);
    for (const m of s.tyre0) m.material.opacity = tyreK * (1 - 0.85 * close); // see past the tyre in the close-up
    s.xray.opacity = 0.05 * xk;

    // ---- what each wheel is doing: [speed m/s of the rim, rotation angle, brake pressure 0..1, valve]
    let carV = V0, travel = V0 * f.time, wheels;
    const cruise = (pressure) => [0, 1, 2, 3].map(() => ({ wr: V0, rot: (V0 * f.time) / 0.3, p: pressure, valve: null, s: 0 }));
    const fromSim = (sim, T, i) => {
      // each wheel slightly out of step with the others (each is controlled on its own)
      const Ti = Math.max(0, T * (1 + 0.035 * i) - 0.012 * i);
      const st = sim.at(Ti);
      return { wr: st.wr, rot: st.rot, p: st.p, valve: st.valve, s: st.s, v: st.v, x: st.x };
    };
    let label = null, story = null, T = 0, carX = 0, carZ = 0, yaw = 0;
    if (f.step <= 1 || f.step === S_ADD || f.step === S_SENS) wheels = cruise(0);
    else if (f.step === 2) wheels = cruise(0.35 * Math.min(f.t * 3, 1)); // a gentle stop: pressure, no lock
    else if (f.step === 3) {
      T = T_LOCK * f.t;
      wheels = [0, 1, 2, 3].map(() => fromSim(s.lockSim, T, 0));
      const st = s.lockSim.at(T);
      carV = st.v; travel = st.x; carX = st.x;
      label = 'lock';
      story = 'lock';
    } else if (f.step === 4) {
      // rear wheels lock (rear left first), the fronts keep rolling: the car swings round
      T = s.spin.stopT * f.t;
      const st = s.spin.at(T);
      wheels = [0, 1, 2, 3].map((i) => ({ wr: st.slide[i] > 0 ? 0 : Math.max(st.u[i], 0), rot: st.rot[i], p: i < 2 ? 0.7 * Math.min(T / 0.2, 1) : Math.min(T / 0.12, 1), valve: null, s: st.slide[i] > 0 ? 1 : 0.08, v: st.v }));
      carV = st.v; carX = st.x; carZ = st.z; yaw = st.psi;
      label = 'lock';
      story = 'spin';
    } else {
      T = f.step === S_CYCLE ? T_ABS * f.t : f.step === S_CLOSE ? T_CLOSE[0] + (T_CLOSE[1] - T_CLOSE[0]) * f.t : Math.min(f.time % LOOP, s.absSim.stopT);
      wheels = [0, 1, 2, 3].map((i) => fromSim(s.absSim, T, i));
      const st = s.absSim.at(T);
      carV = st.v; travel = st.x;
      label = 'abs';
    }

    // ---- the road moves under the car at the car's speed (exactly, during the braking stories, so the
    //      skid marks stay where they were made); in the spin the car itself turns
    if (story) s.ground.position.set(-carX, 0, -carZ);
    else s.ground.position.set(-(((travel % 6) + 6) % 6), 0, 0);
    s.rig.rotation.y = -yaw;

    // ---- locked tyres: skid marks, smoke, LOCKED badges, and the screech
    for (const key of ['lock', 'spin'])
      s.trails[key].forEach((tr) => {
        tr.reveal.value = story === key ? T : -1;
        tr.fade.value = story === key ? 1 : 0;
      });
    const v3 = new ctx.THREE.Vector3();
    let skidLevel = 0, skidPan = 0;
    s.smoke.forEach((puffs, i) => {
      for (let j = 0; j < s.PUFFS; j++) {
        let scale = 0;
        const Tb = T - j * 0.06;
        if (story && Tb > 0 && s.slideOf[story](i, Tb) > 0.3) {
          const age = T - Tb;
          const [px, pz] = s.contact[story](i, Tb);
          scale = (0.05 + age * 0.55) * Math.max(0, 1 - Math.max(0, age - 0.3) / 0.25);
          v3.set(px, 0.06 + age * 0.45, pz);
        }
        const sp = puffs[j];
        sp.visible = scale > 0.01;
        sp.position.copy(v3);
        sp.scale.setScalar(Math.max(scale, 1e-4) * 2.2);
      }
      const sl = story ? s.slideOf[story](i, T) : 0;
      s.lockLbl[i].opacity = sl > 0.3 ? 1 : 0;
      skidLevel += Math.min(sl / V0, 1) * 0.5;
      skidPan += (sl > 0.3 ? (i % 2 ? 0.5 : -0.5) : 0) * 0.25;
    });
    // ABS: short chirps whenever a tyre briefly slides past ~15% slip
    if (label === 'abs') wheels.forEach((w, i) => {
      if (w.s > 0.15 && (w.v ?? 0) > 0.5) {
        skidLevel += 0.18 * Math.min((w.s - 0.15) / 0.1, 1);
        skidPan += (i % 2 ? 0.12 : -0.12);
      }
    });
    const slowNow = f.step === 3 || f.step === 4 || f.step === S_CYCLE || f.step === S_CLOSE;
    ctx.sound.skid('tyres').set(Math.min(skidLevel, 0.9), slowNow ? 0.62 : 1, skidPan);

    // ---- wheels, discs and toothed rings turn with each wheel's own speed
    const ang = (w) => (w.rot * 0.3) / s.wheelR;
    s.wheelNodes.forEach((n, i) => (n.rotation.x = ang(wheels[i])));
    s.discs.forEach((d, i) => (d.rotation.y = -ang(wheels[i]))); // (disc axis is its local y)
    s.rings.forEach((r, i) => (r.rotation.z = -ang(wheels[i])));
    // drivetrain spins while driving (not when braked to a stop)
    s.shaftA += f.dt * (wheels[2].wr / 0.3) * 3.4;
    s.drivetrain[2].rotation.x = s.shaftA;

    // ---- pedal: pressed while braking; pulses back during ABS release
    const press = Math.max(...wheels.map((w) => w.p));
    const kick = label === 'abs' ? wheels.filter((w) => w.valve === -1).length * 0.02 : 0;
    s.pedalPivot.rotation.z = -0.35 * Math.min(press * 1.4, 1) + kick;

    // ---- brake pipes: pulses flow out while pressure is applied, back while released; glow = pressure
    const slowMo = f.step === S_CYCLE || f.step === S_CLOSE;
    const linesOn = f.visible([2, 3, 4, S_ADD, S_CYCLE, S_CLOSE, S_REAL]);
    s.feedD += f.dt * 1.2 * press;
    s.feed.update(s.feedD, Math.min(press * 1.3, 1), linesOn * (press > 0.02 ? 1 : 0.45));
    wheels.forEach((w, i) => {
      const dir = w.valve === -1 ? -1.4 : w.valve === 0 ? 0 : 1.2;
      s.lineD[i] += f.dt * dir * (w.p > 0.02 || w.valve === -1 ? 1 : 0) * (slowMo ? 0.25 : 1);
      s.lines[i].update(s.lineD[i], Math.min(w.p * 1.3, 1), linesOn * (0.45 + 0.55 * Math.min(w.p * 2, 1)));
    });

    // ---- sensor wires: pulses at a rate set by the wheel's speed (a locked wheel sends nothing)
    const wiresOn = f.visible([S_ADD, S_SENS, S_CYCLE, S_CLOSE, S_REAL]);
    wheels.forEach((w, i) => {
      s.wireD[i] += f.dt * (w.wr / V0) * (slowMo ? 0.5 : 1.6);
      s.wires[i].update(s.wireD[i], w.wr > 0.3 ? 1 : 0, wiresOn);
    });

    // ---- brake pads: pressed onto the disc with pressure, pulled back when it is released.
    // They glow with the heat they make: friction power ~ clamping force x disc speed (a locked disc makes none).
    const G = s.padGeom;
    // pads touch at low pressure; during ABS cycling (pressure ~35–55%) the travel is exaggerated so that
    // release / apply can be seen (really the pads stay touching and only the clamping force changes)
    const absView = label === 'abs';
    const clampOf = (p) => {
      if (!absView) return Math.min(Math.max(p / 0.22, 0), 1);
      const k = Math.min(Math.max((p - 0.33) / 0.18, 0), 1);
      return k * k * (3 - 2 * k);
    };
    s.padSets.forEach(({ pads, padMat }, i) => {
      const k = clampOf(wheels[i].p);
      const gap = G.GAP * (1 - k);
      pads.forEach(({ g, sz }) => (g.position.z = sz * (G.halfT + gap)));
      padMat.emissiveIntensity = 2.6 * k * k * Math.min(wheels[i].wr / V0 + 0.15, 1); // hot while clamped on a turning disc
    });
    // squeeze arrows on the close-up brake: length = brake pressure
    const closeK = f.visible([S_CLOSE]);
    const p0 = Math.min(wheels[CLOSE].p, 1), gap0 = G.GAP * (1 - clampOf(wheels[CLOSE].p));
    s.clampArrows.forEach((a, j) => {
      const sz = j ? 1 : -1, len = G.padT * 3.2 * p0 + 1e-4;
      a.set([G.rx, -G.padL * 0.75, sz * (G.halfT + gap0 + G.padT * 1.7 + len)], [0, 0, -sz], len);
      a.opacity = closeK * (p0 > 0.03 ? 1 : 0);
    });

    // ---- valves: green = apply (pressure in), amber = hold, red = release (pressure out)
    const col = { 1: theme.ok, 0: theme.accent, '-1': theme.force };
    s.valveMats.forEach((m, i) => {
      const v = label === 'abs' && (wheels[i].v ?? 1) > 0.4 ? wheels[i].valve : null;
      const c = v === null ? '#4b5560' : col[v];
      m.color.set(c);
      m.emissive.set(c);
      m.emissiveIntensity = v === null ? 0.2 : 1.6;
    });

    // ---- highlights per step
    if (f.step === 1) ctx.highlight([...s.drivetrain]);
    else if (f.step === 2) ctx.highlight([s.pedalPivot, s.calipers[0], s.calipers[1]]);
    else if (f.step === S_ADD) ctx.highlight([s.ecu, s.hcu, ...s.sensors]);
    else if (f.step === S_SENS) ctx.highlight([s.sensors[0], s.rings[0]]);

    // ---- per-wheel readouts and HUD
    const names = ['Front left', 'Front right', 'Rear left', 'Rear right'];
    const vName = { 1: 'apply', 0: 'hold', '-1': 'release' };
    wheels.forEach((w, i) => {
      const kmh = Math.round(w.wr * 3.6);
      const valve = label === 'abs' && (w.v ?? 1) > 0.4 ? ` · ${vName[w.valve]}` : '';
      s.speedLbl[i].text = tech ? `${kmh} km/h · slip ${Math.round(w.s * 100)}%${valve}` : `${kmh} km/h${valve}`;
    });
    const hud = ctx.hud;
    hud.value('v', tech ? 'Car speed $v$' : 'Car speed', carV * 3.6, 'km/h', 0);
    if (tech && label) {
      hud.value('p', 'Pressure, front left', Math.round(wheels[0].p * 100), '%', 0);
      hud.math('s', 's = \\dfrac{v-\\omega r}{v}\\;:\\; \\text{release} > 20\\%,\\ \\text{apply} < 10\\%');
    } else {
      hud.remove('p');
      hud.remove('s');
    }
    if (f.step === S_CLOSE) {
      const w = wheels[CLOSE];
      const k = clampOf(w.p);
      const state = w.valve === -1 ? 'letting go' : k < 0.3 ? 'released' : k > 0.97 ? 'clamped' : 'clamping';
      hud.value('fl', 'Rear-left brake pads', state);
      if (tech) hud.value('flv', 'Its valve', ({ 1: 'apply', 0: 'hold', '-1': 'release' })[w.valve]);
      else hud.remove('flv');
      hud.value('flw', 'Its wheel', Math.round(w.wr * 3.6), 'km/h', 0);
      if (tech) hud.value('flp', 'Its pressure', Math.round(w.p * 100), '%', 0);
      else hud.remove('flp');
    } else {
      hud.remove('fl');
      hud.remove('flv');
      hud.remove('flw');
      hud.remove('flp');
    }
    if (f.step === S_CYCLE) hud.note('slow', `Slow motion ×${Math.round(DUR[S_CYCLE] / T_ABS)}`);
    else if (f.step === S_CLOSE) hud.note('slow', `Slow motion ×${Math.round(DUR[S_CLOSE] / (T_CLOSE[1] - T_CLOSE[0]))}`);
    else if (f.step === 3) hud.note('slow', `Slow motion ×${Math.round(DUR[3] / T_LOCK)}`);
    else if (f.step === 4) hud.note('slow', `Slow motion ×${Math.round(DUR[4] / s.spin.stopT)}`);
    else hud.remove('slow');
    if (f.step === 3) hud.note('lk', 'All four wheels LOCKED (0 km/h) while the car still moves');
    else if (f.step === 4) hud.note('lk', `Rear wheels locked · the car has turned ${Math.round(Math.abs(yaw) * 180 / Math.PI)}°`);
    else hud.remove('lk');
    void names;
}
