// School version: the parts of an animal cell, one at a time, a quiz, then plant cell against animal cell.

const [MEET, SKIN, JELLY, NUC, MITO, QUIZ, ANSWER, SAME, DIFF] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const CAM = { pos: [0, 0.7, 12.2], target: [0, -0.62, 0] };

export default {
  title: 'Animal cell: meet the parts',
  kind: '3d',
  params: {
    hs: { label: 'High school: show more parts', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'This is one of your cells', caption: 'It is cut in half, so you can see inside.', duration: 7.9, camera: CAM },
    { title: 'Cell membrane: the skin', caption: 'It holds the cell together. It lets food in, and lets waste out.', duration: 9.4 },
    { title: 'Cytoplasm: the jelly', caption: 'The cell is full of soft jelly. All the parts sit in it.', duration: 7.0 },
    { title: 'Nucleus: the boss', caption: 'The nucleus tells every part of the cell what to do.', duration: 7.5 },
    { title: 'Mitochondria: the power house', caption: 'They turn food into energy, so the cell can work.', duration: 8.3 },
    { title: 'Quiz time!', caption: 'Can you name these four parts?', duration: 2.9 },
    { title: 'Did you get them all?', caption: 'Membrane, cytoplasm, nucleus and mitochondria.', duration: 8.7 },
    { title: 'Animal cell and plant cell', caption: 'Both have a membrane, jelly, a nucleus and mitochondria.', duration: 11.0 },
    { title: 'Only plants have these three', caption: 'A strong wall, green chloroplasts, and one big water tank.', duration: 10.2 },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const E = kit.easy;
    ctx.look({ background: ['#eaf6fd', '#b5d9ee'], ground: false, classroom: true, light: 0.85 });

    const cell = E.animalCell();
    const plant = E.plantCell({ width: 4.9, height: 3.7 });
    ctx.add(cell, plant);
    // a fixed frame for the camera limits
    const box = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 1), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    ctx.add(box);

    const balls = (n, c, r) => Array.from({ length: n }, () => ctx.add(E.ball(r, E.clay(c))));
    const food = balls(4, 0x43a047, 0.13);
    const waste = balls(4, 0x8a97a3, 0.13);
    const orders = balls(8, 0xffd34d, 0.09);
    const energy = balls(16, 0xffe14d, 0.075);
    for (const b of [...orders, ...energy]) b.material.glow.value = 0.8;

    const pt = (x, y, z, parent = cell) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    const R = cell.R;
    const c = E.colors;
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');
    const A = { skin: pt(R * 0.8, R * 0.62, 0.1), jelly: pt(-R * 0.1, -R * 0.56, 0.25), nuc: pt(0, 0.1, 0.7, cell.nucleus), mito: pt(0, 0, 0.25, cell.mito.children[0]) };
    const names = [
      [A.skin, 'Cell membrane', '🚪', 'the skin', [110, -60], c.membrane, SKIN],
      [A.jelly, 'Cytoplasm', '🍮', 'the jelly', [-210, 90], 0xf0a860, JELLY],
      [A.nuc, 'Nucleus', '🧠', 'the boss', [-250, -90], c.nucleus, NUC],
      [A.mito, 'Mitochondria', '⚡', 'the power house', [150, 70], c.mitochondria, MITO],
    ];
    names.forEach(([at, name, icon, job, off, col, st], i) => {
      ctx.label(at, `${icon} ${name}: ${job}`, { steps: [st], offset: off, color: hex(col) });
      ctx.label(at, `${i + 1}  ?`, { steps: [QUIZ], offset: off.map((v) => v * 0.8), color: hex(col) });
      ctx.label(at, `${i + 1}  ${name}`, { steps: [ANSWER], offset: off.map((v) => v * 0.8), color: hex(col) });
    });
    const more = [
      ctx.label(pt(1.25, 0.25, 0.2, cell.er), 'ER: the factory', { steps: [MEET, ANSWER], offset: [230, -150], color: hex(c.er) }),
      ctx.label(cell.golgi, 'Golgi body: the post office', { steps: [MEET, ANSWER], offset: [150, 20], color: hex(c.golgi) }),
      ctx.label(cell.lysosomes, 'Lysosomes: the cleaners', { steps: [MEET, ANSWER], offset: [-190, 60], color: hex(c.lysosome) }),
      ctx.label(pt(0.9, -0.55, 0.3, cell.er), 'Ribosomes: protein makers', { steps: [MEET, ANSWER], offset: [260, 120], color: hex(c.ribosome) }),
    ];

    ctx.label(pt(0, R + 0.35, 0), 'Animal cell', { steps: [SAME, DIFF], offset: [0, -10], color: hex(c.membrane) });
    ctx.label(pt(0, plant.H / 2 + 0.2, 0, plant), 'Plant cell', { steps: [SAME, DIFF], offset: [0, -20], color: hex(c.wall) });
    ctx.label(pt(plant.W / 2 - 0.1, -plant.H * 0.36, 0.3, plant), '🧱 Cell wall', { steps: [DIFF], offset: [20, 110], color: hex(c.wall) });
    ctx.label(plant.chloro.children[1], '☀️ Chloroplasts', { steps: [DIFF], offset: [-60, 120], color: hex(c.chloroplast) });
    ctx.label(pt(0, 0.2, 0.3, plant.vacuole), '💧 Vacuole', { steps: [DIFF], offset: [-250, -100], color: hex(c.vacuole) });

    return { cell, plant, food, waste, orders, energy, more, R, V: new THREE.Vector3(), W: new THREE.Vector3() };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const E = kit.easy;
    const { smooth, lerp } = kit;
    const time = f.time;
    const { cell, plant, R } = s;
    const hs = f.params.hs;

    // ---- one cell in the middle, then two side by side
    const side = f.step >= SAME ? (f.step === SAME ? smooth(0, 0.25, f.t) : 1) : 0;
    cell.position.set(lerp(0, -2.75, side), 0.25, 0);
    cell.scale.setScalar(lerp(1, 0.78, side) * (1 + Math.sin(time * 1.6) * 0.008));
    plant.visible = side > 0.01;
    plant.position.set(lerp(9, 2.65, side), 0.25, 0);
    plant.scale.setScalar(0.82);
    for (const p of cell.extra) p.visible = hs > 0.5 && f.step < SAME;
    for (const l of s.more) l.opacity = hs;

    // ---- the part we are talking about stands out
    const focus = f.visible([SKIN, JELLY, NUC, MITO]);
    const on = { [SKIN]: [cell.membrane], [JELLY]: [cell.jelly], [NUC]: [cell.nucleus], [MITO]: [cell.mito] }[f.step] ?? [];
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    E.spotlight([...cell.basic, ...cell.extra], on.length ? on : cell.basic, on.length ? focus : 0, pulse);
    const bounce = (st) => 1 + 0.1 * f.visible([st]) * (f.step === st ? Math.sin(Math.min(f.t * 6, 1) * Math.PI) : 0);
    cell.nucleus.scale.setScalar(bounce(NUC));
    cell.membrane.scale.setScalar(1 + 0.04 * (bounce(SKIN) - 1) * 10);
    for (const m of cell.mito.children) m.scale.setScalar(bounce(MITO) * (f.step === MITO ? 1 + 0.04 * Math.sin(time * 9) : 1));

    // ---- food in, waste out through the skin
    const gate = f.visible([SKIN]);
    s.food.forEach((b, i) => {
      const a = [2.6, 3.3, 0.55, -0.4][i];
      const u = (time * 0.22 + i / 4) % 1;
      const d = lerp(R + 1.5, R * 0.62, smooth(0.1, 0.9, u));
      b.position.set(cell.position.x + Math.cos(a) * d, cell.position.y + Math.sin(a) * d, 0.35);
      b.scale.setScalar(Math.max(gate * Math.min(u * 6, (1 - u) * 6, 1), 0.001));
    });
    s.waste.forEach((b, i) => {
      const a = [2.95, 3.75, 0.1, -0.75][i];
      const u = (time * 0.22 + i / 4 + 0.5) % 1;
      const d = lerp(R * 0.66, R + 1.4, smooth(0.1, 0.9, u));
      b.position.set(cell.position.x + Math.cos(a) * d, cell.position.y + Math.sin(a) * d, 0.35);
      b.scale.setScalar(Math.max(gate * Math.min(u * 6, (1 - u) * 6, 1), 0.001));
    });

    // ---- the boss sends out orders
    const boss = f.visible([NUC]);
    s.orders.forEach((b, i) => {
      const m = cell.mito.children[i % 4];
      const u = (time * 0.35 + i / 8) % 1;
      s.V.copy(cell.nucleus.position).lerp(m.position, smooth(0.1, 1, u));
      b.position.copy(cell.position).add(s.V);
      b.position.z = 0.75 + Math.sin(u * Math.PI) * 0.5;
      b.scale.setScalar(Math.max(boss * Math.min(u * 5, (1 - u) * 5, 1), 0.001));
    });

    // ---- energy
    const power = f.visible([MITO]);
    s.energy.forEach((b, i) => {
      const m = cell.mito.children[i % 4];
      const u = (time * 0.45 + i / 16) % 1;
      const a = i * 2.4;
      b.position.set(cell.position.x + m.position.x + Math.cos(a) * u * 0.8, cell.position.y + m.position.y + Math.sin(a) * u * 0.8, 0.7 + u * 0.4);
      b.scale.setScalar(Math.max(power * Math.min(u * 6, (1 - u) * 3, 1), 0.001));
    });

    // ---- same, then different
    if (plant.visible) {
      const d = f.step === DIFF ? 1 : 0;
      const only = [plant.wall, plant.chloro, plant.vacuole];
      E.spotlight(plant.basic, d ? only : plant.basic, d ? focusIn(f.t) : 0, pulse);
      if (d) E.spotlight(cell.basic, [], focusIn(f.t) * 0.6);
    }
    function focusIn(t) {
      return smooth(0, 0.12, t);
    }
  },
};
