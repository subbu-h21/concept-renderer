// A bacterium (E. coli): what it is made of, the rotary motor that drives it, and how fast it multiplies.
// Body: 1 unit ≈ 0.6 µm. The motor is shown separately, about 40 times larger, and is built from real protein
// structures (Protein Data Bank 7CGO, 8UMD, 6YKM): see tools/cellmesh/prepare_motor.py. 1 motor unit = 15 nm.

const [SWIM, INSIDE, MOTOR, DOUBLE] = [0, 1, 2, 3];
const R = 0.78, LEN = 3.7;

export default {
  title: 'Bacteria: the simplest cells',
  kind: '3d',
  params: {
    tech: { label: 'Show the numbers (senior classes)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Small, simple, everywhere',
      caption: 'This is a bacterium. It is tiny, even for a cell: five hundred of them, end to end, would fit inside one millimetre. There are trillions of them living inside you.',
      duration: 13.1,
      camera: { pos: [-2.6, 2.6, 9.2], target: [-1.2, 0, 0] },
    },
    {
      title: 'No nucleus',
      caption: 'Open it up. A tough wall, a thin membrane, and thousands of ribosomes making protein. But there is no nucleus: the DNA is one loop, floating free.',
      duration: 14.2,
      camera: { pos: [0.5, 4.6, 5.0], target: [0, -0.1, 0] },
    },
    {
      title: 'A real electric motor',
      caption: 'How does it swim? With an actual spinning motor: a rotor, a ring of stators, a drive shaft, bearings, and a propeller. It turns more than a hundred times a second.',
      duration: 20.8,
      camera: { pos: [2.8, 4.0, 12.6], target: [0.5, 1.75, 0] },
    },
    {
      title: 'One becomes millions',
      caption: 'When there is enough food, a bacterium splits in two every twenty minutes. One, two, four, eight… in seven hours, one bacterium can become two million.',
      duration: 13.8,
      camera: { pos: [0, 10.5, 9.5], target: [0, 0, 0.3] },
    },
  ],

  async setup(ctx) {
    const { THREE, kit } = ctx;
    const C = kit.cell;
    ctx.look({ background: ['#2b2f3d', '#07080c'], ground: false, bloom: 0.18, ao: false, light: 0.9 });
    const r = C.rng(12);

    // ------------------------------------------------ the bacterium
    const bug = ctx.add(kit.group());
    const shells = [
      [R, LEN, C.scan(0x7d7a86, { cut: true, bumps: 0.65, scale: 11, rim: 0.5, rimColor: 0xd9d6e6, face: 0x9a94a8, roughness: 0.6 })], // outer membrane
      [R - 0.07, LEN - 0.14, C.scan(0x6b5f9a, { cut: true, rim: 0.1, face: 0xe8c48a })], // wall
      [R - 0.13, LEN - 0.26, C.scan(0x4a4176, { cut: true, rim: 0.1, face: 0x3a3354 })], // inner membrane
    ].map(([rad, len, mat]) => {
      const m = new THREE.Mesh(C.paint(C.rodGeometry(rad, len)), mat);
      bug.add(m);
      return m;
    });

    // pili: short fine hairs all over
    const roots = [], dirs = [], sweeps = [];
    const onRod = (rad, len) => {
      const hl = len / 2 - rad;
      const a = r() * 6.28;
      const x = (r() * 2 - 1) * (hl + rad * 0.9);
      const over = Math.max(Math.abs(x) - hl, 0);
      const q = Math.sqrt(Math.max(rad * rad - over * over, 0));
      const p = new THREE.Vector3(x, Math.cos(a) * q, Math.sin(a) * q);
      const n = new THREE.Vector3(Math.sign(x) * over, p.y, p.z).normalize();
      return [p, n];
    };
    for (let i = 0; i < 240; i++) {
      const [p, n] = onRod(R, LEN);
      roots.push(p);
      dirs.push(n.add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5)).normalize());
      sweeps.push(new THREE.Vector3(-0.6, r() - 0.5, r() - 0.5));
    }
    const pili = C.cilia(roots, dirs, sweeps, { length: 0.42, radius: 0.011, color: 0xb5b2c0, phase: (i) => i * 1.7, opacity: 0.8 });
    bug.add(pili);

    // flagella: propellers that bundle together behind
    const flag = [];
    [[-1.82, 0, 0], [-1.45, 0.45, 0.42], [-1.4, -0.5, 0.35], [-1.35, 0.1, -0.68], [-1.5, 0.3, -0.5]].forEach(([x, y, z], i) => {
      const g = kit.group();
      g.position.set(x, y, z);
      g.rotation.set(0, 0, 0);
      g.rotation.z = -y * 0.13;
      g.rotation.y = -z * -0.13;
      const f = C.flagellum({ length: 6.2, radius: 0.026, width: 0.27, turns: 3.2, color: 0x8f8ba0, phase: i * 0.35 });
      g.add(f);
      bug.add(g);
      flag.push(f);
    });

    // inside: one tangled loop of DNA, two small rings, ribosomes
    const inner = kit.group();
    const dna = C.tangle({ size: [1.15, 0.3, 0.4], knots: 420, radius: 0.0075, seed: 5, closed: true, material: C.flesh(0xd9a648, { rim: 0.25 }) });
    dna.position.y = -0.1;
    inner.add(dna);
    const plasMat = C.flesh(0x5ee39b, { rim: 0.4 });
    const plasmids = [[-1.25, -0.02, 0.2], [1.2, -0.05, -0.22]].map(([x, y, z], i) => {
      const t = new THREE.Mesh(new THREE.TorusKnotGeometry(0.11, 0.008, 140, 8, 1, 5 + i), plasMat);
      t.position.set(x, y, z);
      inner.add(t);
      return t;
    });
    const ribo = C.grains(1500, { alpha: 1, relief: 0.75, color: 0xb0546c, light: 0xf2c4cf, dark: 0x36101c });
    let n = 0;
    while (n < 1500) {
      const x = (r() * 2 - 1) * (LEN / 2 - 0.2), y = -r() * 0.62 + 0.02, z = (r() * 2 - 1) * 0.6;
      const hl = LEN / 2 - R;
      const over = Math.max(Math.abs(x) - hl, 0);
      if (Math.hypot(over, y, z) > R - 0.19) continue;
      if (Math.hypot(x / 1.2, (y + 0.1) / 0.28, z / 0.42) < 0.85 && r() < 0.85) continue; // the DNA keeps its own space
      ribo.put(n, x, y, z, 0.02 + r() * 0.014);
      ribo.tint(n++, [0xb0546c, 0x97465c, 0xbd6f82][Math.floor(r() * 3)]);
    }
    ribo.done();
    inner.add(ribo);
    bug.add(inner);

    const specks = ctx.add(C.specks({ count: 130, size: [16, 8, 10], radius: 0.025, color: 0xaab4d8, opacity: 0.12 }));

    // ------------------------------------------------ the motor (axis Y, outside is up)
    const motor = ctx.add(kit.group());
    const { root: parts } = await kit.loadModel('cell/motor.glb');
    const P = {};
    parts.traverse((o) => {
      if (o.isMesh) P[o.name] = o;
    });
    const protein = (c) => C.scan(c, { bumps: 0.5, scale: 13, rim: 0.28, roughness: 0.55 });
    const COL = { hook: 0x6f9e80, rod: 0x8e9bb5, bearing: 0xc4aa6a, msring: 0xc08a58, cring_top: 0xb65a48, cring_low: 0x8e3d47, mota: 0x4f7fb5, motb: 0x86acd6 };
    for (const k of Object.keys(P)) {
      P[k].material = protein(COL[k]);
      P[k].castShadow = P[k].receiveShadow = false;
    }
    const rotor = kit.group(P.hook, P.rod, P.msring, P.cring_top, P.cring_low);
    motor.add(rotor, P.bearing);

    // eleven stators in a ring, standing in the inner membrane
    const stators = kit.group();
    const statorAt = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.28;
      const g = kit.group(new THREE.Mesh(P.mota.geometry, P.mota.material), new THREE.Mesh(P.motb.geometry, P.motb.material));
      g.position.set(Math.sin(a) * 1.64, 0.12, Math.cos(a) * 1.64);
      g.rotation.y = a;
      stators.add(g);
      statorAt.push(g.position.clone());
    }
    motor.add(stators);

    // the three walls it passes through, cut open towards us; fat-molecule heads on every face
    const CUT = 165;
    const half = kit.deg(CUT / 2);
    const OUT = 4.2;
    const slab = (y0, y1, hole, colr, face) => {
      const m = kit.revolve([[hole, y0], [OUT, y0], [OUT, y1], [hole, y1]], { cut: CUT, material: C.flesh(colr, { bumps: 0.3, scale: 5, rim: 0.08, roughness: 0.7 }), capMaterial: C.flesh(face, { rim: 0, speckle: 0.5, scale: 16, side: THREE.DoubleSide, roughness: 0.8 }) });
      motor.add(m);
    };
    const heads = (y0, y1, hole, colr) => {
      const list = [];
      const add = (x, y, z) => list.push([x, y, z]);
      for (const y of [y0 + 0.03, y1 - 0.03]) for (const sg of [-1, 1]) for (let d = hole; d < OUT; d += 0.066) add(Math.sin(sg * half) * d, y, Math.cos(sg * half) * d);
      for (let i = 0; i < 2600; i++) {
        const d = Math.sqrt(hole * hole + ((i + 0.5) / 2600) * (OUT * OUT - hole * hole));
        const a = i * 2.399963;
        let k = Math.atan2(Math.sin(a), Math.cos(a));
        if (Math.abs(k) < half) continue;
        add(Math.sin(a) * d, y1 + 0.005, Math.cos(a) * d);
      }
      const g = C.grains(list.length, { color: colr, alpha: 1, relief: 0.7, light: 0xffffff, dark: 0x1c1c26 });
      list.forEach((p, i) => g.put(i, ...p, 0.041));
      g.done();
      motor.add(g);
    };
    slab(1.45, 1.72, 0.84, 0x5d5a6e, 0xb5a878);
    heads(1.45, 1.72, 0.84, 0x8783a0);
    slab(0.95, 1.06, 0.9, 0x6e5a3c, 0xb89560);
    slab(0.04, 0.32, 1.0, 0x3f5f5e, 0xb5a878);
    heads(0.04, 0.32, 1.0, 0x5f9490);

    // the hook carries on as a bent, flexible joint, then the long propeller
    const bend = new THREE.CatmullRomCurve3([[0, 2.75, 0], [0, 3.2, 0], [0.25, 3.75, 0], [0.9, 4.25, 0], [1.75, 4.4, 0]].map((p) => new THREE.Vector3(...p)));
    const hookSpin = kit.group();
    hookSpin.add(new THREE.Mesh(new THREE.TubeGeometry(bend, 80, 0.56, 28), C.flesh(COL.hook, { rim: 0.3, bumps: 0.9, scale: 8, roughness: 0.6 })));
    const propG = kit.group();
    motor.add(hookSpin, propG);
    const prop = C.flagellum({ length: 16, radius: 0.5, width: 0.95, turns: 2.4, color: 0x7f7b90, bumps: 0.8 });
    prop.rotation.y = Math.PI; // points to +X
    propG.position.set(1.7, 4.4, 0);
    propG.add(prop);
    motor.userData.ignoreBounds = true;

    const ions = C.grains(190, { color: 0xffdf80, alpha: 1, relief: 0.35, light: 0xffffff, dark: 0xb07a10 });
    const ionSeeds = Array.from({ length: 190 }, (_, i) => [i % 11, r(), r(), r()]);
    motor.add(ions);

    // ------------------------------------------------ the colony
    const colony = ctx.add(kit.group());
    const N = 512;
    const small = new THREE.InstancedMesh(C.rodGeometry(0.17, 0.78), C.flesh(0x86839a, { rim: 0.45, rimColor: 0xd9d6e6, bumps: 0.6, scale: 22 }), N);
    small.frustumCulled = false;
    colony.add(small);
    const spot = Array.from({ length: N }, (_, i) => {
      const a = i * 2.399963 + (r() - 0.5) * 0.3;
      const d = 0.46 * Math.sqrt(i) * (1 + (r() - 0.5) * 0.06);
      return { x: Math.cos(a) * d, z: Math.sin(a) * d * 0.9, a: r() * 3.14 };
    });

    const L = (t, text, o) => ctx.label(t, text, o);
    const pt = (x, y, z, parent = bug) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    L(pt(-3.6, 0.2, 0), 'Flagella: spinning tails', { steps: [SWIM], offset: [-60, 120], color: '#c9bdf2' });
    L(pt(0.6, R, 0.4), 'Pili: hairs for gripping', { steps: [SWIM], offset: [90, -90] });
    L(pt(-0.35, -0.05, 0.1, inner), 'DNA: a single loop', { steps: [INSIDE], offset: [-60, -170], color: '#ffc35a' });
    L(pt(1.25, -0.1, 0.35, inner), 'Ribosomes: make proteins', { steps: [INSIDE], offset: [110, 120], color: '#ff9dbb' });
    L(pt(0.9, 0.0, -0.72), 'Cell wall and membranes', { steps: [INSIDE], offset: [140, -90], color: '#e8c48a' });
    L(plasmids[0], 'Plasmid: a spare ring of DNA', { steps: [INSIDE], offset: [-140, 60], color: '#5ee39b' });
    L(pt(0.9, -0.75, 1.2, motor), 'Rotor: the part that turns', { steps: [MOTOR], offset: [150, 70], color: '#f0927f' });
    L(stators.children[1], 'Stator: pushes the rotor round', { steps: [MOTOR], at: [0, 0.1, 0.1], offset: [150, -20], color: '#8fb8ea' });
    L(pt(-0.2, 0.75, 0.75, motor), 'Drive shaft', { steps: [MOTOR], offset: [-200, 30], color: '#c4d2ea' });
    L(pt(-0.55, 1.35, 0.62, motor), 'Bearing', { steps: [MOTOR], offset: [-200, -30], color: '#eadca8' });
    L(pt(0.15, 3.7, 0.4, motor), 'Flexible joint', { steps: [MOTOR], offset: [-170, -30], color: '#9fd6b4' });
    L(pt(3.4, 4.6, 0.4, motor), 'Propeller', { steps: [MOTOR], offset: [60, 120], color: '#c9c5da' });

    return { bug, shells, pili, flag, inner, dna, specks, motor, rotor, hookSpin, prop, propG, ions, ionSeeds, statorAt, colony, small, spot, N, spin: 0, M4: new THREE.Matrix4(), Q: new THREE.Quaternion(), E: new THREE.Euler(), V: new THREE.Vector3(), S: new THREE.Vector3() };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp } = kit;
    const time = f.time;
    const onBug = f.step <= INSIDE || (f.step === MOTOR && f.t < 0.16);
    const zoom = f.step === MOTOR ? smooth(0, 0.16, f.t) : 0;
    const onMotor = (f.step === MOTOR && f.t >= 0.1);
    const onCol = f.step === DOUBLE;

    // ---- the bacterium (it dives into its own tail to reach the motor)
    s.bug.visible = onBug;
    s.bug.scale.setScalar(1 + zoom * 9);
    s.bug.position.set(zoom * 18 + Math.sin(time * 1.3) * 0.05 * (1 - zoom), Math.sin(time * 2.1) * 0.06 * (1 - zoom), zoom * -4);
    s.bug.rotation.set(f.step === INSIDE ? 0 : Math.sin(time * 0.9) * 0.05, Math.sin(time * 0.7) * 0.06, Math.sin(time * 0.8) * 0.03);
    const open = f.track([1.2, 0.02, 1.2, 1.2], (t) => smooth(0.05, 0.4, t));
    for (const m of s.shells) m.material.cutY.value = f.step === MOTOR ? 99 : s.bug.position.y + open;
    s.inner.visible = open < 1.1;
    const cutting = f.step === INSIDE ? smooth(0.0, 0.2, f.t) : 0;
    s.pili.visible = cutting < 0.5 && f.step === SWIM;
    s.pili.beat(time, 0.5);
    s.flag.forEach((x) => x.spin(time * 1.6));
    s.dna.rotation.x = Math.sin(time * 0.4) * 0.08;
    s.specks.drift(time, [f.step === SWIM ? -2.2 : -0.1, 0, 0]);
    s.specks.visible = f.step === SWIM;

    // ---- the motor
    s.motor.visible = onMotor;
    const grow = f.step === MOTOR ? smooth(0.1, 0.22, f.t) : 1;
    s.motor.scale.setScalar(lerp(0.15, 1, grow));
    s.motor.position.y = 0;
    const go = f.step === MOTOR ? smooth(0.34, 0.5, f.t) : 1;
    s.spin += f.dt * 2.4 * go;
    s.rotor.rotation.y = -s.spin;
    s.hookSpin.rotation.y = 0;
    s.prop.spin(s.spin / (2 * Math.PI) * 1.0);
    s.ionSeeds.forEach(([st, u0, a, b], i) => {
      const u = (u0 + time * 0.28) % 1;
      const p = s.statorAt[st];
      const k = 1 + (a - 0.5) * 0.22 * (1 - smooth(0.2, 0.45, u)) * 3;
      const y = lerp(0.93, -1.0, u);
      s.ions.put(i, p.x * k + (b - 0.5) * 0.12, y, p.z * k + (a - 0.5) * 0.12, go * 0.045 * Math.min(Math.sin(u * Math.PI) * 3, 1));
    });
    s.ions.done();

    // ---- doubling
    s.colony.visible = onCol;
    let count = 1;
    if (onCol) {
      const gen = Math.min(smooth(0, 1, f.t * 1.06) * 0 + f.t * 1.08, 1) * 9;
      const g = Math.min(Math.floor(gen), 9);
      const k = g >= 9 ? 1 : smooth(0.35, 0.95, gen - g);
      const now = Math.min(2 ** g, s.N);
      count = now;
      for (let i = 0; i < s.N; i++) {
        let sc = 0;
        const p = s.spot[i];
        let ang = p.a;
        if (i < now) {
          s.V.set(p.x, 0, p.z);
          sc = 1;
        } else if (i < now * 2 && k > 0) {
          const q = s.spot[i - now];
          // a newborn starts in line with its parent, slides out along it, then finds its own place
          const out = Math.sin(Math.min(k * 1.6, 1) * Math.PI) * 0.3;
          s.V.set(lerp(q.x, p.x, k) + Math.cos(q.a) * out, 0, lerp(q.z, p.z, k) - Math.sin(q.a) * out);
          ang = lerp(q.a, p.a, smooth(0.3, 1, k));
          sc = lerp(0.8, 1, k);
        }
        const wig = Math.sin(time * 1.4 + i) * 0.06;
        s.M4.compose(s.V, s.Q.setFromEuler(s.E.set(0, ang + wig, 0)), s.S.setScalar(sc));
        s.small.setMatrixAt(i, s.M4);
      }
      s.small.instanceMatrix.needsUpdate = true;
      // start close on the first one, and pull back as they multiply
      const size = lerp(5.2, 1, smooth(0, 0.8, f.t));
      s.colony.scale.setScalar(size * 0.62);
      ctx.hud.clear();
      ctx.hud.value('time', 'Time passed', `${Math.floor((g * 20) / 60)} h ${String((g * 20) % 60).padStart(2, '0')} min`);
      ctx.hud.value('n', 'Bacteria', String(g >= 9 ? 512 : now));
      if (f.params.tech) ctx.hud.math('f', 'N = N_0 \\cdot 2^{\\,t/T}, \\quad T = 20\\ \\text{min}');
    } else {
      ctx.hud.clear();
      if (f.params.tech) {
        if (f.step === SWIM) {
          ctx.hud.value('a', 'E. coli length', '2', 'µm');
          ctx.hud.value('b', 'Swimming speed', '≈ 25', 'µm/s');
          ctx.hud.note('c', 'That is more than 10 body lengths every second');
        } else if (f.step === INSIDE) {
          ctx.hud.note('a', 'Prokaryote: no nucleus, no mitochondria');
          ctx.hud.value('b', 'DNA', '4.6 million', 'base pairs');
          ctx.hud.value('c', 'Ribosomes', '≈ 20 000', '');
        } else if (f.step === MOTOR) {
          ctx.hud.value('a', 'Speed', '≈ 100–300', 'rev/s');
          ctx.hud.value('b', 'Diameter', '45', 'nm');
          ctx.hud.note('c', 'Driven by protons flowing in through the stators (slowed down here)');
        }
      }
    }
  },
};
