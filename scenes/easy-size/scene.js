// School version of "how small is a cell": bricks and cells, then one ruler that everything is measured against.
// Every cell lies inside ONE millimetre of that ruler at its true size. We zoom in to meet them, with a counter that
// says how far, and zoom all the way back out so they vanish. (No "as big as a ball or a car" comparisons: pupils
// remembered the car and forgot the pretending, and thought amoebas were huge.)

const [BRICK, RULER, AMOEBA, BLOOD, TINY, OUT] = [0, 1, 2, 3, 4, 5];
const CAM = { pos: [0, 0.7, 12.2], target: [0, -0.62, 0] };

// What each step ends up looking at: [x, y on the ruler in cm, zoom], and when in the step the camera moves.
const START = [0, 0, 1];
const VIEWS = { [RULER]: [0, 1.0, 70], [AMOEBA]: [0, 0.984, 70], [BLOOD]: [0, 1.0016, 600], [TINY]: [0.0016, 1.0034, 3000], [OUT]: [0.3, 0.55, 1.25] };
const MOVE = { [RULER]: [0.16, 0.5], [AMOEBA]: [0, 0.14], [BLOOD]: [0.14, 0.36], [TINY]: [0.04, 0.42], [OUT]: [0.1, 0.5] };
const MID = -0.0014; // middle of the gap between the two lines we zoom into
const UM = 0.0001; // one micrometre, in ruler units (cm)

export default {
  title: 'How small is a cell?',
  kind: '3d',
  params: {
    hs: { label: 'High school: real sizes', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'Everything alive is made of cells', caption: 'A wall is made of bricks. You are made of cells!', duration: 11.1, camera: CAM },
    { title: 'How small is a cell?', caption: 'Look at one millimetre on your ruler. About 20 skin cells fit in that tiny gap!', duration: 13.5 },
    { title: 'The amoeba: big for a cell', caption: 'An amoeba is one of the bigger cells. But even the amoeba is smaller than one millimetre: just a tiny speck!', duration: 12.9 },
    { title: 'Blood cells: much smaller', caption: 'Zoom in again. More than a hundred red blood cells would fit in one millimetre.', duration: 12.6 },
    { title: 'Bacteria: the smallest', caption: 'Bacteria are smaller still. Five hundred of them, in a row, would fit in one millimetre.', duration: 8.7 },
    { title: 'Too small to see', caption: 'Zoom back out, and they vanish. That is why we need a microscope!', duration: 11.8 },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const E = kit.easy;
    ctx.look({ background: ['#fffbe9', '#f7dfa0'], ground: false, classroom: true, light: 0.85 });
    ctx.add(new THREE.Mesh(new THREE.BoxGeometry(10, 5, 1), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0, depthWrite: false })));
    const r = kit.cell.rng(5);

    // ---- a wall of bricks, and a patch of skin
    const wall = ctx.add(kit.group());
    const bM = [0xc8553d, 0xb94a35, 0xd4654b].map((c) => E.clay(c));
    const bricks = [];
    for (let row = 0; row < 6; row++) for (let col = 0; col < 4; col++) {
      const x = (col - 1.5) * 1.08 + (row % 2 ? 0.27 : -0.27), y = (row - 2.5) * 0.56;
      const b = kit.box([1.0, 0.48, 0.5], { radius: 0.06, material: bM[(row * 3 + col * 2) % 3] });
      b.userData.home = [x, y];
      bricks.push(b);
      wall.add(b);
    }
    const skin = ctx.add(kit.group());
    const cM = [0xffb3a0, 0xffa48f, 0xffc0ae].map((c) => E.clay(c)), nM = E.clay(E.colors.nucleus);
    const cells = [];
    const hex = new THREE.Shape();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      hex[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.5, Math.sin(a) * 0.5);
    }
    const hg = new THREE.ExtrudeGeometry(hex, { depth: 0.3, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.12, bevelSegments: 6, curveSegments: 4 });
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const x = (col - 1.5) * 1.05 + (row % 2 ? 0.26 : -0.26), y = (row - 1.5) * 0.92;
      const g = kit.group(E.mesh(hg, cM[(row + col * 2) % 3]));
      g.add(E.ball(0.2, nM, (r() - 0.5) * 0.15, (r() - 0.5) * 0.15, 0.42));
      g.userData.home = [x, y];
      cells.push(g);
      skin.add(g);
    }

    // ---- a ruler (1 unit = 1 cm); the story zooms into the gap between two millimetre lines
    const ruler = ctx.add(kit.group());
    const body = E.plate(16, 2.4, 0.15, 0.25, E.clay(0xb5dcf2));
    ruler.add(body);
    const ink = E.clay(0x2a3947);
    const tickG = new THREE.BoxGeometry(1, 1, 1);
    for (let i = -70; i <= 70; i++) {
      const L = i % 10 === 0 ? 0.8 : i % 5 === 0 ? 0.58 : 0.4;
      // (printed flat on the ruler: a raised line would stand like a wall when we zoom in, and hide the cells)
      const t = E.mesh(tickG, ink, i * 0.1 + 0.05, 1.2 - L / 2, 0.165);
      t.scale.set(i % 10 === 0 ? 0.014 : 0.0085, L, 0.002);
      t.castShadow = false;
      ruler.add(t);
    }
    // 20 skin cells, 44 µm each, from line to line
    const row = Array.from({ length: 20 }, (_, i) => {
      const g = kit.group();
      const c = E.ball(22 * UM, cM[i % 3]);
      c.scale.z = 0.7;
      g.add(c, E.ball(9 * UM, nM, 0, 0, 13 * UM));
      g.position.set(MID + (i - 9.5) * 44.2 * UM, 1.0, 0.165 + 16 * UM);
      ruler.add(g);
      return g;
    });

    // ---- the other cells, all at true size on the same ruler
    const put = (g, um, size, x, y, z = 0) => {
      g.scale.setScalar((um * UM) / size);
      g.position.set(x, y, 0.165 + z);
      const holder = kit.group(g);
      ruler.add(holder);
      return holder;
    };
    const amM = E.clay(0xf28a4e, { see: 0.5, rough: 0.3 });
    const am = kit.cell.blob({ size: [4.4, 2.8, 1.8], detail: 0.06, material: amM });
    am.begin(0.3).ball(0.1, 0, 0, 0.72).ball(-0.5, 0, 0, 0.6);
    for (const [a, l] of [[0.25, 1.75], [1.1, 1.05], [2.2, 1.1], [3.1, 1.6], [4.0, 1.1], [5.2, 1.1]]) am.limb([0, 0, 0], [Math.cos(a) * l, Math.sin(a) * l * 0.85, 0], 0.36, 0.2);
    am.end();
    const an = E.nucleus(0.3);
    an.position.set(-0.2, 0, 0.2);
    const ag = kit.group(am, an);
    const amoeba = put(ag, 700, 3.7, MID, 0.9695, 0.012);

    const wm = E.clay(0xf2f4f7);
    const wg = kit.group(E.ball(0.33, wm));
    for (const v of kit.cell.fibonacci(22)) wg.add(E.ball(0.085, wm, v.x * 0.29, v.y * 0.29, v.z * 0.29));
    const white = put(wg, 12, 0.75, -0.0012, 1.0035, 0.0008);
    const red = put(kit.group(kit.cell.redCell(1, E.clay(0xd92d2d))), 8, 2, 0.0011, 1.0034, 0.0006);
    const rc = red.children[0].children[0];
    rc.rotation.x = 1.0;

    const bugM = E.clay(E.colors.bacterium);
    const germs = kit.group();
    ruler.add(germs);
    for (const [x, y, a] of [[0.0020, 1.0037, 0.4], [0.00225, 1.0032, -0.3], [0.0019, 1.00275, 0.9], [0.0025, 1.0036, 1.3], [0.00255, 1.0027, -0.8]]) {
      const b = kit.group(E.mesh(new THREE.CapsuleGeometry(0.22, 0.56, 10, 24).rotateZ(Math.PI / 2), bugM));
      b.scale.setScalar(2 * UM);
      b.position.set(x, y, 0.165 + 2 * UM);
      b.rotation.z = a;
      germs.add(b);
    }

    // ---- for the last step: a ring round the speck, and a pencil so you can tell how big the ruler is
    const ring = E.mesh(new THREE.TorusGeometry(0.13, 0.014, 16, 64), E.clay(0xe8590c), MID, 0.9695, 0.18);
    ruler.add(ring);
    const pencil = kit.group();
    const along = (g) => g.rotateZ(-Math.PI / 2); // cylinders and cones lie along +X
    const wood = E.mesh(along(new THREE.CylinderGeometry(0.11, 0.34, 1.0, 40)).rotateY(Math.PI).translate(0.8, 0, 0), E.clay(0xf1d3a4));
    const lead = E.mesh(along(new THREE.CylinderGeometry(0.012, 0.11, 0.3, 32)).rotateY(Math.PI).translate(0.15, 0, 0), E.clay(0x3a3f47));
    const shaft = E.mesh(along(new THREE.CylinderGeometry(0.36, 0.36, 8, 6)).translate(5.3, 0, 0), E.clay(0x2f9e44));
    pencil.add(wood, lead, shaft);
    pencil.rotation.y = -0.2; // resting on its point
    const pencilAt = kit.group(pencil);
    pencilAt.rotation.z = -0.5;
    ruler.add(pencilAt);
    ruler.userData.ignoreBounds = true;

    const pt = (x, y, z, parent = ctx.add(kit.group())) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    ctx.label(pt(-3.2, 2.45, 0), '🧱 Bricks make a wall', { steps: [BRICK], offset: [-60, -20], color: '#c8553d' });
    ctx.label(pt(2.0, 2.45, 0), '🧍 Cells make you', { steps: [BRICK], offset: [0, -20], color: '#ff8f7a' });
    const on = (x, y) => pt(x, y, 0.167, ruler);
    const tag = (target, text, real, steps, offset, color) => ({ l: ctx.label(target, text, { steps, offset, color }), text, real });
    const tags = {
      mm: tag(on(0, 1.022), '📏 Just 1 millimetre', '📏 1 mm = 1,000 µm', [RULER], [-100, -30], '#e8590c'),
      count: tag(on(-0.02, 0.998), '20 skin cells in a row!', 'Skin cell: about 50 µm', [RULER], [-60, 130], '#ff8f7a'),
      skin: tag(on(0.0203, 1.002), 'Skin cells', 'Skin cells: about 50 µm', [AMOEBA], [50, -70], '#ff8f7a'),
      amoeba: tag(on(0.017, 0.972), '🔎 Amoeba: smaller than 1 mm!', '🔎 Amoeba: up to 700 µm', [AMOEBA], [90, 60], '#f28a4e'),
      skin2: tag(on(0.0016, 0.9988), 'Skin cell: 20 in 1 mm', 'Skin cell: about 50 µm', [BLOOD], [70, 70], '#ff8f7a'),
      white: tag(on(-0.0016, 1.0039), 'White blood cell: 80 in 1 mm', 'White blood cell: 12 µm', [BLOOD], [-70, -50], '#7a8a99'),
      red: tag(on(0.0013, 1.0037), 'Red blood cell: 125 in 1 mm', 'Red blood cell: 8 µm', [BLOOD], [90, -50], '#d92d2d'),
      red2: tag(red.children[0], 'Red blood cell', 'Red blood cell: 8 µm', [TINY], [-150, -110], '#d92d2d'),
      germs: tag(germs.children[1], '🦠 Bacteria: 500 in 1 mm', '🦠 Bacteria: 2 µm long', [TINY], [90, 10], '#9c7be8'),
      speck: tag(on(-0.09, 1.06), '🔎 Amoeba: this tiny speck!', '🔎 Amoeba: 0.7 mm', [OUT], [-110, -60], '#e8590c'),
      gone: tag(on(0.09, 1.06), '❓ All the others: too small to see', '❓ The rest: 0.05 mm and smaller', [OUT], [110, -60], '#7a8a99'),
    };

    // how far in we are (fixed on the screen)
    const badge = document.createElement('div');
    badge.style.cssText = "position:absolute;left:3%;bottom:15%;background:#fff;border:3px solid #2a3947;border-radius:14px;padding:6px 16px;color:#1b2733;font:800 clamp(16px,1.9vw,32px) 'Inter Tight',system-ui,sans-serif;pointer-events:none";
    document.getElementById('stage')?.appendChild(badge);
    return { wall, bricks, skin, cells, ruler, row, amoeba, ag, amM, white, red, rc, wg, germs, ring, pencilAt, tags, badge };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp } = kit;
    const time = f.time;

    // ---- bricks and cells, building themselves up
    s.wall.visible = s.skin.visible = f.step === BRICK;
    s.wall.position.set(-2.75, 0.25, 0);
    s.skin.position.set(2.75, 0.25, 0);
    const build = f.step === BRICK ? (f.t >= 1 ? 1 : f.t) : 1;
    s.bricks.forEach((b, i) => {
      const k = smooth(i * 0.012, i * 0.012 + 0.12, build);
      b.position.set(b.userData.home[0], b.userData.home[1] + (1 - k) * 4, 0);
      b.visible = k > 0.01;
    });
    s.cells.forEach((b, i) => {
      const k = smooth(0.4 + i * 0.022, 0.4 + i * 0.022 + 0.1, build);
      b.position.set(b.userData.home[0], b.userData.home[1], 0);
      b.scale.setScalar(Math.max(k * (1 + 0.02 * Math.sin(time * 2 + i)), 0.001));
    });

    // ---- the ruler: one long zoom into a single millimetre, and back out again
    s.ruler.visible = f.step >= RULER;
    s.badge.style.display = s.ruler.visible ? '' : 'none';
    if (s.ruler.visible) {
      const A = VIEWS[f.step - 1] ?? START, B = VIEWS[f.step];
      const k = smooth(MOVE[f.step][0], MOVE[f.step][1], f.t);
      const z = Math.exp(lerp(Math.log(A[2]), Math.log(B[2]), k));
      // slide towards the target at the same rate as the view narrows, so it never swings out of sight
      const w = Math.abs(1 / A[2] - 1 / B[2]) < 1e-6 ? k : (1 / A[2] - 1 / z) / (1 / A[2] - 1 / B[2]);
      const x = lerp(A[0], B[0], w), y = lerp(A[1], B[1], w);
      s.ruler.scale.setScalar(z);
      s.ruler.position.set(-x * z, 0.35 - y * z, -0.165 * z); // the ruler's face stays at the same distance

      const n = z < 10 ? Math.round(z) : Number(z.toPrecision(2));
      s.badge.textContent = z < 1.5 ? '👀 Not zoomed in' : `🔍 Zoomed in ${n.toLocaleString('en')} times`;

      // the cells
      const inStep = (st, a, b) => (f.step < st ? 0 : f.step > st ? 1 : smooth(a, b, f.t));
      s.row.forEach((g, i) => g.scale.setScalar(Math.max(inStep(RULER, 0.55 + i * 0.016, 0.57 + i * 0.016), 0.001)));
      const a = inStep(AMOEBA, 0.14, 0.24);
      s.amoeba.visible = a > 0.001;
      s.amoeba.position.y = (1 - a) * -0.05; // slides up into view
      s.ag.rotation.z = Math.sin(time * 0.6) * 0.05;
      s.amM.fade.value = f.step === OUT ? lerp(0.66, 0.97, k) : 0.66; // solid, so the speck shows
      s.white.visible = s.red.visible = f.step >= BLOOD;
      s.germs.visible = f.step >= TINY;
      s.wg.rotation.y = time * 0.3;
      s.rc.rotation.z = -0.3 + 0.35 * Math.sin(time * 0.6); // rocks, so it always shows its dent

      // the way back out
      const p = f.step === OUT ? smooth(0.5, 0.62, f.t) : 0;
      s.ring.visible = s.pencilAt.visible = p > 0.001;
      s.ring.scale.setScalar(Math.max(p * (1 + 0.06 * Math.sin(time * 4)), 0.001));
      s.pencilAt.position.set(0.14 + (1 - p) * 4, 0.86 - (1 - p) * 2.2, 0.17);

      // labels, in time with the words
      const when = {
        [RULER]: { mm: [0.4, 0.48], count: [0.88, 0.93] },
        [AMOEBA]: { amoeba: [0.22, 0.28] },
        [BLOOD]: { skin2: [0.34, 0.4], white: [0.46, 0.52], red: [0.6, 0.66] },
        [TINY]: { red2: [0.36, 0.42], germs: [0.42, 0.5] },
        [OUT]: { speck: [0.56, 0.62], gone: [0.7, 0.76] },
      }[f.step] ?? {};
      for (const key in s.tags) {
        const g = s.tags[key];
        g.l.opacity = when[key] ? smooth(when[key][0], when[key][1], f.t) : 1;
        g.l.text = f.params.hs ? g.real : g.text;
      }
    }

  },
};
