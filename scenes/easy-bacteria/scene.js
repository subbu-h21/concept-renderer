// School version of bacteria: what one looks like, the good ones, the bad ones, and doubling.

const [MEET, NONUC, GOOD, BAD, DOUBLE] = [0, 1, 2, 3, 4];
const CAM = { pos: [0, 0.7, 12.2], target: [0, -0.62, 0] };

export default {
  title: 'Bacteria: tiny helpers and germs',
  kind: '3d',
  params: {
    hs: { label: 'High school: more detail', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'This is a bacterium', caption: 'Bacteria are the smallest living cells. They are everywhere!', duration: 14.7, camera: CAM },
    { title: 'Look: no boss!', caption: 'A bacterium has no nucleus. Its DNA just floats inside.', duration: 10.9 },
    { title: 'Good bacteria', caption: 'Most bacteria help us. These ones turn milk into curd!', duration: 9.0 },
    { title: 'Bad bacteria are called germs', caption: 'Some make us sick. Soap washes them away!', duration: 10.9 },
    { title: 'They multiply very fast', caption: 'One splits into two, every 20 minutes.', duration: 12.5 },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const E = kit.easy;
    ctx.look({ background: ['#f5f0ff', '#cdbdeb'], ground: false, classroom: true, light: 0.85 });
    ctx.add(new THREE.Mesh(new THREE.BoxGeometry(10, 5, 1), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0, depthWrite: false })));
    const c = E.colors;

    // ---- one bacterium, cut open
    const capsule = (r, L) => new THREE.CapsuleGeometry(r, L - 2 * r, 16, 40).rotateZ(Math.PI / 2);
    const bug = ctx.add(kit.group());
    const skin = E.clay(c.bacterium), inside = E.clay(0xeee5ff), dnaM = E.clay(0xf5a800), riboM = E.clay(c.ribosome);
    const shell = E.mesh(capsule(1.25, 5), skin);
    shell.scale.z = 0.6;
    const face = E.mesh(capsule(1.0, 4.5), inside, 0, 0, 0.5);
    face.scale.z = 0.3;
    const loopPts = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const w = 1 + 0.22 * Math.sin(a * 7);
      loopPts.push(new THREE.Vector3(Math.cos(a) * 1.25 * w, Math.sin(a) * 0.5 * w, 0.82));
    }
    const dna = E.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loopPts, true), 240, 0.065, 10, true), dnaM);
    const ribo = kit.group();
    const r = kit.cell.rng(4);
    for (let i = 0; i < 26; i++) {
      const x = (r() * 2 - 1) * 1.7, y = (r() * 2 - 1) * 0.75;
      ribo.add(E.ball(0.075, riboM, x, y, 0.82));
    }
    const tails = [-0.55, 0, 0.55].map((y, i) => {
      const t = kit.cell.flagellum({ length: 3.2, radius: 0.07, width: 0.24, turns: 2.2, color: 0x7f5fd0, phase: i * 1.3 });
      t.position.set(-2.35 + Math.abs(y) * 0.4, y, 0);
      bug.add(t);
      return t;
    });
    bug.add(shell, face, dna, ribo);

    // ---- a small simple one, for crowds
    const small = (m) => {
      const g = kit.group(E.mesh(capsule(0.2, 0.75), m));
      return g;
    };
    const goodM = E.clay(0x55b96a), badM = E.clay(0xd6453d);

    // ---- a bowl of curd
    const bowl = ctx.add(kit.group());
    const bowlShape = new THREE.LatheGeometry([[0, -1.15], [0.7, -1.15], [0.8, -1.0], [1.5, -0.5], [2.0, 0.25], [2.08, 0.6], [1.94, 0.6], [1.85, 0.25], [1.4, -0.4], [0, -0.85]].map(([x, y]) => new THREE.Vector2(x, y)), 72);
    bowl.add(E.mesh(bowlShape, E.clay(0x3f8fe0, { side: THREE.DoubleSide })));
    const curdM = E.clay(0xffffff);
    const curd = E.mesh(new THREE.CylinderGeometry(1.92, 1.92, 0.12, 64), curdM, 0, 0.42, 0);
    bowl.add(curd);
    const lumps = Array.from({ length: 14 }, (_, i) => {
      const a = i * 2.4, d = 0.35 + ((i * 37) % 100) / 100 * 1.25;
      const b = E.ball(0.34, curdM, Math.cos(a) * d, 0.44, Math.sin(a) * d);
      b.scale.y = 0.4;
      bowl.add(b);
      return b;
    });
    const helpers = Array.from({ length: 10 }, (_, i) => {
      const g = small(goodM);
      g.userData = { a: i * 0.63, d: 1 + (i % 3) * 0.3 };
      ctx.add(g);
      return g;
    });

    // ---- a hand, germs, soap
    const hand = ctx.add(kit.group());
    const sk = E.clay(0xe0a878);
    const flesh = kit.cell.blob({ size: [4.6, 7, 1.8], center: [0.2, 0, 0], detail: 0.07, material: sk });
    flesh.begin(0.28);
    for (const [x, y, r] of [[-0.42, 0.35, 0.62], [0.42, 0.35, 0.62], [-0.3, -0.35, 0.62], [0.32, -0.35, 0.64], [0, -0.6, 0.6]]) flesh.limb([x, y, -0.05], [x, y, 0.05], r * 0.8, r * 0.8);
    flesh.limb([-0.4, 0.2, 0], [0.4, 0.2, 0], 0.5, 0.5).limb([-0.3, -0.5, 0], [0.3, -0.5, 0], 0.5, 0.5);
    for (const [x0, y0, x1, y1, r] of [[-0.66, 0.7, -0.9, 1.75, 0.24], [-0.23, 0.8, -0.29, 2.2, 0.26], [0.22, 0.8, 0.27, 2.1, 0.26], [0.64, 0.7, 0.85, 1.62, 0.23], [0.6, -0.4, 1.5, 0.35, 0.27]]) flesh.limb([x0, y0, 0], [x1, y1, 0], r * 1.08, r * 0.9);
    flesh.limb([0, -0.8, 0], [0, -3.4, 0], 0.56, 0.62);
    flesh.end();
    flesh.castShadow = flesh.receiveShadow = true;
    hand.add(flesh);
    hand.position.set(0, -0.5, 0);
    const germs = Array.from({ length: 13 }, (_, i) => {
      const g = small(badM);
      const px = [-0.6, 0.1, 0.6, -0.3, 0.4, -0.7, 0.0, -0.25, 0.25, -0.75, 0.75, 1.25, 0.05][i], py = [0.5, 0.65, 0.3, -0.1, -0.45, -0.5, -0.8, 1.5, 1.4, 1.2, 1.2, 0.2, 2.0][i];
      g.position.set(px, py - 0.5, 0.48);
      g.rotation.z = i * 1.3;
      g.scale.setScalar(0.62);
      ctx.add(g);
      g.userData = { x: px, y: py - 0.5 };
      return g;
    });
    const soapM = E.clay(0xbfe9ff, { see: 0.4, rough: 0.1 });
    const bubbles = Array.from({ length: 26 }, (_, i) => {
      const b = ctx.add(E.ball(0.2 + (i % 4) * 0.09, soapM));
      b.userData = { x: -1.6 + ((i * 53) % 100) / 100 * 3.3, y: -1.6 + ((i * 29) % 100) / 100 * 3.6, d: i / 26 };
      return b;
    });

    // ---- doubling: up to 32, in tidy rows
    const crowd = Array.from({ length: 32 }, () => {
      const g = ctx.add(small(E.clay(c.bacterium)));
      return g;
    });

    const pt = (x, y, z, parent = ctx.add(kit.group())) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    ctx.label(pt(1.9, 0.85, 0.4, bug), '🧱 Cell wall', { steps: [MEET, NONUC], offset: [70, -80], color: '#9c7be8' });
    ctx.label(pt(0.6, 0.5, 0.9, bug), '🧬 DNA', { steps: [MEET, NONUC], offset: [40, -160], color: '#f5a800' });
    ctx.label(pt(-4.0, 0, 0, bug), '🌀 Tail: spins to swim', { steps: [MEET], offset: [10, 110], color: '#7f5fd0' });
    const hl = ctx.label(pt(1.2, -0.5, 0.9, bug), 'Ribosomes: make protein', { steps: [MEET, NONUC], offset: [100, 140], color: '#e0457b' });
    ctx.label(pt(0, 0, 0.9, bug), '❌ No nucleus', { steps: [NONUC], offset: [-210, 150], color: '#d6453d' });
    ctx.label(helpers[3], '😊 Helpful bacteria', { steps: [GOOD], offset: [-150, -110], color: '#55b96a' });
    const milk = ctx.label(pt(2.2, 0.1, 0), '🥛 Milk', { steps: [GOOD], offset: [70, -30], color: '#3f8fe0' });
    const germTag = ctx.label(pt(-0.75, 0.2, 0.5), '🦠 Germs', { steps: [BAD], offset: [-180, -60], color: '#d6453d' });
    const soapTag = ctx.label(pt(1.7, 0.6, 0.6), '🧼 Soap', { steps: [BAD], offset: [110, -60], color: '#3fb6e8' });
    return { bug, tails, ribo, hl, bowl, curdM, lumps, helpers, hand, germs, bubbles, crowd, milk, germTag, soapTag };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp } = kit;
    const time = f.time;
    const hs = f.params.hs;

    s.bug.visible = f.step <= NONUC;
    s.bug.position.set(1.0, 0.35 + Math.sin(time * 1.5) * 0.06, 0);
    s.bug.scale.setScalar(0.95);
    s.bug.rotation.z = Math.sin(time * 1.1) * 0.02;
    s.tails.forEach((t) => t.spin(time * 1.4));
    s.ribo.visible = hs > 0.5;
    s.hl.opacity = hs;

    // ---- milk becomes curd
    const good = f.step === GOOD;
    s.bowl.visible = good;
    s.bowl.position.set(0, -0.5, 0);
    s.bowl.rotation.x = 0.42;
    const set = good ? smooth(0.35, 0.7, f.t) : 0;
    s.lumps.forEach((b) => b.scale.set(Math.max(set, 0.001), 0.4 * Math.max(set, 0.001), Math.max(set, 0.001)));
    s.milk.text = set > 0.6 ? '🥣 Curd!' : '🥛 Milk';
    s.helpers.forEach((g, i) => {
      g.visible = good;
      const drop = good ? smooth(0.02 + i * 0.012, 0.22 + i * 0.012, f.t) : 0;
      const a = g.userData.a * 2 + time * 0.4;
      const d = g.userData.d * 0.95;
      g.position.set(Math.cos(a) * d, lerp(3.4, 0.35, drop) + Math.sin(time * 2 + i) * 0.04 + Math.sin(a) * d * -0.35, 0.8 + Math.sin(a) * d * 0.8);
      g.rotation.z = Math.sin(time * 1.5 + i) * 0.4 + i;
      g.scale.setScalar(0.75);
    });

    // ---- germs on a hand, and soap
    const bad = f.step === BAD;
    s.hand.visible = bad;
    const wash = bad ? smooth(0.4, 0.5, f.t) : 0;
    const clean = bad ? smooth(0.55, 0.85, f.t) : 0;
    s.germs.forEach((g, i) => {
      const go = smooth(i / 20, i / 20 + 0.35, clean);
      g.visible = bad && go < 0.99;
      g.position.set(g.userData.x + Math.sin(time * 2.5 + i) * 0.04 + go * (i % 2 ? 2 : -2), g.userData.y + Math.cos(time * 2.2 + i) * 0.04 - go * 3.5, 0.48 + go * 0.8);
      g.rotation.z = i * 1.3 + time * 0.5 + go * 5;
      g.scale.setScalar(0.62 * (1 - go * 0.6));
    });
    s.bubbles.forEach((b, i) => {
      const u = b.userData;
      const k = wash * (bad ? 1 - smooth(0.9, 1, f.t) : 0);
      b.visible = k > 0.01;
      b.position.set(u.x + Math.sin(time * 1.5 + i) * 0.2, u.y + Math.cos(time * 1.2 + i * 2) * 0.2, 0.75 + (i % 3) * 0.15);
      b.scale.setScalar(Math.max(k * (0.7 + 0.3 * Math.sin(time * 2 + i)), 0.001));
    });
    s.germTag.opacity = bad ? 1 - smooth(0.6, 0.75, f.t) : 1;
    s.soapTag.opacity = bad ? smooth(0.4, 0.48, f.t) * (1 - smooth(0.9, 1, f.t)) : 1;

    // ---- doubling
    const dbl = f.step === DOUBLE;
    const gen = dbl ? Math.min(f.t * 1.12, 1) * 5 : 0;
    const g0 = Math.min(Math.floor(gen), 5);
    const k = g0 >= 5 ? 1 : smooth(0.3, 0.8, gen - g0);
    const now = 2 ** g0;
    const spot = (i, n) => {
      const cols = n <= 1 ? 1 : n <= 2 ? 2 : n <= 8 ? 4 : 8;
      const rows = Math.ceil(n / cols);
      return [((i % cols) - (cols - 1) / 2) * 1.02 - 0.8, 0.4 - (Math.floor(i / cols) - (rows - 1) / 2) * 0.85];
    };
    s.crowd.forEach((m, i) => {
      m.visible = dbl && i < Math.min(now * (k > 0 && g0 < 5 ? 2 : 1), 32);
      if (!m.visible) return;
      const parent = i < now ? i : i - now;
      const [x0, y0] = spot(parent, now);
      const [x1, y1] = spot(i, g0 >= 5 ? now : now * 2);
      const q = g0 >= 5 ? 1 : k;
      m.position.set(lerp(x0, x1, q), lerp(y0, y1, q), 0);
      m.rotation.z = 0.35 + Math.sin(time * 2 + i) * 0.1;
      m.scale.setScalar(1.05);
    });

    const h = ctx.hud;
    h.clear();
    if (dbl) {
      h.value('t', '⏰ Time', `${g0 * 20} min`);
      h.value('n', '🦠 Bacteria', now, '', 0);
      if (hs) h.math('f', 'N = 2^{\\,t/20}');
    } else if (hs) {
      if (f.step === NONUC) h.note('a', 'Cells with no nucleus are called prokaryotes');
      else if (f.step === GOOD) h.note('a', 'Lactobacillus turns milk sugar into acid: this is fermentation');
    }
  },
};
