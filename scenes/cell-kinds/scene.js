// The cells of your own body: red blood cells, a white blood cell hunting a bacterium, a real human nerve cell
// (NeuroMorpho.Org, CC BY 4.0: see tools/cellmesh/prepare_neuron.py), a muscle fibre, and all of them together.

const [RED, WHITE, NERVE, MUSCLE, ALL] = [0, 1, 2, 3, 4];
const SARC = 1.5; // length of one muscle unit (sarcomere) at rest

export default {
  title: 'Your cells: one team, many jobs',
  kind: '3d',
  params: {
    pull: { label: 'Muscle: relax ↔ pull', min: 0, max: 100, value: 0, step: 1, unit: '%' },
    tech: { label: 'Show the numbers (senior classes)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Red blood cells: the delivery trucks',
      caption: 'They carry oxygen. They have no nucleus at all, to leave more room, and they are so soft that they fold up to squeeze through the thinnest blood vessels.',
      duration: 15.3,
      camera: { pos: [0.6, 2.2, 8.6], target: [0.5, 0, 0] },
    },
    {
      title: 'White blood cells: the guards',
      caption: 'This one hunts germs. Watch how it moves… It crawls, chases, and swallows, exactly like the amoeba. A little amoeba, living inside you, on your side.',
      duration: 16.0,
      camera: { pos: [1.6, 3.4, 8.2], target: [0.9, 0, 0] },
    },
    {
      title: 'Nerve cells: the wires',
      caption: 'This is a real human nerve cell, traced from a brain. Its branches collect signals, the cell body adds them up, and one long wire sends the answer on.',
      duration: 12.8,
      camera: { pos: [2.6, 1.6, 20.5], target: [2.1, 0.9, 0.8] },
    },
    {
      title: 'Muscle cells: the engines',
      caption: 'A muscle cell is packed with two kinds of thread. The thick threads grab the thin ones, and pull. Millions of tiny tugs together, and your arm lifts.',
      duration: 13.7,
      camera: { pos: [0.5, 2.6, 6.6], target: [0, 0.1, 0] },
    },
    {
      title: 'Alone, or together',
      caption: 'An amoeba does every job by itself. You are a team of about thirty trillion cells, and each one does its own job well. Same instructions, different jobs.',
      duration: 11.2,
      camera: { pos: [0, 0.8, 14.5], target: [0, 0.2, 0] },
    },
  ],

  async setup(ctx) {
    const { THREE, kit } = ctx;
    const C = kit.cell;
    const T = THREE.TSL;
    ctx.look({ background: ['#37222a', '#0a0608'], ground: false, bloom: 0.25, ao: false, light: 0.85 });
    const r = C.rng(17);

    // ------------------------------------------------ red blood cells in a vessel that narrows
    const red = ctx.add(kit.group());
    const rbcGeo = (() => {
      const pts = [];
      const z = (q) => 2 * Math.sqrt(Math.max(1 - q * q, 0)) * (0.0518 + 2.0026 * (q * q) / 4 - 4.491 * (q ** 4) / 16);
      const n = 22;
      for (let i = 0; i <= n; i++) pts.push([Math.sin((i / n) * Math.PI / 2)]);
      const prof = [...pts.map(([x]) => new THREE.Vector2(x, -z(x))), ...pts.slice(0, -1).reverse().map(([x]) => new THREE.Vector2(x, z(x)))];
      const g = new THREE.LatheGeometry(prof.map((p) => p.multiplyScalar(0.72)), 40);
      // folded shape (a parachute): what it becomes inside the narrowest vessels
      const p = g.attributes.position, m = new Float32Array(p.count * 3);
      const g2 = g.clone(), p2 = g2.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), zz = p.getZ(i), q = (x * x + zz * zz) / (0.72 * 0.72);
        p2.setXYZ(i, x * (1 - 0.27 * q ** 0.5), y * 1.5 - 0.24 * q + 0.1, zz * (1 - 0.27 * q ** 0.5));
      }
      g2.computeVertexNormals();
      for (let i = 0; i < p.count; i++) m.set([p2.getX(i), p2.getY(i), p2.getZ(i)], i * 3);
      g.morphAttributes.position = [new THREE.BufferAttribute(m, 3)];
      g.morphAttributes.normal = [g2.attributes.normal];
      return g;
    })();
    const rbcMat = C.flesh(0xa8161c, { rim: 0.35, rimColor: 0xff6a50, roughness: 0.42, bumps: 0.06, scale: 5, speckle: 0.1 });
    const cells = Array.from({ length: 14 }, (_, i) => {
      const m = new THREE.Mesh(rbcGeo, rbcMat);
      m.frustumCulled = false;
      m.userData = { u: i / 14, a: r() * 6.28, d: Math.sqrt(r()), w: [r() * 6, r() * 6, 0.5 + r()] };
      red.add(m);
      return m;
    });
    const radius = (x) => 0.58 + 1.27 * (1 - kit.smooth(-2.4, 1.0, x));
    const prof = [];
    for (let i = 0; i <= 90; i++) {
      const x = -8 + (i / 90) * 17;
      prof.push(new THREE.Vector2(radius(x) + 0.05 + 0.02 * Math.sin(i * 1.3), x));
    }
    const vesselMat = C.flesh(0xb0605c, { side: THREE.DoubleSide, rim: 0.2, bumps: 0.35, scale: 4, roughness: 0.6 });
    // back half of the vessel: solid; front: a faint film
    const vesselBack = new THREE.Mesh(new THREE.LatheGeometry(prof, 60, Math.PI * 0.62, Math.PI * 0.98), vesselMat);
    const vesselFront = new THREE.Mesh(new THREE.LatheGeometry(prof, 60, 0, Math.PI * 2), C.membrane(0xff9a90, { opacity: 0.02, rim: 0.28, power: 2.6, rimColor: 0xffb8a8, side: THREE.FrontSide }));
    for (const v of [vesselBack, vesselFront]) {
      v.rotation.z = -Math.PI / 2;
      v.frustumCulled = false;
      red.add(v);
    }
    const plasma = C.grains(160, { color: 0xffe2b8, alpha: 0.5, relief: 0.4 });
    const plasmaSeeds = Array.from({ length: 160 }, () => [r(), r() * 6.28, Math.sqrt(r())]);
    red.add(plasma);

    // ------------------------------------------------ a white blood cell and a bacterium
    const white = ctx.add(kit.group());
    const wbc = C.blob({ size: [5.6, 2.3, 3.9], center: [0.5, 0, 0], detail: 0.074, material: C.dic(0xc9b7b4, { alpha: 0.24, relief: 1, bumps: 0.4, scale: 4.4, power: 1.9, edge: 1, light: 0xfff6f0, dark: 0x1c0c10 }) });
    wbc.renderOrder = 5;
    // a guard cell's nucleus comes in joined-up lobes
    const lobeMat = C.dic(0xa98fe0, { alpha: 0.5, relief: 0.8, bumps: 0.4, scale: 9, light: 0xf3ecff, dark: 0x241740 });
    const lobes = C.blob({ size: [2.2, 1.2, 1.6], detail: 0.06, material: lobeMat });
    const WG = 1500;
    const wgrain = C.grains(WG, { alpha: 0.95, relief: 0.9, light: 0xffffff, dark: 0x1a0c10 });
    const wseeds = Array.from({ length: WG }, () => [(r() * 2 - 1) * 1.7, (r() * 2 - 1) * 0.8, (r() * 2 - 1) * 1.1, 0.011 + Math.pow(r(), 3) * 0.024, r() * 6.28]);
    for (let i = 0; i < WG; i++) wgrain.tint(i, [0xd8c2bd, 0xc7a6a4, 0xe3d3b8, 0xb59aa8][i % 4]);
    lobes.renderOrder = 2;
    white.add(lobes, wgrain);
    const germ = kit.group();
    const gm = new THREE.Mesh(C.rodGeometry(0.17, 0.82), C.flesh(0x6f9a4a, { bumps: 0.5, scale: 16, rim: 0.5, rimColor: 0xd0ff9a }));
    germ.add(gm);
    const gf = [0, 1, 2].map((i) => {
      const f = C.flagellum({ length: 1.5, radius: 0.014, width: 0.09, turns: 3, color: 0x9ac46a, phase: i * 1.4 });
      f.position.x = -0.36;
      f.position.y = (i - 1) * 0.05;
      germ.add(f);
      return f;
    });
    white.add(wbc, germ);
    const far = Array.from({ length: 12 }, (_, i) => {
      const m = new THREE.Mesh(rbcGeo, rbcMat);
      m.frustumCulled = false;
      m.userData = { x: r(), y: i % 2 ? 1.1 + r() * 1.6 : -2.1 - r() * 0.7, z: i % 2 ? -2.5 - r() * 3.5 : -0.5 - r(), // (never behind the white cell)
        w: [r() * 6, r() * 6, r() * 0.4 + 0.1] };
      white.add(m);
      return m;
    });

    // ------------------------------------------------ the nerve cell (1 unit = 100 µm)
    const nerve = ctx.add(kit.group());
    const branches = await (await fetch('/data/assets/cell/neuron.json')).json();
    const P = [], NN = [], A = [], K = [], I = [];
    const SIDES = 5;
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), D = new THREE.Vector3();
    for (const b of branches) {
      const axon = b[0] === 2;
      const pts = [];
      for (let i = 2; i < b.length; i += 4) pts.push([new THREE.Vector3(b[i], b[i + 1], b[i + 2]).multiplyScalar(0.01), Math.min(Math.max(b[i + 3] * (axon ? 2.2 : 2.6), axon ? 1.35 : 1.5), 6.5) * 0.01]);
      let d = b[1] * 0.01;
      const base = P.length / 3;
      pts.forEach(([p, rad], i) => {
        if (i) d += p.distanceTo(pts[i - 1][0]);
        D.copy(pts[Math.min(i + 1, pts.length - 1)][0]).sub(pts[Math.max(i - 1, 0)][0]).normalize();
        X.set(0.3, 0.9, 0.31).cross(D).normalize();
        Y.copy(D).cross(X);
        for (let j = 0; j < SIDES; j++) {
          const a = (j / SIDES) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          P.push(p.x + (X.x * c + Y.x * s) * rad, p.y + (X.y * c + Y.y * s) * rad, p.z + (X.z * c + Y.z * s) * rad);
          NN.push(X.x * c + Y.x * s, X.y * c + Y.y * s, X.z * c + Y.z * s);
          A.push(axon ? d : -d);
          K.push(axon ? 1 : 0);
        }
      });
      for (let i = 0; i < pts.length - 1; i++)
        for (let j = 0; j < SIDES; j++) {
          const q = base + i * SIDES + j, q2 = base + i * SIDES + ((j + 1) % SIDES);
          I.push(q, q + SIDES, q2, q2, q + SIDES, q2 + SIDES);
        }
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    ng.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3));
    ng.setAttribute('aD', new THREE.Float32BufferAttribute(A, 1));
    ng.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
    ng.setIndex(I);
    const pulse = T.uniform(-99), pulse2 = T.uniform(-99), live = T.uniform(1);
    const nm = new THREE.MeshStandardNodeMaterial({ roughness: 0.5 });
    const aD = T.attribute('aD', 'float'), aK = T.attribute('aK', 'float');
    const cDen = T.color(0x8fb4d8), cAx = T.color(0xd9a36a), cSig = T.color(0xfff2b0);
    const tint = T.mix(cDen, cAx, aK);
    const bump = (c) => T.exp(aD.sub(c).div(0.3).pow(2).negate());
    nm.colorNode = tint.mul(0.85);
    nm.emissiveNode = tint.mul(0.2).add(cSig.mul(bump(pulse).add(bump(pulse2)).mul(1.2).mul(live)));
    const net = new THREE.Mesh(ng, nm);
    net.frustumCulled = false;
    const somaMat = C.flesh(0x8fb4d8, { bumps: 0.4, scale: 14, rim: 0.4 });
    const soma = new THREE.Mesh(new THREE.SphereGeometry(0.155, 40, 28), somaMat);
    soma.scale.set(1, 1.35, 1);
    nerve.add(net, soma);
    nerve.userData.ignoreBounds = true;

    // ------------------------------------------------ muscle: one fibre, its front cut open
    const muscle = ctx.add(kit.group());
    const stripe = T.uniform(SARC);
    const bandPos = T.positionLocal.y.div(T.uniform(SARC)).add(0.5).fract(); // (the fibre's own axis, before it is squeezed)
    const fMat = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.6, clearcoat: 0.15, side: THREE.DoubleSide });
    const thickPart = T.uniform(0.6); // share of each unit covered by thick threads: grows as the unit shortens
    const edge = bandPos.sub(0.5).abs().mul(2);
    const dark = T.smoothstep(thickPart.add(0.05), thickPart.sub(0.05), edge);
    const zline = T.smoothstep(0.955, 0.985, edge);
    const fibreNoise = T.mx_noise_float(T.vec3(T.positionLocal.x.mul(13), T.positionLocal.y.mul(1.2), T.positionLocal.z.mul(13))).mul(0.3);
    fMat.normalNode = T.normalViewGeometry.add(T.mx_noise_vec3(T.vec3(T.positionLocal.x.mul(14), T.positionLocal.y.mul(0.8), T.positionLocal.z.mul(14))).mul(0.35)).normalize(); // fine lengthwise fibrils
    fMat.colorNode = T.mix(T.color(0xd9938a), T.color(0x8e2a2c), dark).mul(T.float(1).sub(zline.mul(0.6))).mul(fibreNoise.add(1));
    const fibre = kit.group();
    muscle.add(fibre);
    const LEN = SARC * 6;
    const addFibre = (x, z, rad, cut) => {
      const g = new THREE.CylinderGeometry(rad, rad, LEN, 48, 60, true, cut ? Math.PI * 0.5 : 0, cut ? Math.PI * 1.36 : Math.PI * 2);
      const m = new THREE.Mesh(g, fMat);
      m.position.set(x, 0, z);
      fibre.add(m);
    };
    addFibre(0, 0, 1, true);
    addFibre(-1.72, -0.95, 0.95, false);
    addFibre(1.72, -0.95, 0.95, false);
    addFibre(0, -1.95, 0.95, false);
    fibre.rotation.z = Math.PI / 2;
    // the threads inside the cut: thick (red) and thin (blue), and the plates between units (gold)
    const threads = kit.group();
    muscle.add(threads);
    const rows = [];
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const y = (i + (j % 2 ? 0.5 : 0)) * 0.26, z = j * 0.225;
      if (Math.hypot(y, z) < 0.78 && z > -0.5) rows.push([y, z]);
    }
    const units = 6;
    const rod = new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2);
    const thick = new THREE.InstancedMesh(rod, C.flesh(0xb5332e, { rim: 0.25, bumps: 0.5, scale: 3 }), rows.length * units);
    const thinPos = [];
    for (const [y, z] of rows) for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      thinPos.push([y + Math.cos(a) * 0.125, z + Math.sin(a) * 0.125]);
    }
    const thin = new THREE.InstancedMesh(rod, C.flesh(0x5f9fd8, { rim: 0.25 }), thinPos.length * units * 2);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), C.flesh(0xff7a5c, { rim: 0.4 }), rows.length * units * 18);
    for (const m of [thick, thin, heads]) m.frustumCulled = false;
    const plates = Array.from({ length: units + 1 }, () => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.05, 40).rotateZ(Math.PI / 2), C.flesh(0xe0bd62, { rim: 0.3, bumps: 0.3, scale: 9 }));
      threads.add(m);
      return m;
    });
    threads.add(thick, thin, heads);

    const pt = (x, y, z, parent) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    ctx.label(cells[5], 'Red blood cell', { steps: [], offset: [0, -120] });
    ctx.label(pt(2.9, 0.75, 0.2, red), 'A capillary: thinner than the cell', { steps: [RED], offset: [60, -120], color: '#ffb8a8' });
    ctx.label(pt(-0.5, 0.55, 0.4, white), 'White blood cell', { steps: [WHITE], offset: [-130, -130], color: '#f0e6d0' });
    ctx.label(germ, 'Bacterium', { steps: [WHITE], offset: [110, -100], color: '#b8e08a' });
    ctx.label(pt(-0.95, 1.9, 0.5, nerve), 'Dendrites: collect signals', { steps: [NERVE], offset: [-150, -40], color: '#a9c8e8' });
    ctx.label(soma, 'Cell body', { steps: [NERVE], offset: [-190, 150], color: '#a9c8e8' });
    ctx.label(pt(5.6, -0.1, 0.9, nerve), 'Axon: the long wire', { steps: [NERVE], offset: [40, 130], color: '#f0c08a' });
    ctx.label(pt(0, 0.55, 0.65, plates[2]), 'One unit, from plate to plate', { steps: [MUSCLE], offset: [-110, -170], color: '#f0d48a' });
    ctx.label(pt(0.72, 0.12, 0.7, threads), 'Thick threads pull', { steps: [MUSCLE], offset: [130, 170], color: '#ff9a86' });
    const lt = pt(-1.35, 0.1, 0.72, threads);
    ctx.label(lt, 'Thin threads slide', { steps: [MUSCLE], offset: [-120, 180], color: '#9cc8f0' });
    const all = [['Red blood cell: carries oxygen', '#ffb8a8', red], ['White blood cell: fights germs', '#f0e6d0', white], ['Nerve cell: carries messages', '#a9c8e8', nerve], ['Muscle cell: pulls', '#ff9a86', muscle]];
    const tags = all.map(() => ctx.add(kit.group()));
    all.forEach(([t, c], i) => ctx.label(tags[i], t, { steps: [ALL], offset: [0, 0], color: c }));

    return { red, cells, radius, plasma, plasmaSeeds, vesselBack, vesselFront, white, wbc, lobes, wgrain, wseeds, germ, gf, far, nerve, pulse, pulse2, live, soma, somaMat, muscle, fibre, fMat, thickPart, threads, rows, thinPos, thick, thin, heads, plates, units, tags, M4: new THREE.Matrix4(), V: new THREE.Vector3(), S: new THREE.Vector3(), Q: new THREE.Quaternion() };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp, clamp } = kit;
    const time = f.time;
    const all = f.visible([ALL]);

    // ---- who is on stage; in the last step everybody shrinks into their own corner
    const corner = [
      [s.red, RED, [-3.5, 2.0, 0], 0.4, [-4.9, 0.6, 0]],
      [s.white, WHITE, [3.2, 2.0, 0], 0.62, [2.2, 0.6, 0]],
      [s.nerve, NERVE, [-4.2, -1.7, 0], 0.22, [-4.9, -3.3, 0]],
      [s.muscle, MUSCLE, [3.6, -1.7, 0], 0.42, [2.4, -3.3, 0]],
    ];
    corner.forEach(([g, step, p, k, tag], i) => {
      g.visible = f.step === step || f.step === ALL;
      const a = f.step === ALL ? 1 : 0;
      g.position.set(p[0] * a, p[1] * a, p[2] * a);
      const pop = f.step === ALL ? smooth(0.02 + i * 0.1, 0.16 + i * 0.1, f.t) : 1;
      g.scale.setScalar(Math.max((a ? k : 1) * pop, 0.001));
      s.tags[i].position.set(...tag);
    });

    // ---- red blood cells
    if (s.red.visible) {
      const X0 = -6.5, X1 = 7.2;
      for (const m of s.cells) {
        const d = m.userData;
        // narrow vessel → faster, single file
        const u = (d.u + time * 0.045) % 1;
        const x = u < 0.45 ? X0 + ((-0.9 - X0) * u) / 0.45 : -0.9 + ((X1 + 0.9) * (u - 0.45)) / 0.55;
        const R = s.radius(x);
        const tight = smooth(-1.6, 1.2, x);
        const off = Math.max(R - 0.72, 0) * d.d * 0.9;
        m.position.set(x, Math.cos(d.a) * off, Math.sin(d.a) * off * 0.9);
        const w = time * 0.5 * d.w[2];
        const ease = smooth(-2.6, 0.4, x);
        // tumbling freely, then lined up with the flow (dish facing forward)
        m.rotation.set(lerp((d.w[0] + w) % 6.283, 0, ease), lerp(d.w[1] + w * 0.4, 0, ease), lerp((d.w[0] * 2 + w * 0.7) % 6.283, -Math.PI / 2, ease), 'ZYX');
        m.morphTargetInfluences[0] = tight;
        const end = Math.min(smooth(0, 0.04, u), 1 - smooth(0.95, 1, u));
        m.scale.setScalar(Math.max(end, 0.001) * lerp(1, 0.94, tight));
      }
      s.plasmaSeeds.forEach(([u0, a, d], i) => {
        const u = (u0 + time * 0.07) % 1;
        const x = X0 + (X1 - X0) * u;
        const R = s.radius(x) * d * 0.92;
        s.plasma.put(i, x, Math.cos(a) * R, Math.sin(a) * R, 0.018 * Math.min(Math.sin(u * Math.PI) * 3, 1));
      });
      s.plasma.done();
    }

    // ---- the white blood cell: chase, catch, swallow (and start again in the line-up)
    if (s.white.visible) {
      const t = f.step === ALL ? (time * 0.09) % 1 : f.t;
      const chase = smooth(0.0, 0.5, t);
      const close = smooth(0.5, 0.74, t);
      const gone = smooth(0.76, 0.95, t);
      const gx = lerp(lerp(3.6, 1.85, chase), 0.45, gone), gz = Math.sin(t * 22) * 0.5 * (1 - chase) + lerp(0, -0.05, gone), gy = Math.sin(t * 17) * 0.25 * (1 - chase);
      s.germ.position.set(gx + Math.sin(time * 14) * 0.03 * (1 - gone), gy, gz);
      s.germ.rotation.set(0, Math.sin(time * 5) * 0.25 * (1 - gone) + gone * 0.6, Math.sin(time * 4.2) * 0.2 * (1 - gone));
      s.germ.visible = gone < 0.98;
      s.gf.forEach((x) => x.spin(time * 2.2 * (1 - gone)));
      const B = s.wbc;
      const wob = (k, a = 0.06) => Math.sin(time * 1.1 + k) * a;
      B.begin(0.36);
      B.ball(0, 0, 0, 1.02, 0.86);
      B.ball(-0.75, wob(1), wob(3), 0.62, 0.86);
      B.ball(0.5, wob(2), wob(4), 0.74, 0.84);
      B.limb([-1, 0, 0], [-1.55 + wob(5, 0.1), -0.1, 0.12], 0.36, 0.14);
      for (let i = 0; i < 7; i++) {
        const P = 6.5, c = time / P + i / 7, n = Math.floor(c), ph = c - n;
        const side = i % 2 ? 1 : -1;
        const a = side * lerp(0.25 + 0.5 * ((n * 7 + i * 3) % 5) / 5, 2.3, ph);
        const len = smooth(0, 0.35, ph) * (1 - smooth(0.6, 1, ph)) * (1 - close * 0.7);
        if (len > 0.04) B.limb([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [Math.cos(a) * (0.85 + len * 0.75), -0.15, Math.sin(a) * (0.85 + len * 0.65)], 0.36, 0.16, 0.85);
      }
      const reach = smooth(0.2, 0.5, t) * (1 - smooth(0.6, 0.74, t));
      if (reach > 0.01) for (const sg of [-1, 1]) B.limb([0.7, 0, sg * 0.3], [lerp(0.9, 2.1, reach), 0, sg * lerp(0.35, 0.62, reach)], 0.36, 0.2, 0.9);
      if (close > 0.001 && gone < 0.999) {
        B.limb([0.5, 0, 0], [lerp(0.8, gx - 0.35, close), 0, gz], 0.66, lerp(0.4, 0.6, close));
        B.cup(gx, 0, gz, 0.74, [1, 0.25, 0.3], close);
        if (close < 1) B.hole(gx, 0, gz, 0.5);
      }
      B.end();
      const N = s.lobes;
      N.begin(0.14);
      const lobe = [[-0.62, 0, 0.1], [-0.3, 0.06, -0.22], [0.06, 0, 0.06], [0.36, 0.05, -0.16]].map(([x, y, z], i) => [x + wob(i * 2, 0.04), y, z + wob(i * 3 + 1, 0.04)]);
      lobe.forEach((p, i) => {
        N.ball(...p, 0.23);
        if (i) N.limb(lobe[i - 1], p, 0.07, 0.07);
      });
      N.end();
      s.wseeds.forEach(([x, y, z, sz, q], i) => {
        const X = x + Math.sin(time * 0.6 + q) * 0.15, Y = y + Math.sin(time * 0.5 + q * 2) * 0.05, Z = z + Math.cos(time * 0.55 + q) * 0.12;
        s.wgrain.put(i, X, Y, Z, sz * smooth(0.04, 0.1, -B.distance(X, Y, Z)));
      });
      s.wgrain.done();
      for (const m of s.far) {
        const d = m.userData;
        m.position.set(((((d.x - time * 0.02) % 1) + 1) % 1 - 0.5) * 17, d.y, d.z);
        m.rotation.set(d.w[0] + time * d.w[2], d.w[1], time * d.w[2] * 0.6);
        m.visible = f.step === WHITE;
      }
    }

    // ---- nerve signals: in along the branches, then out along the wire
    if (s.nerve.visible) {
      const wave = (t0) => {
        const c = ((time + t0) % 5.2) / 5.2;
        return c < 0.3 ? lerp(-5.5, 0, c / 0.3) : lerp(0, 21, (c - 0.3) / 0.7);
      };
      s.pulse.value = wave(0);
      s.pulse2.value = wave(2.6);
      const near = Math.max(Math.exp(-(s.pulse.value ** 2) * 6), Math.exp(-(s.pulse2.value ** 2) * 6));
      s.somaMat.glow.value = near * 1.6;
      s.soma.scale.set(1 + near * 0.12, 1.35 + near * 0.14, 1 + near * 0.12);
      s.nerve.rotation.y = f.step === NERVE ? Math.sin(time * 0.25) * 0.22 : 0;
    }

    // ---- muscle: the plates are pulled together while the threads keep their own length
    if (s.muscle.visible) {
      let k = f.params.pull / 100;
      if (f.step === MUSCLE && f.t < 1) k = smooth(0.4, 0.56, f.t) - smooth(0.66, 0.74, f.t) + smooth(0.8, 0.92, f.t) - smooth(0.95, 1, f.t);
      else if (f.step === ALL) k = 0.5 + 0.5 * Math.sin(time * 2);
      k = clamp(k);
      const L = lerp(SARC, SARC * 0.72, k);
      const q = L / SARC;
      const fat = 1 / Math.sqrt(q);
      s.fibre.scale.set(fat, q, fat);
      s.thickPart.value = Math.min(0.6 / q, 0.93);
      const THICK = 0.9, THIN = 0.6;
      const N = s.units;
      let a = 0, b = 0, h = 0;
      for (let u = 0; u < N; u++) {
        const mid = (u - (N - 1) / 2) * L;
        for (const [y, z] of s.rows) {
          s.M4.makeScale(THICK, 0.05, 0.05).setPosition(mid, y * fat, z * fat);
          s.thick.setMatrixAt(a++, s.M4);
          for (let j = 0; j < 18; j++) {
            const sd = j < 9 ? -1 : 1;
            const along = 0.1 + (j % 9) * 0.04;
            const ang = j * 2.1 + y * 9;
            const stroke = Math.sin(time * 9 + j * 1.3 + y * 5) * 0.012 * (k > 0.02 && k < 0.98 ? 1 : 0);
            s.M4.makeScale(0.03, 0.022, 0.022).setPosition(mid + sd * (along + stroke), y * fat + Math.cos(ang) * 0.07, z * fat + Math.sin(ang) * 0.07);
            s.heads.setMatrixAt(h++, s.M4);
          }
        }
        for (const [y, z] of s.thinPos) for (const sd of [-1, 1]) {
          s.M4.makeScale(THIN, 0.02, 0.02).setPosition(mid + sd * (L / 2 - THIN / 2), y * fat, z * fat);
          s.thin.setMatrixAt(b++, s.M4);
        }
      }
      for (const m of [s.thick, s.thin, s.heads]) m.instanceMatrix.needsUpdate = true;
      s.plates.forEach((p, i) => {
        p.position.x = (i - N / 2) * L;
        p.scale.set(1, fat * 0.95, fat * 0.95);
      });
    }

    const h = ctx.hud;
    h.clear();
    if (f.params.tech) {
      if (f.step === RED) {
        h.value('a', 'Width', '8', 'µm');
        h.value('b', 'In your body', '≈ 25 trillion', '');
        h.value('c', 'Haemoglobin in each', '≈ 270 million', 'molecules');
      } else if (f.step === WHITE) h.note('a', 'A neutrophil swallowing a bacterium: phagocytosis');
      else if (f.step === NERVE) {
        h.value('a', 'Longest branch here', '2', 'mm');
        h.value('b', 'Fastest signals', '≈ 120', 'm/s');
        h.note('c', 'Pyramidal neuron, human cortex. Branches drawn thicker than real');
      } else if (f.step === MUSCLE) h.note('a', 'Sliding filaments: myosin (thick) pulls actin (thin). The unit is called a sarcomere, about 2.2 µm');
      else h.value('a', 'Cells in your body', '≈ 30–37 trillion', '');
    }
  },
};
