// How big is a cell? One continuous dive from a grain of salt to a bacterium, everything at true relative size.
// World units are micrometres; the whole world is scaled and moved so the dive keeps the camera still.

const [SALT, BIG, SMALL, TINY, LINE] = [0, 1, 2, 3, 4];

export default {
  title: 'How small is a cell?',
  kind: '3d',
  params: {
    zoom: { label: 'Zoom in', min: 0, max: 100, value: 0, step: 1, unit: '%' },
    tech: { label: 'Show the numbers (senior classes)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Start with a grain of salt',
      caption: 'Here is something you know: one grain of table salt. Next to it is an amoeba, a whole creature made of a single cell. It is one of the few cells you can just about see with your eyes.',
      duration: 12.2,
      camera: { pos: [0, 3.2, 10.6], target: [0, 0.1, 0] },
    },
    {
      title: 'Ten times smaller',
      caption: 'Now we zoom in. This is a plant cell from a leaf, and a cell from the inside of your cheek. About ten of these would fit across the full stop at the end of a sentence.',
      duration: 14.3,
    },
    {
      title: 'Smaller again',
      caption: 'Keep going. These are cells from a drop of your blood: a white blood cell, and red blood cells. One tiny drop holds about five million of the red ones.',
      duration: 12.4,
    },
    {
      title: 'The smallest of all',
      caption: 'And down here are bacteria. Each one is a complete living thing, so small that a thousand of them would fit on the tip of a hair.',
      duration: 10.1,
    },
    {
      title: 'All of them, to scale',
      caption: 'So cells come in very different sizes, from an amoeba down to a bacterium. But every one of them is alive. Let us look inside, starting with the amoeba.',
      duration: 11.1,
    },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const C = kit.cell;
    ctx.look({ background: ['#34424d', '#0a0f14'], ground: false, ao: false, bloom: 0.12, light: 0.9 });
    const r = C.rng(23);
    const world = ctx.add(kit.group());
    world.userData.ignoreBounds = true;
    // something of a fixed size, so the camera's limits don't depend on the dive
    const box = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 4), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    ctx.add(box);

    // ---- salt: a clear crystal cube, worn at the corners (300 µm)
    const salt = kit.group();
    const crystal = kit.box([300, 290, 300], { radius: 16, material: new THREE.MeshPhysicalNodeMaterial({ color: 0xe9f1f5, roughness: 0.07, metalness: 0, transparent: true, opacity: 0.34, clearcoat: 1, clearcoatRoughness: 0.15 }) });
    const T = THREE.TSL;
    crystal.material.normalNode = T.normalViewGeometry.add(T.mx_noise_vec3(T.positionLocal.mul(0.02)).mul(0.1)).normalize();
    const inner = kit.box([262, 252, 262], { radius: 60, material: C.membrane(0xffffff, { opacity: 0.03, rim: 0.16, power: 2 }) });
    salt.add(crystal, inner);
    salt.position.set(-330, 145, 0);
    salt.rotation.y = 0.5;

    // ---- amoeba (500 µm): the same living shape as in the next scene, simplified
    const amoeba = kit.group();
    const body = C.blob({ size: [5.4, 1.6, 4.4], detail: 0.075, material: C.dic(0x93abb0, { alpha: 0.17, relief: 0.95, bumps: 0.34, scale: 4.6, power: 2, edge: 0.95, light: 0xf2fafa, dark: 0x0f1c22 }) });
    body.renderOrder = 5;
    const GN = 2600;
    const grains = C.grains(GN, { alpha: 0.95, relief: 1, light: 0xffffff, dark: 0x0f1d23 });
    const seeds = Array.from({ length: GN }, () => [(r() * 2 - 1) * 2.4, (r() * 2 - 1) * 0.42, (r() * 2 - 1) * 1.8, 0.009 + Math.pow(r(), 4) * 0.026]);
    for (let i = 0; i < GN; i++) grains.tint(i, [0xa9bcbb, 0x93a9aa, 0xc2c7a8, 0xd9c88c][i % 4]);
    const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.32, 40, 28), C.dic(0xb9abe6, { alpha: 0.4, relief: 0.8, bumps: 0.35, scale: 12, light: 0xf7f2ff, dark: 0x2a2148 }));
    nuc.position.set(-0.2, 0.02, 0);
    nuc.scale.y = 0.7;
    amoeba.add(body, grains, nuc);
    amoeba.scale.setScalar(125);
    amoeba.position.set(190, 60, 0);

    // ---- plant cell (80 µm) and cheek cell (60 µm)
    const plant = kit.group();
    const wall = kit.box([84, 40, 48], { radius: 9, material: C.dic(0xb4c293, { alpha: 0.12, relief: 0.35, bumps: 0.25, scale: 0.25, power: 1.7, edge: 1, light: 0xfafff0, dark: 0x1c2a14 }) });
    const tank = kit.box([58, 25, 29], { radius: 9, material: C.dic(0x86b9d2, { alpha: 0.2, relief: 0.6, edge: 0.9, power: 1.8, light: 0xf2fbff, dark: 0x12303f }) });
    const lens = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), C.flesh(0x2f6a16, { rim: 0.22, rimColor: 0x9ad75a, speckle: 0.6, scale: 3 }), 60);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    for (let i = 0; i < 60; i++) {
      const a = r() * 6.28, sx = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.5), sz = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.5);
      M.compose(new THREE.Vector3(sx * 35, (r() - 0.5) * 24, sz * 18.5), Q.setFromEuler(E.set(r(), -a, r())), new THREE.Vector3(3, 2.4, 1.5));
      lens.setMatrixAt(i, M);
    }
    const pn = new THREE.Mesh(new THREE.SphereGeometry(6, 32, 24), C.flesh(0x8a78b8, { bumps: 0.3, scale: 0.5 }));
    pn.position.set(29, -2, -10);
    plant.add(wall, tank, lens, pn);
    plant.position.set(-34, 20, 0);
    plant.rotation.y = 0.35;

    const cheek = kit.group();
    const cg = new THREE.SphereGeometry(30, 96, 64);
    {
      const p = cg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
        const w = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5 + 2) + 0.03 * Math.sin(a * 11);
        p.setXYZ(i, x * w, p.getY(i) * 0.16 + 1.4 * Math.sin(x * 0.14) * Math.cos(z * 0.12), z * w * 0.9);
      }
      cg.computeVertexNormals();
    }
    const cm = new THREE.Mesh(cg, C.dic(0xd9b0a4, { alpha: 0.3, relief: 0.9, bumps: 0.5, scale: 0.16, power: 1.5, edge: 0.9, light: 0xfff4ee, dark: 0x2b1512 }));
    const cn = new THREE.Mesh(new THREE.SphereGeometry(5.2, 32, 24), C.flesh(0x7a5fb0, { bumps: 0.4, scale: 0.6 }));
    cn.scale.y = 0.6;
    const cgr = C.grains(500, { color: 0xe6cfc4, alpha: 0.8, relief: 0.9, light: 0xffffff, dark: 0x3a201a });
    for (let i = 0; i < 500; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 25;
      cgr.put(i, Math.cos(a) * d, (r() - 0.5) * 4, Math.sin(a) * d * 0.9, 0.25 + r() * r() * 0.5);
    }
    cgr.done();
    cheek.add(cm, cn, cgr);
    cheek.position.set(44, 14, 6);
    cheek.rotation.set(0.75, 0.3, 0);

    // ---- blood: white cell (13 µm), red cells (8 µm)
    const blood = kit.group();
    const wb = C.blob({ size: [3.2, 3.2, 3.2], detail: 0.075, material: C.dic(0xc9b7b4, { alpha: 0.26, relief: 1, bumps: 0.45, scale: 4.4, power: 1.8, edge: 1, light: 0xfff6f0, dark: 0x1c0c10 }) });
    wb.renderOrder = 5;
    wb.begin(0.3).ball(0, 0, 0, 0.98, 0.95);
    for (const v of C.fibonacci(26)) wb.ball(v.x * 0.95, v.y * 0.9, v.z * 0.95, 0.16 + r() * 0.1);
    wb.end();
    wb.scale.setScalar(6.2);
    const lobeMat = C.dic(0xa98fe0, { alpha: 0.6, relief: 0.8, bumps: 0.4, scale: 9, light: 0xf3ecff, dark: 0x241740 });
    for (const [x, y, z] of [[-2.2, 0.6, 0.4], [0.3, -0.5, -0.8], [2.3, 0.8, 0.3]]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(1.9, 32, 24), lobeMat);
      l.position.set(x, y, z);
      blood.add(l);
    }
    const bg = C.grains(420, { color: 0xd8c2bd, alpha: 0.95, relief: 0.9, light: 0xffffff, dark: 0x1a0c10 });
    for (let i = 0; i < 420; i++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(5.6 * Math.cbrt(r()));
      bg.put(i, v.x, v.y, v.z, 0.07 + r() * r() * 0.12);
    }
    bg.done();
    blood.add(wb, bg);
    blood.position.set(7, 7, 20);
    const reds = [];
    const rbcMat = C.flesh(0xa8161c, { rim: 0.35, rimColor: 0xff6a50, roughness: 0.42, bumps: 0.06, scale: 5, speckle: 0.1 });
    for (const [x, y, z, a, b] of [[-6, 4.4, 24, 1.1, 0.3], [-11.5, 5.6, 21, 0.5, 0.9], [-2.2, 9.6, 18, 1.4, -0.5], [-9, 1.6, 27, 0.2, 0.2]]) {
      const m = C.redCell(4, rbcMat);
      m.position.set(x, y, z);
      m.rotation.set(a, 0, b);
      m.userData.a = [a, b];
      reds.push(m);
      world.add(m);
    }

    // ---- bacteria (2 µm)
    const germs = kit.group();
    const gMat = C.flesh(0x86838f, { rim: 0.45, rimColor: 0xe4e0f2, bumps: 0.6, scale: 9 });
    const bugs = [[0, 0, 0, 0.3], [1.5, 0.7, -0.8, -0.5], [-1.4, -0.5, 0.6, 1.0], [0.7, -0.9, 0.9, 0.1]].map(([x, y, z, a], i) => {
      const g = kit.group();
      g.add(new THREE.Mesh(C.rodGeometry(0.38, 1.9), gMat));
      for (let k = 0; k < 3; k++) {
        const f = C.flagellum({ length: 2.6, radius: 0.018, width: 0.16, turns: 3, color: 0xb0acc0, phase: k * 0.5 + i });
        f.position.x = -0.85;
        g.add(f);
        g.userData[`f${k}`] = f;
      }
      g.position.set(x, y, z);
      g.rotation.y = a;
      germs.add(g);
      return g;
    });
    germs.position.set(-2.9, 5.2, 29);
    world.add(salt, amoeba, plant, cheek, blood, germs);

    const dust = ctx.add(C.grains(90, { color: 0x9fb2bd, alpha: 0.22, relief: 0.3, soft: 0.6 }));
    const dustSeeds = Array.from({ length: 90 }, () => [r(), r(), r(), r()]);

    const pt = (x, y, z) => {
      const g = kit.group();
      g.position.set(x, y, z);
      world.add(g);
      return g;
    };
    ctx.label(pt(-330, 290, 0), 'A grain of salt', { steps: [SALT, LINE], offset: [-60, -110] });
    ctx.label(pt(200, 130, 0), 'Amoeba: one cell', { steps: [SALT, LINE], offset: [60, -130], color: '#a9e0dc' });
    ctx.label(pt(-34, 40, 0), 'Plant cell', { steps: [BIG], offset: [-60, -130], color: '#bfe08a' });
    ctx.label(pt(48, 26, 6), 'Cheek cell', { steps: [BIG], offset: [70, -120], color: '#f0c4b6' });
    ctx.label(pt(8, 13, 20), 'White blood cell', { steps: [SMALL], offset: [90, -90], color: '#f0e0dc' });
    ctx.label(pt(-11, 8.5, 21), 'Red blood cells', { steps: [SMALL], offset: [-70, -110], color: '#ff9a8a' });
    ctx.label(germs, 'Bacteria', { steps: [TINY], at: [0.2, 0.4, 0], offset: [110, -110], color: '#d9d4ea' });

    // scale bar (screen-fixed)
    const bar = document.createElement('div');
    bar.style.cssText = "position:absolute;left:4.5%;bottom:13%;color:#e8ecf1;font:600 17px 'Inter Tight',system-ui,sans-serif;pointer-events:none;text-shadow:0 1px 6px #000a";
    const lineEl = document.createElement('div');
    lineEl.style.cssText = 'height:8px;border:2px solid #e8ecf1;border-top:0;margin-bottom:6px';
    const txt = document.createElement('div');
    bar.append(lineEl, txt);
    document.getElementById('stage')?.appendChild(bar);

    return { world, body, grains, seeds, reds, bugs, germs, blood, wb, dust, dustSeeds, lineEl, txt, GN };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp } = kit;
    const time = f.time;

    // ---- the dive: [µm shown across the view, focus point]. Zoom is geometric, so each second shrinks by the same factor
    const views = [
      [1120, [-20, 90, 0]],
      [165, [4, 18, 4]],
      [34, [-1, 6.6, 21]],
      [7.5, [-2.9, 5.2, 29]],
      [1120, [-20, 90, 0]],
    ];
    const at = (i) => views[Math.min(Math.max(i, 0), views.length - 1)];
    const k = f.step === 0 ? 1 : smooth(0, f.step === LINE ? 0.5 : 0.55, f.t);
    const A = at(f.step - 1), B = at(f.step);
    let across = Math.exp(lerp(Math.log(f.step ? A[0] : B[0]), Math.log(B[0]), k));
    // aim: keep the target in view all the way down (it is reached as the view narrows)
    const from = f.step ? A : B;
    const w = Math.abs(from[0] - B[0]) < 1 ? k : (from[0] - across) / (from[0] - B[0]);
    const focus = B[1].map((v, i) => lerp(from[1][i], v, w));
    if (f.step === LINE) {
      const z = f.params.zoom / 100;
      const D = views[TINY];
      const a2 = Math.exp(lerp(Math.log(B[0]), Math.log(D[0]), z));
      if (f.t >= 1 || z > 0) {
        across = a2;
        const ww = (B[0] - across) / (B[0] - D[0]);
        for (let i = 0; i < 3; i++) focus[i] = lerp(B[1][i], D[1][i], ww);
      }
    }
    const S = 9.6 / across; // the view is about 9.6 units wide at the focus
    s.world.scale.setScalar(S);
    s.world.position.set(-focus[0] * S, -focus[1] * S, -focus[2] * S);

    // ---- living motion
    if (across > 60) {
      const W = s.body;
      W.begin(0.26);
      W.ball(0.6, 0, -0.1, 0.68, 0.6).ball(-0.55, 0, 0.1, 0.7, 0.6).ball(0, 0.02, 0, 0.74, 0.6).ball(-1.25, -0.03, 0.08, 0.4, 0.6);
      for (let i = 0; i < 7; i++) {
        const c = time / 13 + i / 7, n = Math.floor(c), ph = c - n, sd = i % 2 ? 1 : -1;
        const a = sd * lerp(0.15 + 0.5 * ((n * 5 + i * 3) % 7) / 7, 2.2, ph);
        const len = smooth(0, 0.38, ph) * (1 - smooth(0.58, 1, ph)) * (0.9 + 0.6 * ((n * 3 + i) % 4) / 4);
        if (len < 0.04) continue;
        const m = [Math.cos(a) * (0.6 + len * 0.55), -0.05, Math.sin(a) * (0.5 + len * 0.5)];
        W.limb([Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], m, 0.34, 0.25, 0.75);
        W.limb(m, [Math.cos(a + sd * 0.12) * (0.7 + len), -0.1, Math.sin(a + sd * 0.12) * (0.55 + len * 0.95)], 0.25, 0.17, 0.85);
      }
      W.end();
      for (let i = 0; i < s.GN; i++) {
        const q = s.seeds[i];
        const x = q[0] + Math.sin(time * 0.3 + i) * 0.1, z = q[2] + Math.cos(time * 0.27 + i) * 0.08;
        s.grains.put(i, x, q[1], z, q[3] * smooth(0.045, 0.11, -W.distance(x, q[1], z)));
      }
      s.grains.done();
    }
    s.grains.visible = across > 120;
    s.reds.forEach((m, i) => m.rotation.set(m.userData.a[0] + Math.sin(time * 0.5 + i) * 0.25, time * 0.2 + i, m.userData.a[1] + Math.cos(time * 0.4 + i) * 0.2));
    s.germs.visible = across < 400;
    s.bugs.forEach((g, i) => {
      for (let j = 0; j < 3; j++) g.userData[`f${j}`].spin(time * 2 + i);
      g.rotation.z = Math.sin(time * 1.7 + i) * 0.12;
    });
    s.dustSeeds.forEach(([a, b, c, d], i) => {
      const x = (((a + time * 0.004) % 1) - 0.5) * 16;
      s.dust.put(i, x, (b - 0.5) * 8 + Math.sin(time * 0.3 + i) * 0.1, (c - 0.6) * 10, 0.02 + d * d * 0.12);
    });
    s.dust.done();

    // ---- scale bar
    const nice = [500, 200, 100, 50, 20, 10, 5, 2, 1];
    const L = nice.find((n) => n < across * 0.24) ?? 1;
    s.lineEl.style.width = `${((L / across) * 62).toFixed(2)}vw`;
    s.txt.textContent = L >= 500 ? 'Half a millimetre' : L >= 100 ? `${L / 1000} mm  (${L} µm)` : `${L} µm  (${L === 1 ? 'one thousandth' : L + ' thousandths'} of a millimetre)`;

    const h = ctx.hud;
    h.clear();
    if (f.params.tech) {
      const rows = [
        [['Salt grain', '300 µm'], ['Amoeba', '250–750 µm']],
        [['Plant cell', '10–100 µm'], ['Cheek cell', '≈ 60 µm']],
        [['White blood cell', '12–15 µm'], ['Red blood cell', '≈ 8 µm']],
        [['Bacterium (E. coli)', '≈ 2 µm']],
        [['Amoeba ÷ bacterium', '≈ 250 ×']],
      ][f.step];
      rows.forEach(([a, b], i) => h.value('r' + i, a, b));
      if (f.step === LINE) h.note('n', 'In volume that is about 10 million times');
    }
  },
};
