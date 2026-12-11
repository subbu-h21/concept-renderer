// Amoeba: one cell that does everything — crawl, hunt, swallow, digest, pump out water, divide.
// 1 unit ≈ 125 µm (the amoeba is about half a millimetre long). Its body is a kit.cell.blob, re-melted
// together every frame from a few balls and limbs, so swallowing and dividing are one continuous surface.

const [MEET, PARTS, HUNT, SWALLOW, DIGEST, PUMP, SPLIT] = [0, 1, 2, 3, 4, 5, 6];
const FLAT = 0.66; // a crawling amoeba is flatter than it is wide

// a small pond creature (ciliate): the amoeba's dinner, swimming towards +X
function makePrey(ctx) {
  const { THREE, kit } = ctx;
  const C = kit.cell;
  const g = kit.group();
  const L = 0.98;
  // slipper shape: blunt front, pointed back
  const prof = [];
  const rAt = (u) => 0.205 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 0.72) * (1 - 0.16 * u);
  for (let i = 0; i <= 40; i++) prof.push(new THREE.Vector2(Math.max(rAt(i / 40), 0), (i / 40 - 0.5) * L));
  const geo = new THREE.LatheGeometry(prof, 48);
  geo.rotateZ(Math.PI / 2); // tail to +X … turned round below
  geo.rotateY(Math.PI);
  const skin = C.dic(0x8fb36a, { alpha: 0.4, relief: 0.9, bumps: 0.12, scale: 16, light: 0xf4ffe8, dark: 0x1a2c12 });
  const body = new THREE.Mesh(geo, skin);
  g.add(body);
  const roots = [], dirs = [], sweeps = [];
  for (let i = 3; i < 38; i += 1.25) {
    const u = i / 40;
    const x = (0.5 - u) * L * -1;
    const n = 16;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + i * 0.4;
      const d = new THREE.Vector3(x * 0.5, Math.cos(a), Math.sin(a)).normalize();
      roots.push(new THREE.Vector3(x, Math.cos(a) * rAt(1 - u) * 0.99, Math.sin(a) * rAt(1 - u) * 0.99));
      dirs.push(d);
      sweeps.push(new THREE.Vector3(-1, 0, 0));
    }
  }
  const hair = C.cilia(roots, dirs, sweeps, { length: 0.085, radius: 0.0034, color: 0xf0f7e2, phase: (i) => roots[i].x * 14 + i * 0.05, opacity: 0.9 });
  g.add(hair);
  // green algae living inside it (this is Paramecium bursaria, which really is green)
  const algae = C.grains(130, { alpha: 0.9, relief: 0.55, color: 0x4f9a35, light: 0xd8ff9a, dark: 0x12350c });
  const r = C.rng(8);
  for (let i = 0; i < 130; i++) {
    const u = 0.08 + r() * 0.84, a = r() * 6.28, d = Math.sqrt(r()) * 0.8 * rAt(1 - u);
    algae.put(i, (u - 0.5) * L, Math.cos(a) * d, Math.sin(a) * d, 0.022 + r() * 0.012);
    algae.tint(i, [0x4f9a35, 0x6db544, 0x3f8430][i % 3]);
  }
  algae.done();
  body.renderOrder = 2;
  g.add(algae);
  return Object.assign(g, { skin, hair, algae });
}

export default {
  title: 'The amoeba: one cell that does everything',
  kind: '3d',
  params: {
    tech: { label: 'Show the numbers (senior classes)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'Meet the amoeba',
      caption: 'This is a whole animal-like creature, and it is made of just one cell. It lives in pond water, and it crawls by pushing parts of its own body forward.',
      duration: 10.9,
      camera: { pos: [0.9, 4.3, 6.2], target: [0.1, -0.1, 0.1] },
    },
    {
      title: 'What is inside',
      caption: 'No brain, no eyes, no legs. A thin skin called the membrane holds in a jelly called cytoplasm, and the nucleus is in charge.',
      duration: 16.9,
      camera: { pos: [0.4, 4.7, 6.0], target: [0, -0.1, 0] },
    },
    {
      title: 'Dinner swims past',
      caption: 'The amoeba cannot see. It senses chemicals leaking from its prey, and stretches towards them.',
      duration: 9.6,
      camera: { pos: [1.6, 4.2, 7.0], target: [0.7, -0.1, 0] },
    },
    {
      title: 'Swallowed, without a mouth',
      caption: 'The amoeba flows around its prey from every side until the edges meet. The food is now trapped in a bubble inside the cell.',
      duration: 10.2,
      camera: { pos: [4.0, 3.2, 5.2], target: [1.3, 0, 0] },
    },
    {
      title: 'Digested, without a stomach',
      caption: 'Little bags of digestive juice empty into the bubble. The food breaks into tiny pieces that feed the whole cell.',
      duration: 10.3,
      camera: { pos: [2.2, 3.4, 4.6], target: [0.5, 0, 0] },
    },
    {
      title: 'A pump that stops it bursting',
      caption: 'Pond water keeps leaking in through the membrane. A pump, the contractile vacuole, collects the extra water and squirts it out.',
      duration: 12.6,
      camera: { pos: [-1.6, 3.2, 5.0], target: [-0.3, 0, 0.1] },
    },
    {
      title: 'One becomes two',
      caption: 'When it has grown big enough, it copies its DNA, and simply splits in two. No parents, no eggs: now there are two amoebas.',
      duration: 10.4,
      camera: { pos: [0, 4.0, 6.0], target: [0, -0.1, 0] },
    },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const C = kit.cell;
    ctx.look({ background: ['#7d949d', '#2b3c46'], ground: false, ao: false });
    const CLEAR = { light: 0xf2fafa, dark: 0x14252d };

    const body = C.blob({
      size: [6.6, 2.5, 5.2],
      detail: 0.072,
      material: C.dic(0x93abb0, { ...CLEAR, alpha: 0.15, relief: 0.95, bumps: 0.34, scale: 4.6, power: 2.1, edge: 0.95 }),
    });
    body.renderOrder = 5;
    ctx.add(body);

    // the machinery inside
    const inside = ctx.add(kit.group());
    const mkNucleus = () => {
      const n = kit.group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 48, 32), C.dic(0xb9abe6, { alpha: 0.34, relief: 0.8, bumps: 0.35, scale: 12, light: 0xf7f2ff, dark: 0x2a2148 }));
      const core = C.grains(90, { alpha: 0.7, relief: 0.7, color: 0x9a86d8, light: 0xefe6ff, dark: 0x33255f });
      const q = C.rng(3);
      C.fibonacci(90).forEach((v, i) => core.put(i, v.x * 0.27 * (0.75 + q() * 0.25), v.y * 0.27, v.z * 0.27 * (0.75 + q() * 0.25), 0.022 + q() * 0.014));
      core.done();
      ball.renderOrder = 1;
      n.add(ball, core);
      n.scale.y = 0.7;
      inside.add(n);
      return n;
    };
    const nucA = mkNucleus();
    const nucB = mkNucleus();

    // the jelly is packed with grains: most drift with the body, some stream out into the growing feet
    const NG = 4200, NS = 1600;
    const grains = C.grains(NG + NS, { alpha: 0.95, relief: 1, light: 0xffffff, dark: 0x0f1d23 });
    inside.add(grains);
    const r = C.rng(4);
    const tones = [0xa9bcbb, 0x93a9aa, 0xc2c7a8, 0xd9c88c, 0x8aa39c, 0x6f8a86];
    const size = () => 0.0085 + Math.pow(r(), 4) * 0.026;
    const grainSeeds = Array.from({ length: NG }, () => [(r() * 2 - 1) * 1.95, (r() * 2 - 1) * 0.44, (r() * 2 - 1) * 0.95, size(), r() * 6.28]);
    const streamSeeds = Array.from({ length: NS }, (_, i) => ({ pod: i % 8, u: r(), a: r() * 6.28, d: Math.sqrt(r()), s: size() }));
    for (let i = 0; i < NG + NS; i++) grains.tint(i, tones[Math.floor(r() * tones.length)]);

    // older food bubbles, always somewhere inside
    const oldFood = [[-0.55, 0.05, -0.5, 0.17], [0.15, -0.08, -0.62, 0.13], [-1.0, 0.02, 0.1, 0.12]].map(([x, y, z, s]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s, 32, 24), C.dic([0xa8863f, 0x7f8f3c, 0x9b7a45][Math.round(s * 100) % 3], { alpha: 0.5, relief: 0.85, bumps: 0.5, scale: 9, light: 0xfff3d0, dark: 0x2a1f0a }));
      m.renderOrder = 3;
      m.userData.home = [x, y, z];
      inside.add(m);
      return m;
    });

    // contractile vacuole: a clear bubble that fills and empties
    const pump = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), C.dic(0xa9d3e6, { alpha: 0.3, relief: 1, power: 2.6, light: 0x16303c, dark: 0xffffff })); // a bubble of water lights up on the opposite side
    pump.renderOrder = 4;
    inside.add(pump);
    const WATER = { color: 0x8fd4ff, alpha: 0.95, relief: 0.6, light: 0xffffff, dark: 0x1a5f8a };
    const squirt = C.grains(46, WATER);
    const squirtSeeds = Array.from({ length: 46 }, () => [r() - 0.5, r() - 0.5, r(), 0.6 + r() * 0.8]);
    const leak = C.grains(70, WATER);
    const leakSeeds = Array.from({ length: 70 }, () => {
      const a = r() * Math.PI * 2;
      return [a, (r() - 0.35) * 0.9, r(), 0.8 + r() * 0.5];
    });
    ctx.add(squirt, leak);

    // prey, its bubble, digestive juice, and what is left of it
    const prey = ctx.add(makePrey(ctx));
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), C.dic(0xc9d6b0, { alpha: 0.14, relief: 0.9, power: 2.6, light: 0x24331c, dark: 0xffffff }));
    bubble.renderOrder = 3;
    const juice = C.grains(26, { color: 0xe0664a, alpha: 0.95, relief: 0.6, light: 0xffd9cc, dark: 0x5a1408 });
    const juiceSeeds = C.fibonacci(26).map((v, i) => [v, (i % 7) / 7]);
    const crumbs = C.grains(150, { color: 0x86b84a, alpha: 0.95, relief: 0.6, light: 0xeaffc0, dark: 0x1f3a10 });
    const crumbSeeds = Array.from({ length: 150 }, () => [(r() - 0.5) * 0.9, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3, r(), r() * 6.28, r()]);
    ctx.add(bubble, juice, crumbs);

    const scent = C.grains(60, { color: 0xffe08a, alpha: 0.8, relief: 0.2, soft: 0.6 });
    const scentSeeds = Array.from({ length: 60 }, () => [r(), (r() - 0.5) * 1.2, (r() - 0.5) * 0.4]);
    ctx.add(scent);

    // pond water: a few sharp specks, and big soft out-of-focus ones nearer and farther away
    const NW = 110;
    const water = ctx.add(C.grains(NW, { alpha: 0.3, relief: 0.75, color: 0x8ea7ae, light: 0xe6f2f4, dark: 0x24363e }));
    const NB = 34;
    const blur = ctx.add(C.grains(NB, { alpha: 0.11, relief: 0.35, soft: 0.7, color: 0xb9cdd2 }));
    const waterSeeds = Array.from({ length: NW + NB }, () => [r(), r(), r(), r()]);

    // label anchors that ride on the living shape
    const at = {};
    for (const k of ['membrane', 'jelly', 'pod', 'pump', 'food']) at[k] = ctx.add(kit.group());
    const col = { steps: [PARTS] };
    ctx.label(at.membrane, 'Cell membrane: the skin', { ...col, offset: [-150, -70] });
    ctx.label(at.jelly, 'Cytoplasm: the jelly', { ...col, offset: [-190, 40] });
    ctx.label(nucA, 'Nucleus: the control room', { ...col, offset: [150, -130], color: '#b9a5ff' });
    ctx.label(at.pod, 'Pseudopod: a “false foot”', { ...col, offset: [110, 80] });
    ctx.label(at.food, 'Food vacuole: digesting a meal', { ...col, offset: [-40, -120], color: '#ffc48a' });
    ctx.label(at.pump, 'Contractile vacuole: the water pump', { steps: [PARTS, PUMP], offset: [-170, 40], color: '#9fdcff' });
    ctx.label(prey, 'Prey: another one-celled creature', { steps: [HUNT], offset: [90, -90], color: '#ffc48a' });
    ctx.label(bubble, 'Food vacuole', { steps: [DIGEST], offset: [150, -90], color: '#ffc48a' });

    return { warm: new THREE.Color(0xd98a5a), body, nucA, nucB, grains, grainSeeds, streamSeeds, oldFood, pump, squirt, squirtSeeds, leak, leakSeeds, prey, bubble, juice, juiceSeeds, crumbs, crumbSeeds, scent, scentSeeds, water, blur, waterSeeds, NG, at };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp, clamp } = kit;
    const time = f.time;
    const past = (i) => (f.step > i ? 1 : f.step < i ? 0 : f.t); // linear 0..1 through step i

    // ---- the state of the story
    const hunt = past(HUNT);
    const swallow = past(SWALLOW);
    const digest = past(DIGEST);
    const split = past(SPLIT);
    const calm = Math.max(smooth(0, 0.22, split), 0); // pulls its feet in before dividing
    const close = smooth(0.06, 0.8, swallow);
    const reach = smooth(0.45, 1, hunt) * (1 - smooth(0.25, 0.75, swallow));
    const gulp = smooth(0.05, 0.4, digest); // the bubble is carried inwards
    const px = lerp(2.2, 0.62, gulp);
    const pz = lerp(0, -0.12, gulp);
    const hole = f.step >= SWALLOW ? lerp(0.62, 0.3, smooth(0.25, 1, digest)) * (1 - smooth(0.0, 0.2, split)) * (f.step >= PUMP ? lerp(1, 0.75, past(PUMP)) : 1) : 0;

    // ---- the pseudopods: each grows at the front, stays planted while the body moves past, then melts away
    const pods = [];
    const feet = (1 - calm) * (1 - 0.35 * smooth(0, 0.3, swallow) * (1 - smooth(0.5, 1, digest)));
    const rnd = (n) => {
      const x = Math.sin(n * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let i = 0; i < 8; i++) {
      const P = 13;
      const c = time / P + i / 8 + 0.12;
      const n = Math.floor(c);
      const ph = c - n;
      const side = i % 2 ? 1 : -1;
      const a0 = side * lerp(0.08, 0.7, rnd(n * 8 + i));
      const a1 = side * lerp(2.0, 2.5, rnd(n * 8 + i + 50));
      const a = lerp(a0, a1, Math.pow(ph, 1.25));
      const len = smooth(0, 0.38, ph) * (1 - smooth(0.58, 1, ph)) * lerp(0.9, 1.75, rnd(n * 8 + i + 99)) * feet;
      pods.push({ a, len, bend: side * (0.25 + 0.3 * rnd(n + i * 7)) * (ph - 0.4) * 2 });
    }
    const tip = (p, k) => {
      const a = p.a + p.bend * k;
      const d = 0.55 + p.len * k;
      return [Math.cos(a) * d * 1.18, -0.06 - 0.1 * k, Math.sin(a) * d];
    };

    // ---- melt the body together
    const B = s.body;
    B.begin(0.26);
    const sep = smooth(0.3, 0.92, split) * 1.5;
    const R1 = lerp(1, 0.83, smooth(0.3, 0.9, split));
    const wob = (k) => Math.sin(time * 0.9 + k) * 0.05;
    if (split > 0.02) {
      const q = calm;
      B.ball(lerp(0.55, sep, q), 0, lerp(-0.08, 0, q), lerp(0.7, R1, q), lerp(FLAT, 0.8, q));
      B.ball(lerp(-0.6, -sep, q), 0, lerp(0.1, 0, q), lerp(0.7, R1, q), lerp(FLAT, 0.8, q));
      if (q < 1) B.ball(-1.3, -0.04, 0.05, 0.42 * (1 - q), FLAT);
      const neck = lerp(0.8, 0.0, smooth(0.35, 0.86, split));
      if (neck > 0.02) B.limb([-sep, 0, 0], [sep, 0, 0], neck, neck, 0.8);
      // after the split, both start to crawl again
      const again = smooth(0.88, 1, split);
      if (again > 0) for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.5 + sg * 0.6 + Math.sin(time * 0.35 + i) * 0.3;
        const L = (0.72 + 0.28 * Math.sin(time * 0.6 + i * 1.9 + sg)) * again;
        B.limb([sg * sep, 0, 0], [sg * sep + Math.cos(a) * (0.6 + L * 0.5), -0.08, Math.sin(a) * (0.6 + L * 0.6)], 0.34, 0.2, 0.8);
      }
    } else {
      B.ball(0.6, 0, -0.1 + wob(0), 0.68, FLAT);
      B.ball(-0.55, 0, 0.1 + wob(2), 0.7, FLAT);
      B.ball(0, 0.02, 0, 0.74, FLAT);
      B.ball(-1.25, -0.03, 0.08 + wob(4), 0.42, FLAT);
      // the wrinkled tail end
      for (let i = 0; i < 7; i++) B.ball(-1.5 - 0.13 * (i % 3) + wob(i) * 0.6, -0.05 + 0.1 * Math.sin(i * 2.1), 0.08 + 0.13 * (i - 3) * 0.8 + wob(i + 3) * 0.5, 0.15 + 0.03 * Math.sin(i * 1.7), 0.9);
    }
    for (const p of pods) {
      if (p.len < 0.03) continue;
      const a = tip(p, 0), b = tip(p, 0.55), c = tip(p, 1);
      B.limb([a[0] * 0.5, 0, a[2] * 0.5], b, 0.34, 0.24, FLAT + 0.1);
      B.limb(b, c, 0.24, 0.17, FLAT + 0.2);
    }
    if (reach > 0.01) {
      for (const sg of [-1, 1]) {
        B.limb([0.5, 0, sg * 0.3], [lerp(0.8, 1.6, reach), 0, sg * lerp(0.3, 0.86, reach)], 0.42, 0.34, 0.8);
        B.limb([lerp(0.8, 1.6, reach), 0, sg * lerp(0.3, 0.86, reach)], [lerp(0.8, 2.35, reach), 0, sg * lerp(0.3, 0.88, reach)], 0.34, 0.22, 0.8);
      }
    }
    if (close > 0.001 && gulp < 1) {
      const w = close * (1 - gulp);
      B.limb([0.6, 0, 0], [lerp(0.7, px - 0.45, close), 0, pz], 0.72, lerp(0.5, 0.74, w), 0.85);
      B.cup(px, 0, pz, lerp(0.92, 0.7, gulp), [1, 0.12, 0.1], close);
    }
    if (f.step >= DIGEST && hole > 0.02) B.ball(px, 0, pz, hole + 0.17, 0.96); // the body bulges around the bubble
    if (hole > 0.02) B.hole(px, 0, pz, hole);
    B.end();

    // ---- prey
    const come = 1 - Math.pow(1 - Math.min(hunt * 1.15, 1), 2);
    const preyOn = f.step >= HUNT && digest < 0.75;
    s.prey.visible = preyOn;
    if (preyOn) {
      const w = (1 - come) * 1 + 0.02;
      const jig = f.step === SWALLOW ? 0.045 * smooth(0.4, 0.8, swallow) : 0.015;
      s.prey.position.set(
        lerp(6.6, px, come) + Math.sin(time * 9) * jig,
        lerp(1.0, 0, come) + Math.sin(come * 9) * 0.35 * w + Math.cos(time * 7.3) * jig,
        lerp(-3.2, pz, come) + Math.sin(come * 7) * 0.6 * w,
      );
      // swims nose first (its nose is +X), rolling as it goes
      s.prey.rotation.set(time * 1.6 * (1 - swallow * 0.7), Math.PI + lerp(-0.45, 0.5, come) + Math.sin(time * 2.2) * 0.12, Math.sin(time * 1.7) * 0.1);
      s.prey.scale.setScalar(1 - 0.35 * smooth(0.25, 0.7, digest));
      s.prey.skin.fade.value = 1 - smooth(0.35, 0.72, digest);
      s.prey.algae.fade.value = 1 - smooth(0.4, 0.75, digest);
      s.prey.hair.material.opacity = 0.9 * (1 - smooth(0.05, 0.35, digest));
      s.prey.hair.beat(time, 2.6);
    }
    // the smell of it, drifting to the amoeba
    const sm = f.step === HUNT ? smooth(0.3, 0.5, hunt) * (1 - smooth(0.92, 1, hunt)) : 0;
    s.scentSeeds.forEach(([u0, z, y], i) => {
      const u = (u0 + time * 0.22) % 1;
      const X = s.prey.position.x, Z = s.prey.position.z, Y = s.prey.position.y;
      s.scent.put(i, lerp(X, 0.9, u), lerp(Y, 0, u) + y * u, lerp(Z, 0, u) + z * Math.sin(u * 3.1), 0.035 * sm * Math.sin(u * Math.PI));
    });
    s.scent.done();

    // its bubble, the digestive juice and the crumbs
    const bub = f.step > SWALLOW || (f.step === SWALLOW && swallow > 0.8) ? smooth(0.8, 0.95, f.step > SWALLOW ? 1 : swallow) : 0;
    s.bubble.visible = bub > 0.01 && hole > 0.03;
    s.bubble.position.set(px, 0, pz);
    s.bubble.scale.setScalar(Math.max(hole * 0.985, 0.001));
    s.bubble.material.fade.value = bub;
    s.bubble.material.tint.value.set(0xc9d6b0).lerp(s.warm, smooth(0.2, 0.5, digest));
    s.bubble.material.glow.value = 0.25 * smooth(0.2, 0.5, digest) * (1 - smooth(0.75, 1, digest));
    s.juiceSeeds.forEach(([v, d], i) => {
      const k = clamp((digest - 0.08 - d * 0.22) / 0.22);
      const far = lerp(1.25, hole * 0.98, smooth(0, 1, k));
      const on = f.step === DIGEST ? smooth(0, 0.1, digest - d * 0.1) * (1 - smooth(0.8, 1, k)) : 0;
      const x = px + v.x * far, y = v.y * far * 0.5, z = pz + v.z * far;
      s.juice.put(i, x, y, z, 0.055 * on * (B.distance(x, y, z) < 0.02 ? 1 : 0));
    });
    s.juice.done();
    const fall = smooth(0.35, 0.6, digest);
    const spread = smooth(0.55, 1, digest);
    s.crumbSeeds.forEach(([x, y, z, a, b, c], i) => {
      let X = px + x * lerp(0.9, 0.5, fall) + Math.sin(time + b) * 0.03;
      let Y = y, Z = pz + z;
      const go = smooth(a * 0.6, a * 0.6 + 0.4, spread);
      const ang = b, rad = 0.35 + a * 1.1;
      X = lerp(X, 0.0 + Math.cos(ang + time * 0.06) * rad * 1.3, go);
      Z = lerp(Z, Math.sin(ang + time * 0.06) * rad * 0.75, go);
      Y = lerp(Y, (c - 0.5) * 0.5, go);
      const inCell = B.distance(X, Y, Z) < -0.04 || go < 0.4;
      const on = f.step === DIGEST ? fall * (1 - 0.35 * go) : f.step === PUMP ? 0.65 * (1 - smooth(0, 0.4, f.t)) : 0;
      s.crumbs.put(i, X, Y, Z, inCell ? 0.03 * on * (0.6 + c * 0.7) : 0);
    });
    s.crumbs.done();

    // ---- nucleus (two of them once it divides)
    const apart = smooth(0.2, 0.75, split) * sep;
    const nz = lerp(-0.05, 0, calm);
    s.nucA.position.set(lerp(-0.28, 0, calm) + apart + 0.03 * Math.sin(time * 0.6), 0.06, nz);
    s.nucB.position.set(-apart, 0.06, 0);
    s.nucB.visible = split > 0.16;
    const stretch = smooth(0.12, 0.35, split) * (1 - smooth(0.4, 0.62, split));
    const half = lerp(1, 0.84, smooth(0.3, 0.6, split));
    for (const n of [s.nucA, s.nucB]) n.scale.set(half * (1 + stretch * 0.4), half * 0.78, half * (1 - stretch * 0.12));

    // ---- grains in the jelly, streaming into the growing feet (none reach the clear tips)
    const fadeIn = (d) => smooth(0.045, 0.11, -d);
    s.grainSeeds.forEach(([x, y, z, sz, q], i) => {
      const X = x + Math.sin(time * 0.35 + q) * 0.16, Y = y + Math.sin(time * 0.3 + q * 2) * 0.03, Z = z + Math.cos(time * 0.31 + q) * 0.1;
      s.grains.put(i, X, Y, Z, sz * fadeIn(B.distance(X, Y, Z)));
    });
    s.streamSeeds.forEach((q, i) => {
      const p = pods[q.pod];
      const u = (q.u + time * 0.07) % 1;
      const k = u * 0.86;
      let on = 0, X = 0, Y = 0, Z = 0;
      if (p.len > 0.12) {
        const [x, y, z] = tip(p, k);
        const w = lerp(0.26, 0.13, k) * q.d;
        X = x + Math.cos(q.a) * w;
        Y = y + Math.sin(q.a) * w * 0.8;
        Z = z + Math.sin(q.a * 1.7) * w;
        on = Math.min(Math.sin(u * Math.PI) * 3, 1) * fadeIn(B.distance(X, Y, Z));
      }
      s.grains.put(s.NG + i, X, Y, Z, q.s * on);
    });
    s.grains.done();

    s.oldFood.forEach((m, i) => {
      const [x, y, z] = m.userData.home;
      m.position.set(x + Math.sin(time * 0.3 + i * 2) * 0.06, y, z + Math.cos(time * 0.27 + i) * 0.05);
      m.visible = split < 0.2;
      m.scale.setScalar(Math.max(1 - smooth(0.02, 0.2, split), 0.001));
    });

    // ---- the pump: fills slowly, empties in a snap
    const cyc = (time / 6.5) % 1;
    const full = cyc < 0.82 ? smooth(0, 0.82, cyc) : 1 - smooth(0.82, 0.9, cyc);
    const focus = f.visible([PUMP]);
    const pumpR = lerp(0.12, lerp(0.3, 0.4, focus), full) * (1 - smooth(0.0, 0.15, split));
    const pPos = [-0.82, 0.12, 0.52];
    s.pump.position.set(...pPos);
    s.pump.scale.setScalar(Math.max(pumpR, 0.001));
    const gush = cyc > 0.82 ? (cyc - 0.82) / 0.18 : -1;
    s.squirtSeeds.forEach(([a, b, d, v], i) => {
      const k = gush < 0 ? 0 : clamp((gush - d * 0.25) / 0.75);
      const L = 1.5 * v * (1 - Math.pow(1 - k, 2));
      s.squirt.put(i, pPos[0] - 0.25 - L * 0.55 + a * L * 0.35, pPos[1] + 0.12 + L * 0.28 + b * L * 0.3, pPos[2] + 0.22 + L * 0.72 + a * L * 0.25, 0.036 * focus * (k > 0 && k < 1 ? 1 - k * k : 0));
    });
    s.squirt.done();
    s.leakSeeds.forEach(([a, y, u0, d], i) => {
      const u = (u0 + time * 0.13) % 1;
      const rr = lerp(2.5 * d, 0.15, u);
      const toPump = smooth(0.55, 1, u);
      const X = lerp(Math.cos(a) * rr * 1.15, pPos[0], toPump), Z = lerp(Math.sin(a) * rr * 0.8, pPos[2], toPump), Y = lerp(y * (1 - u * 0.7), pPos[1], toPump);
      s.leak.put(i, X, Y, Z, 0.03 * focus * smooth(0, 0.15, u) * (1 - smooth(0.9, 1, u)));
    });
    s.leak.done();

    // ---- label anchors
    const best = pods.reduce((a, p) => (Math.cos(p.a - 0.5) * p.len > Math.cos(a.a - 0.5) * a.len ? p : a), pods[0]);
    s.at.pod.position.set(...tip(best, 1.05));
    s.at.membrane.position.set(-0.75, 0.5, -0.55);
    s.at.jelly.position.set(-1.05, 0.25, 0.0);
    s.at.pump.position.set(...pPos);
    s.at.food.position.copy(s.oldFood[1].position);

    const mod = (x) => x - Math.floor(x);
    const go = -0.24 * time; // the camera follows the amoeba, so the water slides past
    s.waterSeeds.forEach(([x, y, z, q], i) => {
      const near = i >= 110;
      const X = (mod(x + go / 16) - 0.5) * 16, Y = (y - 0.5) * 7 + Math.sin(time * 0.3 + q * 6) * 0.1, Z = (z - 0.5) * 12;
      const edge = Math.min(0.5 - Math.abs(X / 16), 0.5 - Math.abs(Z / 12)) * 8;
      const k = Math.min(Math.max(edge, 0), 1);
      if (near) s.blur.put(i - 110, X, Y - 1.5, Z - 1, k * (0.12 + q * q * 0.3));
      else s.water.put(i, X, Y * 0.6 - 0.8, Z, k * (0.012 + q * q * 0.035));
    });
    s.water.done();
    s.blur.done();

    // ---- numbers
    if (f.params.tech) {
      const h = ctx.hud;
      h.clear();
      if (f.step <= PARTS) {
        h.value('a', 'Length', '250–750', 'µm');
        h.value('b', 'Crawling speed', '2–5', 'µm/s');
        h.note('c', 'Amoeba proteus: a eukaryote (it has a nucleus)');
      } else if (f.step <= DIGEST) {
        h.note('a', 'Swallowing = phagocytosis');
        h.value('b', 'Enzymes work at', 'pH 5', '');
        h.note('c', 'Lysosomes fuse with the food vacuole');
      } else if (f.step === PUMP) {
        h.note('a', 'Water enters by osmosis: the cytoplasm is saltier than the pond');
        h.value('b', 'One pump cycle', '1–5', 'min');
      } else {
        h.note('a', 'Binary fission: mitosis, then the cell pinches in two');
        h.value('b', 'Number after n divisions', '2ⁿ', '');
      }
    } else ctx.hud.clear();
  },
};
