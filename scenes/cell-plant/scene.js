// A plant cell: leaf tissue with its green bodies streaming round, one cell opened, a chloroplast at work,
// and water pressure (turgor). 1 unit = 20 µm.

const [LEAF, OPEN, SUN, WATER] = [0, 1, 2, 3];
const W = 3.9, H = 1.7, D = 2.1, T = 0.13; // one cell: outer width, height, depth, wall thickness
const GAP = 0.02;

export default {
  title: 'The plant cell: a box that eats sunlight',
  kind: '3d',
  params: {
    water: { label: 'Water in the soil', min: 0, max: 100, value: 100, step: 1, unit: '%' },
    tech: { label: 'Show the numbers (senior classes)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'A leaf, up close',
      caption: 'Look at a leaf through a microscope, and you see a wall of tiny boxes. Every box is a living cell, and the green dots inside it keep circling, all day long.',
      duration: 12.0,
      camera: { pos: [0.6, 8.6, 5.6], target: [0, 0, 0] },
    },
    {
      title: 'Open one box',
      caption: 'A plant cell has everything an animal cell has, plus three extras: a stiff wall, green chloroplasts, and one huge tank of water.',
      duration: 14.9,
      camera: { pos: [0.9, 4.0, 5.2], target: [0, 0, 0] },
    },
    {
      title: 'Chloroplasts: solar panels',
      caption: 'Inside each chloroplast are stacks of green discs that catch sunlight. With that energy, the plant turns water and air into sugar, and gives out the oxygen you breathe.',
      duration: 17.7,
      camera: { pos: [0.6, 2.6, 4.4], target: [0, 0.15, 0] },
    },
    {
      title: 'Why plants wilt',
      caption: 'Full of water, the tank presses hard against the wall, and the plant stands up straight. When it dries out, the tank shrinks away from the wall, and the plant goes limp.',
      duration: 14.9,
      camera: { pos: [0.9, 4.2, 5.4], target: [0, 0, 0] },
    },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const C = kit.cell;
    ctx.look({ background: ['#9fae93', '#3c4b3d'], ground: false, ao: false, light: 0.9 });
    const wallLook = () => C.dic(0xb4c293, { alpha: 0.1, relief: 0.26, bumps: 0.3, scale: 5, power: 2.6, edge: 1, light: 0xfafff0, dark: 0x1c2a14 });
    const r = C.rng(31);

    // ---- wall shapes
    const roundRect = (w, d, rad, path = new THREE.Shape()) => {
      const x = w / 2, y = d / 2;
      path.moveTo(-x + rad, -y);
      path.lineTo(x - rad, -y);
      path.quadraticCurveTo(x, -y, x, -y + rad);
      path.lineTo(x, y - rad);
      path.quadraticCurveTo(x, y, x - rad, y);
      path.lineTo(-x + rad, y);
      path.quadraticCurveTo(-x, y, -x, y - rad);
      path.lineTo(-x, -y + rad);
      path.quadraticCurveTo(-x, -y, -x + rad, -y);
      return path;
    };
    const trayGeo = (() => {
      const s = roundRect(W - GAP, D - GAP, 0.42);
      s.holes.push(roundRect(W - 2 * T, D - 2 * T, 0.34, new THREE.Path()));
      const g = new THREE.ExtrudeGeometry(s, { depth: H - 2 * T, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10 });
      g.rotateX(-Math.PI / 2);
      g.translate(0, -H / 2 + T, 0);
      return g;
    })();
    const plateGeo = (() => {
      const g = new THREE.ExtrudeGeometry(roundRect(W - GAP, D - GAP, 0.42), { depth: T, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10 });
      g.rotateX(-Math.PI / 2);
      return g;
    })();
    const wallMat = wallLook();
    const farWall = wallLook();

    // ---- the tissue: bricks of cells around the middle one
    const tissue = ctx.add(kit.group());
    const spots = [];
    for (let row = -2; row <= 2; row++)
      for (let c = -2; c <= 2; c++) {
        const x = (c + (row % 2 ? 0.5 : 0)) * W, z = row * D;
        if (row === 0 && c === 0) continue;
        spots.push([x, z]);
        const t = new THREE.Mesh(trayGeo, farWall);
        t.position.set(x, 0, z);
        const top = new THREE.Mesh(plateGeo, farWall);
        top.position.set(x, H / 2 - T, z);
        tissue.add(t, top);
      }
    tissue.userData.ignoreBounds = true;

    // ---- green bodies: lens shapes that circle inside every cell
    const lens = new THREE.SphereGeometry(1, 24, 16);
    const green = () => C.flesh(0x2f6a16, { rim: 0.22, rimColor: 0x9ad75a, bumps: 0.35, scale: 3.2, speckle: 0.7, roughness: 0.5 });
    const PER = 62;
    const many = new THREE.InstancedMesh(lens, green(), spots.length * PER);
    many.frustumCulled = false;
    tissue.add(many);
    const mk = () => ({ u: r(), y: (r() * 2 - 1) * 0.42, d: 0.8 + r() * 0.2, s: 0.85 + r() * 0.3, t: r() * 6.28, v: 0.75 + r() * 0.5 });
    const seeds = Array.from({ length: spots.length * PER }, mk);
    // path: round the inside of the wall (a rounded rectangle), by arc length
    const loop = new THREE.CatmullRomCurve3(roundRect(W - 2 * T - 0.34, D - 2 * T - 0.34, 0.4).getSpacedPoints(64).map((p) => new THREE.Vector3(p.x, 0, p.y)), true);
    const table = loop.getSpacedPoints(400);

    // ---- the cell in the middle
    const one = ctx.add(kit.group());
    const tray = new THREE.Mesh(trayGeo, wallMat);
    const base = new THREE.Mesh(plateGeo, wallMat);
    base.position.y = -H / 2;
    const lid = new THREE.Mesh(plateGeo, wallLook());
    one.add(tray, base, lid);
    const soft = (w, h, d, rad, mat) => {
      const m = kit.box([w, h, d], { radius: rad, material: mat });
      m.castShadow = m.receiveShadow = false;
      return m;
    };
    const proto = soft(W - 2 * T, H - 2 * T, D - 2 * T, 0.36, C.dic(0xc6d4a6, { alpha: 0.06, relief: 0.55, bumps: 0.18, scale: 4, power: 2, edge: 0.9, light: 0xfbfff0, dark: 0x22311a }));
    const tank = soft(W - 1.1, H - 0.56, D - 0.76, 0.36, C.dic(0x86b9d2, { alpha: 0.2, relief: 0.6, bumps: 0.12, scale: 3, power: 1.8, edge: 0.9, light: 0xf2fbff, dark: 0x12303f }));
    proto.renderOrder = 3;
    tank.renderOrder = 2;
    lid.renderOrder = 5;
    const nuc = C.nucleus({ radius: 0.33, pores: 60, color: 0x8a78b8 });
    nuc.position.set(1.28, -0.12, -0.35);
    const NC = 84;
    const chloro = new THREE.InstancedMesh(lens, green(), NC);
    chloro.frustumCulled = false;
    const mitoMat = C.flesh(0xd8733f, { rim: 0.3, bumps: 0.2 });
    const mitos = Array.from({ length: 9 }, (_, i) => {
      const m = new THREE.Mesh(C.rodGeometry(0.045, 0.2, 0.5), mitoMat);
      m.rotation.set(r() * 3, r() * 3, r() * 3);
      m.userData.u = (i + 0.35) / 9;
      one.add(m);
      return m;
    });
    const golgi = C.golgi({ radius: 0.22 });
    golgi.position.set(-1.35, -0.2, 0.5);
    one.add(proto, tank, nuc, chloro, golgi);
    const dust = C.grains(420, { color: 0xd6e6a8, alpha: 0.7, relief: 0.6, light: 0xfbffe8, dark: 0x3f5a20 });
    one.add(dust);
    const dustSeeds = Array.from({ length: 420 }, mk);
    const wet = C.grains(180, { color: 0x9fdcff, alpha: 0.95, relief: 0.6, light: 0xffffff, dark: 0x1d6f9f });
    one.add(wet);
    const wetSeeds = Array.from({ length: 180 }, () => [r(), r(), r(), r()]);

    // ---- one chloroplast, big, cut open
    const big = ctx.add(kit.group());
    const L = 3.2;
    const cutMat = C.scan(0x2c6418, { cut: true, bumps: 0.35, scale: 6, rim: 0.35, rimColor: 0xc8f58a, face: 0x9bd36a });
    const inMat = C.scan(0x3a7d24, { cut: true, rim: 0.1, face: 0x7fa653 });
    const hull = [
      [1, cutMat],
      [0.955, inMat],
    ].map(([k, m]) => {
      const x = new THREE.Mesh(C.paint(new THREE.SphereGeometry(L / 2, 72, 48)), m);
      x.scale.set(k, 0.42 * k, 0.6 * k);
      big.add(x);
      return x;
    });
    const discGeo = new THREE.CylinderGeometry(1, 1, 1, 28);
    const stacks = [];
    for (let i = 0; i < 400 && stacks.length < 17; i++) {
      const x = (r() * 2 - 1) * 1.3, z = (r() * 2 - 1) * 0.72;
      const rad = 0.13 + r() * 0.05;
      if (Math.hypot(x / 1.38, z / 0.78) > 0.92) continue;
      if (stacks.some((s) => Math.hypot(s.x - x, s.z - z) < s.rad + rad + 0.035)) continue;
      stacks.push({ x, z, rad, n: 6 + Math.floor(r() * 5) });
    }
    const nd = stacks.reduce((a, s) => a + s.n, 0);
    const discs = new THREE.InstancedMesh(discGeo, C.flesh(0x1c5a1c, { rim: 0.25, rimColor: 0x7fd05a, roughness: 0.5, bumps: 0.12, scale: 5 }), nd);
    const M = new THREE.Matrix4();
    let q = 0;
    for (const s of stacks) {
      const floor = -0.5 * Math.sqrt(Math.max(1 - (s.x / 1.5) ** 2 - (s.z / 0.9) ** 2, 0)) + 0.06;
      for (let i = 0; i < s.n; i++) discs.setMatrixAt(q++, M.makeScale(s.rad, 0.035, s.rad).setPosition(s.x, floor + 0.05 + i * 0.052, s.z));
      s.top = floor + 0.05 + s.n * 0.052;
    }
    discs.castShadow = discs.receiveShadow = true;
    big.add(discs);
    // membranes joining the stacks
    const lam = [];
    stacks.forEach((a, i) => {
      const near = stacks.map((b, j) => [Math.hypot(a.x - b.x, a.z - b.z), j]).filter(([, j]) => j > i).sort((x, y) => x[0] - y[0]).slice(0, 2);
      for (const [d, j] of near) {
        if (d > 0.75) continue;
        const b = stacks[j];
        const m = kit.box([d, 0.022, 0.12], { radius: 0.01, material: lam.mat ?? (lam.mat = C.flesh(0x2f7f2a, { rim: 0.2 })) });
        m.position.set((a.x + b.x) / 2, Math.min(a.top, b.top) - 0.12 - (i % 3) * 0.08, (a.z + b.z) / 2);
        m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
        big.add(m);
        lam.push(m);
      }
    });
    const strGrain = C.grains(260, { color: 0xb4d57c, alpha: 0.9, relief: 0.6, light: 0xf2ffd0, dark: 0x2f4f18 });
    for (let i = 0; i < 260; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 0.92;
      strGrain.put(i, Math.cos(a) * d * 1.4, -0.02 - r() * 0.2, Math.sin(a) * d * 0.82, 0.012 + r() * 0.014);
    }
    strGrain.done();
    big.add(strGrain);
    // sunlight: soft beams, and packets of light running down them
    const beams = ctx.add(kit.group());
    const T3 = THREE.TSL;
    const beamMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const beamOn = T3.uniform(0);
    beamMat.colorNode = T3.color(0xffe9a0);
    beamMat.opacityNode = T3.uv().y.mul(T3.uv().y.oneMinus()).mul(4).mul(T3.uv().x.mul(T3.uv().x.oneMinus()).mul(4).pow(2)).mul(0.22).mul(beamOn);
    const lit = [2, 6, 11, 14].map((i) => stacks[i % stacks.length]);
    const beamsAt = lit.map((s) => {
      const from = new THREE.Vector3(s.x - 1.6, 4.2, s.z + 0.6), to = new THREE.Vector3(s.x, s.top, s.z);
      const len = from.distanceTo(to);
      for (const turn of [0, Math.PI / 2]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, len), beamMat);
        m.position.copy(from).add(to).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
        m.rotateY(turn);
        beams.add(m);
      }
      return [from, to, s];
    });
    const photon = C.grains(64, { color: 0xfff0b0, alpha: 1, relief: 0.1, soft: 0.5 });
    beams.add(photon);
    const inW = C.molecules('water', 40), inC = C.molecules('co2', 40), outO = C.molecules('oxygen', 40), outS = C.molecules('sugar', 40);
    big.add(inW, inC, outO, outS);
    const flowSeeds = Array.from({ length: 40 }, () => [r(), r(), r()]);

    const pt = (x, y, z, parent = one) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    const chA = pt(0, 0, 0);
    ctx.label(pt(W / 2 - 0.1, 0.5, D / 2 - 0.2), 'Cell wall: stiff box', { steps: [OPEN], offset: [130, -30], color: '#dff0b0' });
    ctx.label(pt(-0.3, 0.35, -0.1), 'Vacuole: the water tank', { steps: [OPEN, WATER], offset: [-60, -190], color: '#9fdcff' });
    ctx.label(chA, 'Chloroplast: catches sunlight', { steps: [OPEN], offset: [-130, 90], color: '#a8e07a' });
    ctx.label(nuc, 'Nucleus', { steps: [OPEN], offset: [150, -110], color: '#c0aef5' });
    ctx.label(mitos[2], 'Mitochondrion', { steps: [OPEN], offset: [120, 110], color: '#ffb08a' });
    const t_st = ctx.label(pt(lit[1].x, lit[1].top, lit[1].z, big), 'Stacks of discs catch the light', { steps: [SUN], offset: [150, -120], color: '#a8e07a' });
    const lw = pt(-2.3, -0.1, 0.5, big), lc = pt(-2.2, 0.5, -0.4, big), lo = pt(2.3, 0.6, -0.3, big), ls = pt(2.2, -0.2, 0.5, big);
    const t_lw = ctx.label(lw, 'Water in', { steps: [SUN], offset: [-40, 70], color: '#9fdcff' });
    const t_lc = ctx.label(lc, 'Carbon dioxide in', { steps: [SUN], offset: [-60, -60], color: '#cfd6dd' });
    const t_lo = ctx.label(lo, 'Oxygen out', { steps: [SUN], offset: [50, -60], color: '#ff9c8f' });
    const t_ls = ctx.label(ls, 'Sugar out', { steps: [SUN], offset: [50, 70], color: '#fff3d6' });

    return { tagIn: [t_lw, t_lc], tagOut: [t_lo, t_ls], tagStack: t_st, tissue, many, spots, seeds, PER, table, one, tray, lid, proto, tank, nuc, golgi, chloro, NC, mitos, dust, dustSeeds, wet, wetSeeds, wallMat, farWall, big, cutMat, inMat, beams, beamOn, beamsAt, photon, inW, inC, outO, outS, flowSeeds, chA, M4: M, Q: new THREE.Quaternion(), E: new THREE.Euler(), V: new THREE.Vector3(), S: new THREE.Vector3() };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp } = kit;
    const time = f.time;
    const N = s.table.length - 1;
    const past = (i) => (f.step > i ? 1 : f.step < i ? 0 : f.t);

    // one circling green body: position on the loop, flattened against the wall
    const place = (sd, k, ox, oz, shrinkX, shrinkZ, shrinkY) => {
      const u = (((sd.u + time * 0.012 * sd.v) % 1) + 1) % 1;
      const p = s.table[Math.floor(u * N)], p2 = s.table[(Math.floor(u * N) + 4) % N];
      s.V.set(ox + p.x * sd.d * shrinkX, sd.y * shrinkY * 1.25 + Math.sin(time * 0.5 + sd.t) * 0.03, oz + p.z * sd.d * shrinkZ);
      s.E.set(Math.sin(sd.t) * 0.35, -Math.atan2(p2.z - p.z, p2.x - p.x), Math.sin(sd.t * 2) * 0.35);
      s.S.set(0.15 * sd.s * k, 0.12 * sd.s * k, 0.07 * sd.s * k);
      return s.M4.compose(s.V, s.Q.setFromEuler(s.E), s.S);
    };

    // ---- the leaf: the other cells fade away when one is opened
    const away = f.step === LEAF ? 0 : f.step === OPEN ? smooth(0.0, 0.18, f.t) : 1;
    s.tissue.visible = away < 0.99;
    s.farWall.fade.value = 1 - away;
    if (s.tissue.visible) {
      let i = 0;
      for (const [x, z] of s.spots) for (let j = 0; j < s.PER; j++, i++) s.many.setMatrixAt(i, place(s.seeds[i], 1 - away, x, z, 1, 1, 1));
      s.many.instanceMatrix.needsUpdate = true;
    }

    // ---- water: 1 = plump, 0 = dry
    let wet = 1;
    if (f.step === WATER) {
      const story = 1 - smooth(0.42, 0.72, f.t) + smooth(0.84, 0.99, f.t);
      wet = f.t < 1 ? Math.min(story, 1) : 1;
      wet *= f.params.water / 100;
    }
    const dry = 1 - wet;

    const sun = f.visible([SUN]);
    s.one.visible = f.step !== SUN || f.t < 0.12;
    s.one.scale.setScalar(f.step === SUN ? 1 + smooth(0, 0.12, f.t) * 1.2 : 1);
    if (s.one.visible) {
      const lift = f.step === LEAF ? 0 : f.step === OPEN ? smooth(0.12, 0.36, f.t) : 1;
      s.lid.position.set(0, H / 2 - T + lift * 2.4, -lift * 1.4);
      s.lid.material.fade.value = 1 - smooth(0.5, 1, lift);
      s.lid.visible = lift < 0.99;
      const breathe = 1 + Math.sin(time * 1.2) * 0.004;
      const kx = lerp(1, 0.7, dry) * breathe, ky = lerp(1, 0.62, dry), kz = lerp(1, 0.66, dry) * breathe;
      s.proto.scale.set(kx, ky, kz);
      s.proto.position.y = -dry * 0.2;
      s.tank.scale.set(lerp(1, 0.52, dry), lerp(1, 0.4, dry), lerp(1, 0.45, dry));
      s.tank.position.y = -dry * 0.24;
      s.nuc.position.set(1.28 * kx, -0.12 - dry * 0.16, -0.35 * kz);
      s.golgi.position.set(-1.35 * kx, -0.2 - dry * 0.1, 0.5 * kz);
      // a cell short of water also sags
      s.tray.scale.set(1 - dry * 0.02, 1 - dry * 0.05, 1 - dry * 0.03);
      for (let i = 0; i < s.NC; i++) {
        s.chloro.setMatrixAt(i, place(s.seeds[i], 1.06, 0, 0, kx, kz, ky));
        if (i === 7) s.chA.position.copy(s.V);
      }
      s.chloro.instanceMatrix.needsUpdate = true;
      s.mitos.forEach((m, i) => {
        const p = s.table[Math.floor(((m.userData.u + time * 0.009) % 1) * N)];
        m.position.set(p.x * 0.95 * kx, (i % 2 ? 0.25 : -0.4) * ky - dry * 0.15, p.z * 0.95 * kz);
      });
      s.dustSeeds.forEach((sd, i) => {
        const p = s.table[Math.floor(((((sd.u + time * 0.014 * sd.v) % 1) + 1) % 1) * N)];
        s.dust.put(i, p.x * sd.d * kx, sd.y * 1.3 * ky - dry * 0.15, p.z * sd.d * kz, 0.012 + 0.012 * (sd.s - 0.85) * 3);
      });
      s.dust.done();
      // water leaving (or soaking back in)
      const drying = f.step === WATER && f.t < 1 ? smooth(0.36, 0.46, f.t) * (1 - smooth(0.74, 0.8, f.t)) : 0;
      const filling = f.step === WATER && f.t < 1 ? smooth(0.8, 0.86, f.t) * (1 - smooth(0.97, 1, f.t)) : 0;
      s.wetSeeds.forEach(([a, b, c, d], i) => {
        const u0 = (a + time * 0.22) % 1;
        const u = filling > 0 ? 1 - u0 : u0;
        const ang = b * 6.28;
        const rr = lerp(0.5, 1.5, u);
        s.wet.put(i, Math.cos(ang) * rr * 1.7, (c - 0.5) * 0.9 - u * 0.1, Math.sin(ang) * rr * 0.95, (drying + filling) * 0.042 * Math.sin(u * Math.PI) * (0.6 + d * 0.5));
      });
      s.wet.done();
    }

    // ---- the chloroplast
    s.big.visible = sun > 0.01 && !(f.step === SUN && f.t < 0.08);
    s.beams.visible = s.big.visible;
    if (s.big.visible) {
      const g = f.step === SUN ? smooth(0.08, 0.2, f.t) : 1;
      s.big.scale.setScalar(lerp(0.2, 1, g) * (f.step === SUN ? 1 : sun));
      const open = f.step === SUN ? lerp(0.9, 0.02, smooth(0.2, 0.36, f.t)) : 0.02;
      s.cutMat.cutY.value = open;
      s.inMat.cutY.value = open;
      const on = f.step === SUN ? smooth(0.36, 0.46, f.t) : 0;
      s.beamOn.value = on;
      for (let i = 0; i < 64; i++) {
        const [a, b] = s.beamsAt[i % 4];
        const u = (i / 64 + time * 0.45 + (i % 4) * 0.13) % 1;
        s.photon.put(i, lerp(a.x, b.x, u) + Math.sin(u * 60 + i) * 0.03, lerp(a.y, b.y, u), lerp(a.z, b.z, u), on * 0.05 * Math.min(u * 5, 1));
      }
      s.photon.done();
      const work = f.step === SUN ? smooth(0.5, 0.62, f.t) : 0;
      const out = f.step === SUN ? smooth(0.66, 0.78, f.t) : 0;
      for (const t of s.tagIn) t.opacity = work;
      for (const t of s.tagOut) t.opacity = out;
      s.tagStack.opacity = f.step === SUN ? smooth(0.32, 0.4, f.t) : 1;
      s.flowSeeds.forEach(([a, b, c], i) => {
        const u = (a + time * 0.16) % 1;
        const sz = 0.062 * Math.min(Math.sin(u * Math.PI) * 3, 1);
        s.inW.put(i, lerp(-2.9, -0.5, u), lerp(-0.1, 0.02, u) + (b - 0.5) * 0.25, 0.5 * (1 - u) + (c - 0.5) * 0.35, work * sz, time * 0.8);
        s.inC.put(i, lerp(-2.8, -0.4, u), lerp(0.65, 0.05, u) + (b - 0.5) * 0.25, -0.45 * (1 - u) + (c - 0.5) * 0.35, work * sz, time * 0.8);
        s.outO.put(i, lerp(0.4, 2.9, u), lerp(0.05, 0.9, u) + (b - 0.5) * 0.25, -0.4 * u + (c - 0.5) * 0.35, out * sz, time * 0.8);
        s.outS.put(i, lerp(0.5, 2.8, u), lerp(0.02, -0.2, u) + (b - 0.5) * 0.2, 0.5 * u + (c - 0.5) * 0.35, out * sz * 1.2, time * 0.8);
      });
      for (const k of ['inW', 'inC', 'outO', 'outS']) s[k].done();
    }

    const h = ctx.hud;
    h.clear();
    if (f.step === WATER) h.value('w', 'Water in the cell', Math.round(wet * 100), '%', 0);
    if (f.params.tech) {
      if (f.step <= OPEN) {
        h.value('a', 'Leaf cell length', '50–100', 'µm');
        h.note('b', 'Cytoplasmic streaming carries the chloroplasts round');
      } else if (f.step === SUN) h.math('a', '6CO_2 + 6H_2O \\xrightarrow{\\ \\text{light}\\ } C_6H_{12}O_6 + 6O_2');
      else {
        h.value('a', 'Turgor pressure when full', '≈ 5–10', 'bar');
        h.note('b', 'More than the pressure in a car tyre. Pulling away from the wall is called plasmolysis');
      }
    }
  },
};
