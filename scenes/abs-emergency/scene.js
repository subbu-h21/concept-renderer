// Emergency stop on a wet road WITHOUT ABS: the wheels lock, the car slides, and it cannot steer.
//
// Car: Kenney "Car Kit" sedan (CC0). Pedestrian: Quaternius "Universal Animation Library" mannequin (CC0).
// Physics: a quarter-car model with the Burckhardt tyre-friction curve for wet asphalt, integrated once in
// setup (0.5 ms steps). Every frame only looks the result up, so the scene scrubs and replays exactly.
// The car stays at the origin and the street moves past it, so the step cameras ride along with the car.

const KMH = 1 / 3.6;
const V0 = 50 * KMH; // 13.9 m/s
const CROSS_X = 16; // the zebra crossing: metres ahead of the car's front bumper at the moment the driver brakes
const FREEZE_GAP = 1.3; // the story stops the car this far short of the pedestrian (we never show a collision)
const LANE_Z = -1.75; // driving towards +x and keeping left: the left lane is at -z
const ROAD_HALF = 3.5;
const APPROACH_T = 3.6; // seconds of driving before the brake (50 m)
const T_LOCK_SHOT = 0.6; // story seconds shown in the slow-motion wheel shot (the rest of the slide is the steering step)
const CAR_LEN = 4.4;
const PED_H = 1.72;
const WALK = 1.3; // m/s
const PED_Z0 = 4.6; // pavement, far side
const PED_STOP_T = 0.55; // he freezes this long after the brake goes on
const PED_STOP_Z = -2.3; // ...standing in the car's path, on the kerb side

// Burckhardt tyre model: mu(s) = c1 (1 - e^(-c2 s)) - c3 s, s = slip ratio (0 rolling, 1 locked)
const TYRE = { dry: [1.28, 23.99, 0.52], wet: [0.857, 33.82, 0.347], snow: [0.1946, 94.13, 0.0646] };
const mu = (c, s) => c[0] * (1 - Math.exp(-c[1] * s)) - c[2] * s;

// Quarter car (1300 kg car / 4), wheel radius 0.3 m, wheel inertia 1.2 kg m^2, max brake torque 1600 N m.
// abs=false: pressure follows the pedal. abs=true: 3-phase valve (apply < 10% slip < hold < 20% slip < release).
function brakeSim(surface, abs) {
  const c = TYRE[surface];
  const m = 1300 / 4, g = 9.81, N = m * g, r = 0.3, J = 1.2, Tmax = 1600, dt = 0.0005, every = 10;
  let v = V0, w = V0 / r, x = 0, p = 0, t = 0, rot = 0;
  const T = [], X = [], V = [], WR = [], S = [], P = [], ROT = [], VALVE = [];
  for (let i = 0; t < 8; i++, t += dt) {
    const pedal = Math.min(t / 0.15, 1); // panic: pedal fully down in 0.15 s
    const s = Math.min(1, Math.max(0, (v - w * r) / Math.max(v, 1e-3)));
    let valve = 1; // 1 apply, 0 hold, -1 release
    if (!abs) p += (pedal - p) * Math.min(dt / 0.04, 1);
    else {
      if (v < 1.5) valve = 1; // ABS hands back at walking pace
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
  // first time the car's front reaches x
  const timeAt = (xx) => {
    for (let i = 0; i < n; i++) if (X[i] >= xx) return T[i];
    return T[n - 1];
  };
  return { at, timeAt, stopX: X[n - 1], stopT: T[n - 1], r };
}

export default {
  title: 'Emergency stop without ABS',
  kind: '3d',
  params: {
    tech: { label: 'Show the numbers (engineering)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'A wet evening',
      caption: 'A car drives down a wet street at 50 km/h.',
      duration: 2,
      camera: { pos: [-9.5, 2.6, LANE_Z - 6.5], target: [2.5, 0.7, LANE_Z] },
    },
    {
      title: 'Someone steps out',
      caption: 'A pedestrian steps onto the road. The driver panics and stamps on the brake as hard as possible.',
      duration: 8.4,
      camera: { pos: [-11, 5.5, LANE_Z - 8], target: [12, 0, 0] },
    },
    {
      title: 'The wheels lock',
      caption: 'Slow motion: the brakes stop the wheels turning. The tyres slide over the road instead of rolling.',
      duration: 12.2,
      camera: { pos: [3.6, 0.85, LANE_Z - 5.4], target: [1.2, 0.45, LANE_Z] },
    },
    {
      title: 'It cannot steer',
      caption: 'The driver steers away, but a sliding tyre cannot steer. The car slides straight on.',
      duration: 10.6,
      camera: { pos: [-7, 15, LANE_Z + 4], target: [7, 0, LANE_Z + 0.6] },
    },
    {
      title: 'Far too long to stop',
      caption: 'With locked wheels the car would need almost 20 m to stop. ABS was invented to prevent this.',
      duration: 3,
      camera: { pos: [5, 21, 9], target: [6.5, 0, -0.5] },
    },
  ],

  async setup(ctx) {
    const { THREE, kit, theme } = ctx;
    const T = THREE.TSL;
    ctx.fog(26, 72);

    const sim = brakeSim('wet', false);
    const carM = await kit.loadModel('abs/car/sedan.glb');
    const ghostM = carM.clone(); // (clone before resizing the original: clones copy its current scale)
    const pedM = await kit.loadModel('abs/person/mannequin.glb');

    // ---------------------------------------------------------------- the car (stays at the origin)
    const fitCar = (root) => {
      root.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(root);
      const size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const S = CAR_LEN / size.z;
      root.scale.setScalar(S);
      root.position.set(-c.x * S, -b.min.y * S, -c.z * S);
      return { S, halfLen: (size.z * S) / 2 };
    };
    const carModel = carM.root;
    const { halfLen } = fitCar(carModel);
    const car = kit.group(carModel);
    car.rotation.y = Math.PI / 2; // model faces +z; the street runs along +x
    const carTilt = kit.group(car); // pitches the body (nose dives under braking) about the street's z axis
    carTilt.position.z = LANE_Z;
    ctx.add(carTilt);
    const wheelNames = ['front-left', 'front-right', 'back-left', 'back-right'];
    const wheels = wheelNames.map((n) => {
      const w = carModel.getObjectByName(`wheel-${n}`);
      if (!w) throw new Error(`sedan.glb has no wheel-${n}`);
      w.rotation.order = 'YXZ'; // steer (y) then spin (x)
      return w;
    });
    car.updateWorldMatrix(true, true);
    const wheelR = new THREE.Box3().setFromObject(wheels[0]).getSize(new THREE.Vector3()).y / 2;
    const wheelPos = wheels.map((w) => w.getWorldPosition(new THREE.Vector3())); // car at x=0, z=LANE_Z

    // ---------------------------------------------------------------- the street (moves past the car)
    const world = kit.group();
    world.userData.ignoreBounds = true;
    ctx.add(world);
    const X0 = -150, X1 = 80, LEN = X1 - X0;

    const asphalt = new THREE.MeshPhysicalNodeMaterial({ metalness: 0 });
    {
      const q = T.positionLocal; // plane local coords: x along the road, y across it
      const grain = T.mx_noise_float(q.mul(T.vec3(7, 7, 1)));
      const blot = T.mx_fractal_noise_float(q.mul(T.vec3(0.35, 0.9, 1)), 3, 2.0, 0.5, 1.0);
      const puddle = T.smoothstep(0.18, 0.42, blot);
      const base = T.mix(T.color(0x2b2e33), T.color(0x34383e), T.smoothstep(-0.6, 0.6, grain));
      // puddles: darker and smoother, but not mirrors (a mirror would reflect the bright studio light as white blotches)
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
    for (let x = X0; x < X1; x += 6) stripes.push([x + 1.5, 0, 3, 0.14]); // dashed centre line
    stripes.push([(X0 + X1) / 2, -ROAD_HALF + 0.25, LEN, 0.12], [(X0 + X1) / 2, ROAD_HALF - 0.25, LEN, 0.12]); // edge lines
    for (let z = -ROAD_HALF + 0.6; z <= ROAD_HALF - 0.5; z += 1.0) stripes.push([CROSS_X, z, 3.2, 0.5]); // zebra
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
    // street lamps every 24 m (a multiple of the 6 m dash period, so the cruising loop is seamless)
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

    // ---------------------------------------------------------------- skid marks (revealed as the wheels pass)
    // One strip per wheel from where the brake goes on to where the car stops; darkness = how much the tyre slides.
    const markMat = (reveal) => {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
      const xs = T.attribute('aX', 'float'), k = T.attribute('aMark', 'float');
      m.colorNode = T.color(0x07080a);
      m.opacityNode = k.mul(0.82).mul(T.step(xs, reveal));
      m.polygonOffset = true;
      m.polygonOffsetFactor = -2;
      return m;
    };
    const SEG = 400;
    const marks = wheelPos.map((wp) => {
      const axle = wp.x; // offset of this axle from the car centre
      const x0 = -halfLen + axle; // wheel x at the moment of braking (front bumper at 0)
      const x1 = sim.stopX - halfLen + axle;
      const pos = new Float32Array((SEG + 1) * 2 * 3), ax = new Float32Array((SEG + 1) * 2), mk = new Float32Array((SEG + 1) * 2);
      const idx = [];
      for (let i = 0; i <= SEG; i++) {
        const x = x0 + ((x1 - x0) * i) / SEG;
        const s = sim.at(sim.timeAt(x - x0)).s;
        const dark = Math.min(Math.max((s - 0.3) / 0.5, 0), 1);
        for (let j = 0; j < 2; j++) {
          const o = (i * 2 + j) * 3;
          pos[o] = x;
          pos[o + 1] = 0.014;
          pos[o + 2] = wp.z + (j ? 0.11 : -0.11);
          ax[i * 2 + j] = x;
          mk[i * 2 + j] = dark;
        }
        if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aX', new THREE.BufferAttribute(ax, 1));
      g.setAttribute('aMark', new THREE.BufferAttribute(mk, 1));
      g.setIndex(idx);
      g.computeVertexNormals();
      const reveal = T.uniform(-1e9);
      const strip = new THREE.Mesh(g, markMat(reveal));
      strip.userData.reveal = reveal;
      strip.renderOrder = 1;
      world.add(strip);
      return { strip, axle };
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

    // ---------------------------------------------------------------- "where it would have stopped": a ghost car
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
    ghost.position.set(sim.stopX - halfLen, 0, LANE_Z);
    world.add(ghost);
    const distLine = kit.line([[-0.0, 0.05, LANE_Z - 1.25], [sim.stopX, 0.05, LANE_Z - 1.25]], { color: theme.force });
    world.add(distLine);

    // ---------------------------------------------------------------- steering: where the driver aims vs where the car goes
    const aimPts = [];
    for (let i = 0; i <= 24; i++) {
      const k = i / 24;
      aimPts.push([k * 9, 0.08, LANE_Z + 3.0 * k * k]); // a curve out to the right (+z, the empty lane), around the person
    }
    const aimPath = kit.pipe(aimPts, { radius: 0.05, material: kit.mat.glow(theme.ok, 1.2) });
    world.add(aimPath);
    const aimEnd = kit.group();
    aimEnd.position.set(...aimPts[aimPts.length - 1]);
    aimPath.add(aimEnd);
    const goArrow = kit.arrow({ color: theme.force, thickness: 0.07 });
    goArrow.set([halfLen + 0.2, 0.12, LANE_Z], [1, 0, 0], 6);
    ctx.add(goArrow);
    const goEnd = kit.group();
    goEnd.position.set(halfLen + 6, 0.15, LANE_Z);
    const skidAt = kit.group();
    skidAt.position.set(-halfLen - 1.4, 0.02, LANE_Z - 0.75);
    ctx.add(goEnd, skidAt);

    // ---------------------------------------------------------------- rain (around the car; pure function of time)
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
    const brakeMark = kit.group();
    brakeMark.position.set(0, 0.05, LANE_Z + 1.3);
    world.add(brakeMark);
    const L = {
      ped: ctx.label(pedG, 'Pedestrian', { steps: [1], at: [0, 1.9, 0], offset: [60, -60] }),
      wheel: ctx.label(wheels[0], 'Wheel locked: not turning', { steps: [2], offset: [-150, 110], color: theme.force }),
      skid: ctx.label(skidAt, 'Skid marks', { steps: [2, 3], offset: [-120, 70] }),
      aim: ctx.label(aimEnd, 'Where the driver steers', { steps: [3], offset: [-40, -70], color: theme.ok }),
      go: ctx.label(goEnd, 'Where the car goes', { steps: [3], offset: [90, 60], color: theme.force }),
      brake: ctx.label(brakeMark, 'Driver brakes here', { steps: [4], offset: [-120, 50] }),
      ghost: ctx.label(ghost, `Would stop here: ${sim.stopX.toFixed(1)} m`, { steps: [4], at: [0, 1.6, 0], offset: [110, -60], color: theme.force }),
    };

    // the story stops just short of the pedestrian
    const T_FREEZE = sim.timeAt(CROSS_X - 0.3 - FREEZE_GAP);
    return { sim, car, carTilt, wheels, wheelR, wheelPos, halfLen, world, marks, pedG, pedAnim, ghost, ghostMat, distLine, aimPath, goArrow, rain, seeds, L, T_FREEZE, brakeMark };
  },

  update(ctx, s, f) {
    const { THREE } = ctx;
    const { sim } = s;
    const tech = f.params.tech >= 0.5;

    // ---- story time T (seconds; 0 = the driver brakes) and slow-motion factor for each step
    let T = 0, slow = 1, cruise = false;
    if (f.step === 0) cruise = true;
    else if (f.step === 1) T = Math.min(0, -APPROACH_T + f.t * 8.4); // real time, then hold at the moment of braking
    else if (f.step === 2) { T = T_LOCK_SHOT * f.t; slow = 12.2 / T_LOCK_SHOT; }
    else if (f.step === 3) { T = T_LOCK_SHOT + (s.T_FREEZE - T_LOCK_SHOT) * f.t; slow = 10.6 / (s.T_FREEZE - T_LOCK_SHOT); }
    else T = s.T_FREEZE;
    const st = sim.at(T);

    // ---- where the car's front bumper is along the street
    const front = cruise ? -V0 * APPROACH_T - 24 + ((V0 * f.time) % 24) : st.x;
    s.world.position.x = -(front - s.halfLen); // keep the car centre at the origin
    const rot = cruise ? (V0 * f.time) / sim.r : st.rot;
    const wheelAngle = (rot * sim.r) / s.wheelR; // same distance rolled by the model's (bigger) wheels

    // steering: the driver turns right, towards the empty lane, during "it cannot steer" (and keeps it turned)
    const steer = f.step >= 3 ? -THREE.MathUtils.degToRad(24) * (f.step === 3 ? Math.min(f.t * 3, 1) : 1) : 0;
    s.wheels.forEach((w, i) => {
      w.rotation.x = wheelAngle;
      w.rotation.y = i < 2 ? steer : 0;
    });
    // body: dives forward under braking
    const decel = T > 0 && st.v > 0.05 ? 1 : 0;
    s.carTilt.rotation.z = -0.025 * decel * Math.min(T / 0.3, 1);

    // ---- skid marks: revealed up to each wheel's current position (street coordinates)
    for (const m of s.marks) m.strip.userData.reveal.value = cruise || T <= 0 ? -1e9 : front - s.halfLen + m.axle;

    // ---- pedestrian
    const Tw0 = PED_STOP_T - (PED_Z0 - PED_STOP_Z) / WALK;
    let pz = PED_Z0, facing = Math.PI, walking = false;
    if (!cruise && T > Tw0) {
      if (T < PED_STOP_T) {
        pz = PED_Z0 - WALK * (T - Tw0);
        walking = true;
      } else {
        pz = PED_STOP_Z;
        facing = Math.PI + (-Math.PI / 2 - Math.PI) * Math.min((T - PED_STOP_T) / 0.35, 1); // turns towards the car
      }
    }
    s.pedG.position.set(CROSS_X + 0.0, 0.0, pz);
    s.pedG.rotation.y = facing;
    if (walking) s.pedAnim.pose(['Walk_Loop', (T - Tw0) * 1.0]);
    else s.pedAnim.pose(['Idle_Loop', cruise ? f.time : f.step >= 2 ? 0.2 : f.time]); // frozen once the car slides

    // ---- steering overlay (step 3): the green path he aims for, the red arrow of where the car actually goes
    const ov = f.visible([3]);
    s.aimPath.visible = ov > 0.02;
    s.aimPath.material.transparent = true;
    s.aimPath.material.opacity = ov;
    // the aim path starts at the car's front at the moment the driver steers (fixed in the street)
    s.aimPath.position.set(sim.at(T_LOCK_SHOT).x, 0, 0);
    s.goArrow.opacity = ov;
    // labels on the overlays
    s.L.aim.opacity = ov;
    s.L.go.opacity = ov;

    // ---- the ending: where it would have stopped
    const end = f.visible([4]);
    s.ghost.visible = end > 0.02;
    s.ghostMat.opacity = 0.22 * end;
    s.distLine.visible = end > 0.02;
    s.distLine.material.opacity = end;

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
    const speed = cruise ? 50 : st.v * 3.6;
    const wheelSpeed = cruise ? 50 : st.wr * 3.6;
    const locked = !cruise && T > 0 && st.s > 0.6;
    if (f.step === 0) {
      hud.clear();
      hud.value('v', 'Speed', 50, 'km/h', 0);
    } else {
      hud.value('v', tech ? 'Car speed $v$' : 'Speed', speed, 'km/h', 0);
      if (tech) {
        hud.value('w', 'Wheel speed $\\omega r$', wheelSpeed, 'km/h', 0);
        hud.value('s', 'Slip $s = \\frac{v-\\omega r}{v}$', Math.round(st.s * 100), '%', 0);
        hud.value('p', 'Brake pressure', Math.round(st.p * 100), '%', 0);
        hud.value('d', 'Distance since braking', Math.max(0, st.x), 'm', 1);
        hud.remove('wl');
      } else {
        hud.value('wl', 'Wheels', T <= 0 ? 'rolling' : locked ? 'LOCKED' : 'braking');
        ['w', 's', 'p', 'd'].forEach((k) => hud.remove(k));
      }
    }
    if (slow > 1.5 && f.step >= 2 && f.step <= 3) hud.note('slow', `Slow motion ×${Math.round(slow)}`);
    else hud.remove('slow');
    if (f.step === 1 && f.t * 8.4 >= APPROACH_T) hud.note('brake', 'Brake pedal: pressed fully');
    else hud.remove('brake');

    // ---- sound: the locked tyres screech for as long as they slide (lower pitch in slow motion)
    const sliding = !cruise && T > 0 && f.step <= 3 && st.s > 0.5 ? Math.min(st.v / V0 + 0.3, 1) : 0;
    ctx.sound.skid('tyres').set(0.85 * sliding, slow > 1.5 ? 0.62 : 1, 0);
  },
};
