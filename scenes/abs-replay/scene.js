// The same emergency stop, WITH ABS: the wheels keep turning, the car steers around the pedestrian and
// stops shorter. Ends side by side with the locked-wheel stop from "Emergency stop without ABS".
//
// Car: Kenney "Car Kit" sedan (CC0). Pedestrian: Quaternius "Universal Animation Library" mannequin (CC0).
// Physics (same as abs-emergency): quarter car + Burckhardt tyre model for wet asphalt; the ABS is a 3-phase
// valve (apply below 10% slip, hold between, release above 20%). The swerve is kinematic: with the tyres
// still rolling there is sideways grip, so the car follows the driver's steering (about 2 m to the right).
// The car stays at the origin and the street moves past it.

const KMH = 1 / 3.6;
const V0 = 50 * KMH;
const CROSS_X = 16;
const LANE_Z = -1.75;
const ROAD_HALF = 3.5;
const APPROACH_T = 3.6;
const T_A = 0.9; // story seconds in the slow-motion wheel shot
const T_STEER = 0.55; // the driver starts steering
const SWERVE = 2.0; // metres to the right by the time the car stops
const CAR_LEN = 4.4;
const PED_H = 1.72;
const WALK = 1.3;
const PED_Z0 = 4.6;
const PED_STOP_T = 0.55;
const PED_STOP_Z = -2.3;
const DUR = [2, 6, 15.8, 9, 3];

const TYRE = { dry: [1.28, 23.99, 0.52], wet: [0.857, 33.82, 0.347], snow: [0.1946, 94.13, 0.0646] };
const mu = (c, s) => c[0] * (1 - Math.exp(-c[1] * s)) - c[2] * s;

function brakeSim(surface, abs) {
  const c = TYRE[surface];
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
    if (time <= 0) return { t: time, x: V0 * time, v: V0, wr: V0, s: 0, p: 0, rot: (V0 * time) / r, valve: 1 };
    const f = Math.min(time / step, n - 1);
    const i = Math.floor(f), k = f - i, j = Math.min(i + 1, n - 1);
    const L = (A) => A[i] + (A[j] - A[i]) * k;
    return { t: time, x: L(X), v: L(V), wr: L(WR), s: L(S), p: L(P), rot: L(ROT), valve: VALVE[i] };
  };
  return { at, stopX: X[n - 1], stopT: T[n - 1], r };
}

export default {
  title: 'The same stop, with ABS',
  kind: '3d',
  params: {
    tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Again, with ABS',
      caption: 'Same wet street, same 50 km/h. This car has anti-lock brakes.',
      duration: DUR[0],
      camera: { pos: [-9.5, 2.6, LANE_Z - 6.5], target: [2.5, 0.7, LANE_Z] },
    },
    {
      title: 'Someone steps out',
      caption: 'The driver stamps on the brake just as hard as before.',
      duration: DUR[1],
      camera: { pos: [-11, 5.5, LANE_Z - 8], target: [12, 0, 0] },
    },
    {
      title: 'The wheels keep turning',
      caption: 'Slow motion: whenever a wheel starts to lock, ABS eases the brake, then squeezes again. Short, broken skid marks.',
      duration: DUR[2],
      camera: { pos: [3.6, 0.85, LANE_Z - 5.4], target: [1.2, 0.45, LANE_Z] },
    },
    {
      title: 'Now it can steer',
      caption: 'The tyres are still rolling, so they still grip sideways: the car turns and goes around the pedestrian.',
      duration: DUR[3],
      camera: { pos: [-7, 15, LANE_Z + 4], target: [7, 0, LANE_Z + 0.6] },
    },
    {
      title: 'Shorter, and in control',
      caption: 'With ABS: about 13 m, steering all the way. Locked wheels: almost 20 m, straight on.',
      duration: DUR[4],
      camera: { pos: [5, 21, 9], target: [7.5, 0, -0.2] },
    },
  ],

  async setup(ctx) {
    const { THREE, kit, theme } = ctx;
    const T = THREE.TSL;
    ctx.fog(26, 72);

    const sim = brakeSim('wet', true);
    const lock = brakeSim('wet', false);
    const carM = await kit.loadModel('abs/car/sedan.glb');
    const ghostM = carM.clone();
    const pedM = await kit.loadModel('abs/person/mannequin.glb');

    // ---------------------------------------------------------------- the car
    const fitCar = (root) => {
      root.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(root);
      const size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const S = CAR_LEN / size.z;
      root.scale.setScalar(S);
      root.position.set(-c.x * S, -b.min.y * S, -c.z * S);
      return { halfLen: (size.z * S) / 2 };
    };
    const carModel = carM.root;
    const { halfLen } = fitCar(carModel);
    const car = kit.group(carModel);
    car.rotation.y = Math.PI / 2;
    const carPose = kit.group(car); // yaw (swerve) and pitch (nose dive)
    carPose.position.z = LANE_Z;
    ctx.add(carPose);
    const wheels = ['front-left', 'front-right', 'back-left', 'back-right'].map((n) => {
      const w = carModel.getObjectByName(`wheel-${n}`);
      if (!w) throw new Error(`sedan.glb has no wheel-${n}`);
      w.rotation.order = 'YXZ';
      return w;
    });
    car.updateWorldMatrix(true, true);
    const wheelR = new THREE.Box3().setFromObject(wheels[0]).getSize(new THREE.Vector3()).y / 2;
    // wheel positions in the car's own frame (x forward, z right), relative to the car centre
    const wheelLocal = wheels.map((w) => {
      const p = w.getWorldPosition(new THREE.Vector3());
      return [p.x, p.z - LANE_Z];
    });

    // the car's path: front bumper travel from the simulation, swerve to the right once the driver steers
    const swerve = (Tt) => {
      const k = Math.min(Math.max((Tt - T_STEER) / (sim.stopT - T_STEER), 0), 1);
      return SWERVE * k * k * (3 - 2 * k);
    };
    const pose = (Tt) => {
      const st = sim.at(Tt);
      const z = LANE_Z + swerve(Tt);
      const dx = Math.max(sim.at(Tt + 0.02).x - st.x, 1e-4), dz = swerve(Tt + 0.02) - swerve(Tt);
      const yaw = Math.atan2(dz, dx); // + = towards +z (right)
      const cx = st.x - halfLen * Math.cos(yaw), cz = z - halfLen * Math.sin(yaw);
      return { st, cx, cz, yaw };
    };

    // ---------------------------------------------------------------- the street
    const world = kit.group();
    world.userData.ignoreBounds = true;
    ctx.add(world);
    const X0 = -150, X1 = 80, LEN = X1 - X0;
    const asphalt = new THREE.MeshPhysicalNodeMaterial({ metalness: 0 });
    {
      const q = T.positionLocal;
      const grain = T.mx_noise_float(q.mul(T.vec3(7, 7, 1)));
      const blot = T.mx_fractal_noise_float(q.mul(T.vec3(0.35, 0.9, 1)), 3, 2.0, 0.5, 1.0);
      const puddle = T.smoothstep(0.18, 0.42, blot);
      const base = T.mix(T.color(0x2b2e33), T.color(0x34383e), T.smoothstep(-0.6, 0.6, grain));
      asphalt.colorNode = T.mix(base, T.color(0x16181b), puddle.mul(0.8));
      asphalt.roughnessNode = T.mix(T.float(0.62).add(grain.mul(0.08)), T.float(0.24), puddle);
      asphalt.specularIntensityNode = T.mix(T.float(0.5), T.float(0.35), puddle);
    }
    const road = new THREE.Mesh(new THREE.PlaneGeometry(LEN, ROAD_HALF * 2), asphalt);
    road.rotation.x = -Math.PI / 2;
    road.position.set((X0 + X1) / 2, 0, 0);
    road.receiveShadow = true;
    world.add(road);
    const paint = new THREE.MeshStandardNodeMaterial({ color: 0xe9ecef, roughness: 0.5 });
    const stripes = [];
    for (let x = X0; x < X1; x += 6) stripes.push([x + 1.5, 0, 3, 0.14]);
    stripes.push([(X0 + X1) / 2, -ROAD_HALF + 0.25, LEN, 0.12], [(X0 + X1) / 2, ROAD_HALF - 0.25, LEN, 0.12]);
    for (let z = -ROAD_HALF + 0.6; z <= ROAD_HALF - 0.5; z += 1.0) stripes.push([CROSS_X, z, 3.2, 0.5]);
    const stripeMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.012, 1), paint, stripes.length);
    const mtx = new THREE.Matrix4();
    stripes.forEach(([x, z, lx, lz], i) => stripeMesh.setMatrixAt(i, mtx.compose(new THREE.Vector3(x, 0.006, z), new THREE.Quaternion(), new THREE.Vector3(lx, 1, lz))));
    stripeMesh.receiveShadow = true;
    world.add(stripeMesh);
    const kerbMat = new THREE.MeshStandardNodeMaterial({ color: 0x8d939b, roughness: 0.8 });
    const paveMat = new THREE.MeshStandardNodeMaterial({ color: 0x5b6068, roughness: 0.85 });
    for (const side of [-1, 1]) {
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(LEN, 0.15, 0.22), kerbMat);
      kerb.position.set((X0 + X1) / 2, 0.075, side * (ROAD_HALF + 0.11));
      const pave = new THREE.Mesh(new THREE.BoxGeometry(LEN, 0.14, 3.2), paveMat);
      pave.position.set((X0 + X1) / 2, 0.07, side * (ROAD_HALF + 0.22 + 1.6));
      for (const m of [kerb, pave]) m.receiveShadow = true;
      world.add(kerb, pave);
    }
    const poleMat = new THREE.MeshStandardNodeMaterial({ color: 0x3c4249, roughness: 0.5, metalness: 0.6 });
    const lampMat = new THREE.MeshStandardNodeMaterial({ color: 0xffe2b0, emissive: 0xffc677, emissiveIntensity: 2.2 });
    for (let x = X0 + 4; x < X1; x += 24)
      for (const side of [-1, 1]) {
        const z = side * (ROAD_HALF + 1.0);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 10), poleMat);
        pole.position.set(x, 2.6, z);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.2), poleMat);
        arm.position.set(x, 5.15, z - side * 0.55);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.22), lampMat);
        lamp.position.set(x, 5.08, z - side * 1.05);
        pole.castShadow = true;
        world.add(pole, arm, lamp);
      }

    // ---------------------------------------------------------------- tyre marks along the real (curving) path
    // Faint and broken: ABS lets each tyre slide only briefly (dark only above ~15% slip).
    const SEG = 500;
    const marks = wheelLocal.map(([lx, lz]) => {
      const pos = new Float32Array((SEG + 1) * 2 * 3), at = new Float32Array((SEG + 1) * 2), mk = new Float32Array((SEG + 1) * 2);
      const idx = [];
      for (let i = 0; i <= SEG; i++) {
        const Tt = (sim.stopT * i) / SEG;
        const { st, cx, cz, yaw } = pose(Tt);
        const c = Math.cos(yaw), sn = Math.sin(yaw);
        const wx = cx + lx * c - lz * sn, wz = cz + lx * sn + lz * c;
        const dark = Math.min(Math.max((st.s - 0.15) / 0.12, 0), 1) * 0.55;
        for (let j = 0; j < 2; j++) {
          const o = (i * 2 + j) * 3, side = j ? 0.11 : -0.11;
          pos[o] = wx - side * sn;
          pos[o + 1] = 0.014;
          pos[o + 2] = wz + side * c;
          at[i * 2 + j] = Tt;
          mk[i * 2 + j] = dark;
        }
        if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aT', new THREE.BufferAttribute(at, 1));
      g.setAttribute('aMark', new THREE.BufferAttribute(mk, 1));
      g.setIndex(idx);
      g.computeVertexNormals();
      const reveal = T.uniform(-1);
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
      m.colorNode = T.color(0x07080a);
      m.opacityNode = T.attribute('aMark', 'float').mul(T.step(T.attribute('aT', 'float'), reveal));
      m.polygonOffset = true;
      m.polygonOffsetFactor = -2;
      const strip = new THREE.Mesh(g, m);
      strip.renderOrder = 1;
      world.add(strip);
      return reveal;
    });
    // the locked car's long black marks, for the comparison at the end (straight, in its lane)
    const lockMarks = wheelLocal.map(([lx, lz]) => {
      const len = lock.stopX;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.22), new THREE.MeshBasicNodeMaterial({ color: 0x07080a, transparent: true, opacity: 0, depthWrite: false }));
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(-halfLen + lx + len / 2, 0.013, LANE_Z + lz);
      strip.material.polygonOffset = true;
      strip.material.polygonOffsetFactor = -2;
      world.add(strip);
      return strip;
    });

    // ---------------------------------------------------------------- the pedestrian
    const ped = pedM.root;
    {
      ped.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(ped);
      ped.scale.setScalar(PED_H / b.getSize(new THREE.Vector3()).y);
    }
    const pedAnim = pedM.animator();
    const pedG = kit.group(ped);
    world.add(pedG);

    // ---------------------------------------------------------------- comparison: the car without ABS, and the two distances
    fitCar(ghostM.root);
    const ghostMat = kit.mat.ghost(theme.force, 0.22);
    ghostM.root.traverse((o) => {
      if (o.isMesh) {
        o.material = ghostMat;
        o.castShadow = false;
      }
    });
    const ghost = kit.group(ghostM.root);
    ghost.rotation.y = Math.PI / 2;
    ghost.position.set(lock.stopX - halfLen, 0, LANE_Z);
    world.add(ghost);
    const endPose = pose(sim.stopT);
    const lineLock = kit.line([[0, 0.05, -ROAD_HALF + 0.12], [lock.stopX, 0.05, -ROAD_HALF + 0.12]], { color: theme.force });
    const lineAbs = kit.line([[0, 0.05, ROAD_HALF - 0.12], [sim.stopX, 0.05, ROAD_HALF - 0.12]], { color: theme.ok });
    world.add(lineLock, lineAbs);
    const lockEnd = kit.group(), absEnd = kit.group(), brakeAt = kit.group();
    lockEnd.position.set(lock.stopX, 0.05, -ROAD_HALF + 0.12);
    absEnd.position.set(sim.stopX, 0.05, ROAD_HALF - 0.12);
    brakeAt.position.set(0, 0.05, 0);
    world.add(lockEnd, absEnd, brakeAt);

    // steering path the driver aims for (same as before) — this time the car follows it
    const pathPts = [];
    for (let i = 0; i <= 40; i++) {
      const Tt = T_STEER + ((sim.stopT - T_STEER) * i) / 40;
      const st = sim.at(Tt);
      pathPts.push([st.x, 0.08, LANE_Z + swerve(Tt)]);
    }
    const path = kit.pipe(pathPts, { radius: 0.05, material: kit.mat.glow(theme.ok, 1.2) });
    path.material.transparent = true;
    world.add(path);

    // ---------------------------------------------------------------- rain
    const RAIN = 650;
    const rain = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.012, 0.55, 0.012),
      new THREE.MeshBasicNodeMaterial({ color: 0xbfd4ff, transparent: true, opacity: 0.32, depthWrite: false }),
      RAIN,
    );
    rain.userData.ignoreBounds = true;
    rain.frustumCulled = false;
    const seeds = Array.from({ length: RAIN }, (_, i) => {
      const h = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
      return [-18 + 44 * h(1), 13 * h(2), -10 + 20 * h(3)];
    });
    ctx.add(rain);

    // ---------------------------------------------------------------- labels
    const skidAt = kit.group();
    skidAt.position.set(-halfLen - 1.2, 0.02, LANE_Z - 0.75);
    ctx.add(skidAt);
    const pathEnd = kit.group();
    pathEnd.position.set(...pathPts[pathPts.length - 1]);
    world.add(pathEnd);
    const L = {
      ped: ctx.label(pedG, 'Pedestrian', { steps: [1], at: [0, 1.9, 0], offset: [60, -60] }),
      wheel: ctx.label(wheels[0], 'Wheel still turning', { steps: [2], offset: [-150, 110], color: theme.ok }),
      skid: ctx.label(skidAt, 'Short, broken marks', { steps: [2], offset: [-120, 70] }),
      path: ctx.label(pathEnd, 'Steers around', { steps: [3], offset: [70, -50], color: theme.ok }),
      abs: ctx.label(absEnd, `With ABS: ${sim.stopX.toFixed(1)} m`, { steps: [4], offset: [40, 60], color: theme.ok }),
      lock: ctx.label(lockEnd, `Wheels locked: ${lock.stopX.toFixed(1)} m`, { steps: [4], offset: [40, -60], color: theme.force }),
      brake: ctx.label(brakeAt, 'Driver brakes here', { steps: [4], offset: [-150, 40] }),
    };

    return { sim, lock, pose, car, carPose, wheels, wheelR, halfLen, world, marks, lockMarks, pedG, pedAnim, ghost, ghostMat, lineLock, lineAbs, path, rain, seeds, L, endPose };
  },

  update(ctx, s, f) {
    const { THREE } = ctx;
    const { sim } = s;
    const tech = f.params.tech >= 0.5;

    let T = 0, slow = 1, cruise = false;
    if (f.step === 0) cruise = true;
    else if (f.step === 1) T = Math.min(0, -APPROACH_T + f.t * DUR[1]);
    else if (f.step === 2) { T = T_A * f.t; slow = DUR[2] / T_A; }
    else if (f.step === 3) { T = T_A + (sim.stopT - T_A) * f.t; slow = DUR[3] / (sim.stopT - T_A); }
    else T = sim.stopT;

    // ---- car pose and the street around it
    let cx, cz, yaw = 0, st;
    if (cruise) {
      const front = -V0 * APPROACH_T - 24 + ((V0 * f.time) % 24);
      cx = front - s.halfLen;
      cz = LANE_Z;
      st = { v: V0, wr: V0, s: 0, p: 0, rot: (V0 * f.time) / sim.r, valve: 1, x: front };
    } else {
      const P = s.pose(T);
      cx = P.cx; cz = P.cz; yaw = P.yaw; st = P.st;
    }
    s.world.position.x = -cx;
    s.carPose.position.z = cz;
    const moving = !cruise && T > 0 && st.v > 0.05;
    s.carPose.rotation.set(0, -yaw, moving ? -0.022 * Math.min(T / 0.3, 1) * (0.7 + 0.3 * st.p) : 0);
    const wheelAngle = (st.rot * sim.r) / s.wheelR;
    const steer = !cruise && T > T_STEER ? -THREE.MathUtils.degToRad(16) * Math.min((T - T_STEER) / 0.25, 1) * (T < sim.stopT - 0.2 ? 1 : 0.5) : 0;
    s.wheels.forEach((w, i) => {
      w.rotation.x = wheelAngle;
      w.rotation.y = i < 2 ? steer : 0;
    });
    s.marks.forEach((u) => (u.value = cruise ? -1 : T));

    // ---- pedestrian: steps out, stops, watches the car go round
    const Tw0 = PED_STOP_T - (PED_Z0 - PED_STOP_Z) / WALK;
    let pz = PED_Z0, facing = Math.PI, walking = false;
    if (!cruise && T > Tw0) {
      if (T < PED_STOP_T) {
        pz = PED_Z0 - WALK * (T - Tw0);
        walking = true;
      } else {
        pz = PED_STOP_Z;
        facing = Math.PI + (-Math.PI / 2 - Math.PI) * Math.min((T - PED_STOP_T) / 0.35, 1);
      }
    }
    s.pedG.position.set(CROSS_X, 0, pz);
    s.pedG.rotation.y = facing;
    if (walking) s.pedAnim.pose(['Walk_Loop', T - Tw0]);
    else s.pedAnim.pose(['Idle_Loop', f.time]);

    // ---- the steering path (step 3) and the comparison (step 4)
    const pv = f.visible([3]);
    s.path.visible = pv > 0.02;
    s.path.material.opacity = pv;
    const end = f.visible([4]);
    s.ghost.visible = end > 0.02;
    s.ghostMat.opacity = 0.22 * end;
    for (const m of s.lockMarks) m.material.opacity = 0.7 * end;
    for (const l of [s.lineLock, s.lineAbs]) {
      l.visible = end > 0.02;
      l.material.opacity = end;
    }

    // ---- rain
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const fall = f.time * 11;
    s.seeds.forEach(([x, y, z], i) => {
      const yy = (((y - fall) % 13) + 13) % 13;
      s.rain.setMatrixAt(i, m4.compose(p.set(x, yy, z), q, sc));
    });
    s.rain.instanceMatrix.needsUpdate = true;

    // ---- HUD
    const hud = ctx.hud;
    const valveName = { 1: 'apply', 0: 'hold', '-1': 'release' };
    if (f.step === 0) {
      hud.clear();
      hud.value('v', 'Speed', 50, 'km/h', 0);
      hud.value('abs', 'ABS', 'ready');
    } else {
      hud.value('v', tech ? 'Car speed $v$' : 'Speed', st.v * 3.6, 'km/h', 0);
      const working = !cruise && T > 0 && st.v > 0.4;
      if (tech) {
        hud.value('w', 'Wheel speed $\\omega r$', st.wr * 3.6, 'km/h', 0);
        hud.value('s', 'Slip $s$', Math.round(st.s * 100), '%', 0);
        hud.value('p', 'Brake pressure', Math.round(st.p * 100), '%', 0);
        hud.value('abs', 'ABS valve', working ? valveName[st.valve] : T > 0 ? 'off (stopped)' : 'ready');
        hud.value('d', 'Distance since braking', Math.max(0, st.x), 'm', 1);
        hud.remove('wl');
      } else {
        hud.value('wl', 'Wheels', T <= 0 ? 'rolling' : st.v < 0.05 ? 'stopped' : 'turning');
        hud.value('abs', 'ABS', working ? 'working' : T > 0 ? 'done' : 'ready');
        ['w', 's', 'p', 'd'].forEach((k) => hud.remove(k));
      }
    }
    if (slow > 1.5 && (f.step === 2 || f.step === 3)) hud.note('slow', `Slow motion ×${Math.round(slow)}`);
    else hud.remove('slow');
    if (f.step === 1 && f.t * DUR[1] >= APPROACH_T) hud.note('brake', 'Brake pedal: pressed fully');
    else hud.remove('brake');
    // ---- sound: ABS lets the tyres slip only briefly, so instead of one long screech: short chirps
    const chirp = !cruise && T > 0 && st.v > 0.5 && st.s > 0.15 ? 0.4 * Math.min((st.s - 0.15) / 0.1, 1) : 0;
    ctx.sound.skid('tyres').set(chirp, slow > 1.5 ? 0.62 : 1, 0);
    if (f.step === 4) hud.note('cmp', `Stopping distance: ${sim.stopX.toFixed(1)} m with ABS · ${s.lock.stopX.toFixed(1)} m with locked wheels`);
    else hud.remove('cmp');
  },
};
