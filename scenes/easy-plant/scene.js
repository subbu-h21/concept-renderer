// School version: the plant cell, its three special parts, how it makes food, why plants wilt, and a quiz.

const [MEET, WALL, COOK, TANK, WILT, QUIZ, ANSWER] = [0, 1, 2, 3, 4, 5, 6];
const CAM = { pos: [0, 0.7, 12.2], target: [0, -0.62, 0] };

export default {
  title: 'Plant cell: meet the parts',
  kind: '3d',
  params: {
    water: { label: 'Water for the plant', min: 0, max: 100, value: 100, step: 1, unit: '%' },
    hs: { label: 'High school: more detail', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'This is a plant cell', caption: 'It is shaped like a box. Let us look at its three special parts.', duration: 7.2, camera: CAM },
    { title: 'Cell wall: the strong box', caption: 'A stiff wall goes all the way round. It holds the plant up.', duration: 8.3 },
    { title: 'Chloroplasts: the kitchen', caption: 'They use sunlight, water and air to make food. They also give us oxygen!', duration: 15.8 },
    { title: 'Vacuole: the water tank', caption: 'The big blue bag in the middle stores water.', duration: 6.6 },
    { title: 'Why do plants droop?', caption: 'No water: the tank shrinks and the plant droops. Give it water, and it stands up again.', duration: 11.6 },
    { title: 'Quiz time!', caption: 'Can you name these parts?', duration: 2.9 },
    { title: 'Did you get them all?', caption: 'Cell wall, chloroplast, vacuole and nucleus.', duration: 7.3 },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const E = kit.easy;
    ctx.look({ background: ['#f1faea', '#bfe0bd'], ground: false, classroom: true, light: 0.85 });
    const cell = ctx.add(E.plantCell({ width: 5.4, height: 4.0 }));
    const sun = ctx.add(E.sun(0.62));
    const pot = ctx.add(E.pottedPlant());
    ctx.add(new THREE.Mesh(new THREE.BoxGeometry(10, 5, 1), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0, depthWrite: false })));

    const balls = (n, c, r, o) => Array.from({ length: n }, () => ctx.add(E.ball(r, E.clay(c, o))));
    const light = balls(10, 0xffd23d, 0.1);
    for (const b of light) b.material.glow.value = 1;
    const water = balls(8, 0x3fa9f5, 0.11);
    const air = balls(8, 0x9aa7b2, 0.11);
    const oxy = balls(8, 0x8fd8ff, 0.13, { see: 0.75 });
    const sugar = Array.from({ length: 6 }, () => ctx.add(kit.box([0.2, 0.2, 0.2], { radius: 0.03, material: E.clay(0xffffff) })));
    const drops = balls(10, 0x3fa9f5, 0.1);

    const pt = (x, y, z, parent = cell) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    const c = E.colors;
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');
    const at = { wall: pt(cell.W / 2 - 0.12, cell.H * 0.28, 0.5), chl: cell.chloro.children[1], vac: pt(0.4, -0.1, 0.35, cell.vacuole), nuc: pt(0, 0.1, 0.5, cell.nucleus) };
    const names = [
      [at.wall, '🧱', 'Cell wall', 'the strong box', [80, -70], c.wall, WALL],
      [at.chl, '☀️', 'Chloroplasts', 'the kitchen', [-60, 120], c.chloroplast, -1],
      [at.vac, '💧', 'Vacuole', 'the water tank', [260, 60], c.vacuole, TANK],
      [at.nuc, '🧠', 'Nucleus', 'the boss', [-150, -70], c.nucleus, -1],
    ];
    names.forEach(([a, icon, n, job, off, col, st], i) => {
      if (st >= 0) ctx.label(a, `${icon} ${n}: ${job}`, { steps: [st], offset: off, color: hex(col) });
      ctx.label(a, `${i + 1}  ?`, { steps: [QUIZ], offset: off, color: hex(col) });
      ctx.label(a, `${i + 1}  ${n}`, { steps: [ANSWER], offset: off, color: hex(col) });
    });
    const free = (x, y) => pt(x, y, 0, ctx.add(kit.group()));
    const ins = [
      ctx.label(free(-4.5, 1.15), '☀️ Sunlight', { steps: [COOK], offset: [0, 0], color: '#f5b301' }),
      ctx.label(free(-4.9, -1.2), '💧 Water', { steps: [COOK], offset: [0, 0], color: '#3fa9f5' }),
      ctx.label(free(-5.3, 0.1), '💨 Carbon dioxide', { steps: [COOK], offset: [0, 0], color: '#8a97a3' }),
    ];
    const outs = [
      ctx.label(free(3.7, 0.75), '🫧 Oxygen for us', { steps: [COOK], offset: [0, 0], color: '#3fb6e8' }),
      ctx.label(free(3.7, -1.35), '🍬 Food (sugar)', { steps: [COOK], offset: [0, 0], color: '#e08a3c' }),
    ];
    return { cell, sun, pot, light, water, air, oxy, sugar, drops, ins, outs };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const E = kit.easy;
    const { smooth, lerp } = kit;
    const time = f.time;
    const { cell } = s;

    // ---- water: 1 = full, 0 = dry
    let wet = 1;
    if (f.step === WILT) wet = (f.t < 1 ? Math.min(1 - smooth(0.12, 0.45, f.t) + smooth(0.62, 0.9, f.t), 1) : 1) * (f.params.water / 100);
    const dry = 1 - wet;

    const left = f.step === WILT ? smooth(0, 0.1, f.t) : f.step === QUIZ ? 1 - smooth(0, 0.3, f.t) : 0;
    const right = f.visible([COOK]);
    cell.position.set(lerp(0, -2.2, left) + right * 0.35, 0.2, 0);
    cell.scale.setScalar(lerp(1, 0.86, Math.max(left, right)));
    cell.vac.scale.set(lerp(1, 0.5, dry), lerp(1, 0.45, dry), lerp(1, 0.6, dry));
    cell.membrane.scale.set(lerp(1, 0.9, dry), lerp(1, 0.88, dry), 1);
    cell.chloro.scale.set(lerp(1, 0.88, dry), lerp(1, 0.85, dry), 1);

    s.pot.visible = left > 0.02;
    s.pot.position.set(3.6, -1.0, 0);
    s.pot.scale.setScalar(Math.max(left, 0.001) * 1.15);
    s.pot.rotation.y = 0.3;
    s.pot.droop(dry);

    // ---- what we are talking about stands out
    const on = { [WALL]: [cell.wall], [COOK]: [cell.chloro], [TANK]: [cell.vacuole], [WILT]: [cell.vacuole] }[f.step];
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    E.spotlight(cell.basic, on ?? cell.basic, on ? f.visible([WALL, COOK, TANK, WILT]) * (f.step === WILT ? 0.45 : 1) : 0, pulse);
    const jump = (st) => (f.step === st ? 1 + 0.12 * Math.sin(Math.min(f.t * 5, 1) * Math.PI) : 1);
    cell.wall.scale.setScalar(1 + (jump(WALL) - 1) * 0.5);
    cell.vacuole.scale.setScalar(jump(TANK));
    for (const c of cell.chloro.children) c.scale.setScalar(jump(COOK));

    // ---- cooking: light, water and air go in … food and oxygen come out
    const cook = f.visible([COOK]);
    const inn = f.step === COOK ? smooth(0.06, 0.14, f.t) : 0;
    const out = f.step === COOK ? smooth(0.5, 0.58, f.t) : 0;
    s.sun.visible = cook > 0.01;
    s.sun.position.set(-4.6, 2.05, 0);
    s.sun.scale.setScalar(Math.max(cook, 0.001));
    s.sun.spin(time);
    s.ins.forEach((l, i) => (l.opacity = f.step === COOK ? smooth(0.06 + i * 0.1, 0.12 + i * 0.1, f.t) : 1));
    s.outs.forEach((l, i) => (l.opacity = f.step === COOK ? smooth(0.5 + i * 0.12, 0.56 + i * 0.12, f.t) : 1));
    const run = (list, from, to, k, speed = 0.3, wob = 0.12) =>
      list.forEach((b, i) => {
        const u = (time * speed + i / list.length) % 1;
        b.position.set(lerp(from[0], to[0], u), lerp(from[1], to[1], u) + Math.sin(i * 2.4 + time * 2) * wob, 0.6);
        b.scale.setScalar(Math.max(k * Math.min(u * 6, (1 - u) * 6, 1), 0.001));
        b.visible = k > 0.01;
      });
    run(s.light, [-4.0, 1.8], [-0.9, 0.2], inn);
    run(s.water, [-3.6, -1.2], [-0.8, -0.9], inn);
    run(s.air, [-3.0, 0.1], [-0.9, -0.2], inn);
    run(s.oxy, [1.4, 0.4], [5.4, 1.3], out, 0.25, 0.15);
    run(s.sugar, [1.4, -0.9], [5.2, -1.0], out, 0.2, 0.05);
    for (const b of s.sugar) b.rotation.set(time, time * 0.7, 0);
    // ---- watering
    const pour = f.step === WILT && f.t < 1 ? smooth(0.58, 0.64, f.t) * (1 - smooth(0.86, 0.92, f.t)) : 0;
    s.drops.forEach((b, i) => {
      const u = (time * 0.9 + i / 10) % 1;
      b.visible = pour > 0.01;
      b.position.set(3.3 + ((i * 7) % 10) * 0.06, lerp(2.6, -0.8, u * u), 0.5);
      b.scale.setScalar(Math.max(pour, 0.001));
    });

    const h = ctx.hud;
    h.clear();
    if (f.step === WILT) h.value('w', '💧 Water', Math.round(wet * 100), '%', 0);
    if (f.params.hs) {
      if (f.step === COOK) {
        h.note('a', 'Photosynthesis');
        h.math('b', '6CO_2 + 6H_2O \\to C_6H_{12}O_6 + 6O_2');
      } else if (f.step === WILT) h.note('a', 'The push of water on the wall is called turgor');
      else if (f.step === WALL) h.note('a', 'Made of cellulose');
      else if (f.step === TANK) h.note('a', 'The vacuole can fill 90% of the cell');
    }
  },
};
