// School version of the cells in your body: four jobs.

const [RED, WHITE, NERVE, MUSCLE, TEAM] = [0, 1, 2, 3, 4];
const CAM = { pos: [0, 0.7, 12.2], target: [0, -0.62, 0] };

export default {
  title: 'Cells in your body',
  kind: '3d',
  params: {
    bend: { label: 'Bend the arm', min: 0, max: 100, value: 0, step: 1, unit: '%' },
    hs: { label: 'High school: more detail', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    { title: 'Red blood cells: delivery trucks', caption: 'They carry oxygen from your lungs to every part of your body.', duration: 11.8, camera: CAM },
    { title: 'White blood cells: the police', caption: 'They catch germs and eat them, just like an amoeba eats!', duration: 8.6 },
    { title: 'Nerve cells: telephone wires', caption: 'They carry messages. Touch something hot, and your brain knows at once!', duration: 11.6 },
    { title: 'Muscle cells: rubber bands', caption: 'They get short and pull. That is how you move.', duration: 10.8 },
    { title: 'Together, they make you!', caption: 'Different cells, different jobs, one team.', duration: 8.4 },
  ],

  setup(ctx) {
    const { THREE, kit } = ctx;
    const E = kit.easy;
    ctx.look({ background: ['#fff3ee', '#f3cfc2'], ground: false, classroom: true, light: 0.85 });
    ctx.add(new THREE.Mesh(new THREE.BoxGeometry(10, 5, 1), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0, depthWrite: false })));

    // ---- red cells in a tube
    const red = ctx.add(kit.group());
    const tubeM = E.clay(0xf6a5a0, { side: THREE.DoubleSide });
    const back = E.mesh(new THREE.CylinderGeometry(1.45, 1.45, 15, 48, 1, true, Math.PI * 0.5, Math.PI), tubeM);
    back.rotation.set(0, 0, Math.PI / 2);
    back.rotation.order = 'XYZ';
    const tube = kit.group(back);
    red.add(tube);
    for (const sg of [-1, 1]) red.add(E.mesh(new THREE.CapsuleGeometry(0.13, 15, 8, 20).rotateZ(Math.PI / 2), E.clay(0xe8837c), 0, sg * 1.45, 0.05));
    const rbcM = E.clay(0xd92d2d);
    const trucks = Array.from({ length: 5 }, () => {
      const g = kit.group();
      const c = kit.cell.redCell(0.92, rbcM);
      c.rotation.x = Math.PI / 2 - 0.25;
      g.add(c);
      const load = [0, 1, 2].map((i) => {
        const b = E.ball(0.17, E.clay(0x4fc0f5), [-0.36, 0.36, 0][i], [0.16, 0.16, -0.34][i], 0.42);
        g.add(b);
        return b;
      });
      g.userData.load = load;
      red.add(g);
      return g;
    });

    // ---- a white cell and a germ
    const white = ctx.add(kit.group());
    const wb = kit.cell.blob({ size: [8, 4.6, 3.2], detail: 0.09, material: E.clay(0xffffff, { see: 0.62, rough: 0.3 }) });
    wb.renderOrder = 4;
    const lobes = kit.group();
    const lobeM = E.clay(E.colors.nucleus);
    [[-0.45, 0.1], [0.05, -0.16], [0.5, 0.14]].forEach(([x, y]) => lobes.add(E.ball(0.36, lobeM, x, y, 0)));
    const germ = kit.group();
    const gM = E.clay(0x55a630);
    germ.add(E.mesh(new THREE.CapsuleGeometry(0.28, 0.6, 12, 28).rotateZ(Math.PI / 2), gM));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const s = E.mesh(new THREE.ConeGeometry(0.06, 0.2, 10), gM, Math.cos(a) * 0.62, Math.sin(a) * 0.34, 0);
      s.rotation.z = a - Math.PI / 2;
      germ.add(s);
    }
    for (const x of [-0.12, 0.16]) germ.add(E.ball(0.085, E.clay(0xffffff), x, 0.08, 0.25), E.ball(0.04, E.clay(0x1b2733), x + 0.02, 0.08, 0.32));
    white.add(wb, lobes, germ);

    // ---- a nerve cell: a star with a long wire
    const nerve = ctx.add(kit.group());
    const nM = E.clay(0xf5c542);
    const star = kit.cell.blob({ size: [4.6, 4.4, 2], center: [-2.9, 0.4, 0], detail: 0.075, material: nM });
    star.begin(0.28).ball(-2.9, 0.4, 0, 0.62);
    for (const [a, L] of [[1.2, 1.5], [2.0, 1.6], [2.8, 1.5], [3.7, 1.6], [4.5, 1.4], [5.2, 1.3]]) {
      const ex = -2.9 + Math.cos(a) * L, ey = 0.4 + Math.sin(a) * L;
      star.limb([-2.9, 0.4, 0], [ex, ey, 0], 0.3, 0.11);
      for (const d of [-0.45, 0.45]) star.limb([ex, ey, 0], [ex + Math.cos(a + d) * 0.5, ey + Math.sin(a + d) * 0.5, 0], 0.11, 0.06);
    }
    star.limb([-2.9, 0.4, 0], [-1.9, 0.35, 0], 0.4, 0.15);
    star.end();
    star.castShadow = star.receiveShadow = true;
    const wire = new THREE.CatmullRomCurve3([[-2.2, 0.38, 0], [-1, 0.2, 0], [0.6, 0.55, 0], [2.2, 0.25, 0], [3.5, 0.4, 0]].map((p) => new THREE.Vector3(...p)));
    nerve.add(star, E.mesh(new THREE.TubeGeometry(wire, 100, 0.13, 16), nM));
    for (let i = 0; i < 4; i++) {
      // fatty sleeves round the wire
      const u = 0.22 + i * 0.2;
      const p = wire.getPointAt(u), t = wire.getTangentAt(u);
      const m = E.mesh(new THREE.CapsuleGeometry(0.25, 0.5, 10, 24), E.clay(0xffe9b0));
      m.position.copy(p);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t);
      nerve.add(m);
    }
    for (const [dx, dy] of [[0.75, 0.6], [0.95, 0.1], [0.8, -0.45]]) {
      const c = new THREE.CatmullRomCurve3([[3.4, 0.39, 0], [3.4 + dx * 0.5, 0.39 + dy * 0.35, 0], [3.4 + dx, 0.39 + dy, 0]].map((p) => new THREE.Vector3(...p)));
      nerve.add(E.mesh(new THREE.TubeGeometry(c, 30, 0.1, 12), nM), E.ball(0.18, nM, 3.4 + dx, 0.39 + dy, 0));
    }
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-3.9, -0.7, 0.45), new THREE.Vector3(-2.9, 0.4, 0.6), ...wire.getSpacedPoints(8).slice(1).map((p) => p.clone().setZ(0.42)), new THREE.Vector3(4.2, 0.6, 0.35)]);
    const spark = E.ball(0.24, E.clay(0xff5a1f));
    spark.material.glow.value = 1;
    nerve.add(spark);

    // ---- an arm that bends
    const arm = ctx.add(kit.group());
    const skin = E.clay(0xe3ad80, { see: 0.42 });
    const bone = E.clay(0xfff8e7), mus = E.clay(0xd63c3c);
    const limb = (r0, r1, L, m) => E.mesh(new THREE.LatheGeometry([[0, 0], [r0 * 0.4, 0.04], [r0 * 0.72, 0.14], [r0 * 0.93, 0.32], [r0, 0.55], [(r0 + r1) / 2, L / 2], [r1, L - 0.15], [r1 * 0.7, L], [0, L + 0.04]].map(([x, y]) => new THREE.Vector2(x, y)), 40), m);
    const upper = limb(0.72, 0.6, 3.0, skin); // shoulder at the left, elbow at x = 3
    upper.rotation.z = -Math.PI / 2;
    arm.add(upper);
    const ub = limb(0.17, 0.2, 3.0, bone);
    ub.rotation.z = -Math.PI / 2;
    arm.add(ub);
    const fore = kit.group();
    fore.position.set(3.0, 0, 0);
    const fs = limb(0.6, 0.42, 2.7, skin);
    fs.rotation.z = -Math.PI / 2;
    const fb = limb(0.18, 0.13, 2.6, bone);
    fb.rotation.z = -Math.PI / 2;
    const fist = E.ball(0.55, E.clay(0xe3ad80), 3.05, 0, 0);
    fist.scale.set(1.1, 0.95, 0.8);
    fore.add(fb, fs, fist, E.ball(0.28, bone));
    arm.add(fore);
    const biceps = E.ball(1, mus);
    arm.add(biceps);
    const string = E.mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 12), bone);
    arm.add(string);
    const cellsIn = Array.from({ length: 5 }, (_, i) => {
      const m = E.mesh(new THREE.CapsuleGeometry(0.06, 1.3, 8, 16).rotateZ(Math.PI / 2), E.clay(0xff9a8a));
      arm.add(m);
      return m;
    });

    const pt = (x, y, z, parent = ctx.add(kit.group())) => {
      const g = kit.group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    ctx.label(pt(-4.6, 2.15, 0), '🫁 Lungs', { steps: [RED], offset: [0, 0], color: '#4fc0f5' });
    ctx.label(pt(3.2, 2.15, 0), '💪 Your body', { steps: [RED], offset: [0, 0], color: '#e8590c' });
    ctx.label(trucks[2], '🚚 Red blood cell', { steps: [RED], at: [0, -0.5, 0.4], offset: [60, 150], color: '#d92d2d' });
    const ox = ctx.label(pt(0, 0, 0, trucks[2].userData.load[2]), '🫧 Oxygen', { steps: [RED], offset: [-120, 170], color: '#4fc0f5' });
    ctx.label(pt(-0.9, 1.0, 0.4, white), '👮 White blood cell', { steps: [WHITE], offset: [-170, -60], color: '#7a8a99' });
    const gt = ctx.label(germ, '🦠 Germ', { steps: [WHITE], offset: [60, -100], color: '#55a630' });
    ctx.label(pt(-4.5, -1.25, 0.3), '🔥 Ouch! Hot!', { steps: [NERVE], offset: [-20, 40], color: '#ff5a1f' });
    ctx.label(pt(4.3, 0.1, 0.3), '🧠 Brain', { steps: [NERVE], offset: [-30, 190], color: '#e07ab0' });
    const hl = [
      ctx.label(pt(-2.9, 0.75, 0.6, nerve), 'Cell body', { steps: [NERVE], offset: [80, -150], color: '#f5c542' }),
      ctx.label(pt(0.6, 0.5, 0.2, nerve), 'Axon', { steps: [NERVE], offset: [0, 130], color: '#f5c542' }),
    ];
    const mt = ctx.label(pt(0, 0.7, 0.2, biceps), '💪 Muscle', { steps: [MUSCLE], offset: [-120, -90], color: '#d63c3c' });
    ctx.label(pt(0.9, -0.08, 0.2, arm), '🦴 Bone', { steps: [MUSCLE], offset: [-80, 130], color: '#c9b98e' });
    const spots = [[-3.1, 0.35], [2.9, 0.35], [-3.1, -2.25], [2.9, -2.25]];
    const tags = spots.map(() => ctx.add(kit.group()));
    [['🚚 Red cell: carries oxygen', '#d92d2d'], ['👮 White cell: fights germs', '#7a8a99'], ['☎️ Nerve cell: sends messages', '#e0a800'], ['💪 Muscle cell: moves you', '#d63c3c']].forEach(([t, c], i) => {
      tags[i].position.set(spots[i][0] - 1.55, spots[i][1], 0.4);
      ctx.label(tags[i], t, { steps: [TEAM], offset: [4, 0], color: c });
    });
    return { red, tube, back, trucks, ox, white, wb, lobes, germ, gt, nerve, spark, path, arm, fore, biceps, string, cellsIn, hl, mt, V: new THREE.Vector3(), Y: new THREE.Vector3(0, 1, 0) };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp } = kit;
    const time = f.time;
    const hs = f.params.hs;
    const team = f.step === TEAM;

    // ---- one at a time; all four together at the end
    [[s.red, RED, [-3.1, 1.45], 0.36], [s.white, WHITE, [2.6, 1.6], 0.46], [s.nerve, NERVE, [-3.1, -1.25], 0.48], [s.arm, MUSCLE, [1.6, -1.55], 0.4]].forEach(([g, st, p, k], i) => {
      g.visible = f.step === st || team;
      const pop = team ? smooth(0.02 + i * 0.1, 0.16 + i * 0.1, f.t) : 1;
      g.position.set(team ? p[0] : 0, team ? p[1] : 0.1, 0);
      g.scale.setScalar(Math.max((team ? k : 1) * pop, 0.001));
    });
    for (const l of s.hl) l.opacity = hs;

    // ---- trucks: loaded from the lungs, empty after the drop-off
    s.trucks.forEach((g, i) => {
      const u = (time * 0.075 + i / 5) % 1;
      const x = lerp(-7, 7, u);
      g.position.set(x, Math.sin(time * 1.4 + i * 2) * 0.14, 0);
      g.rotation.z = Math.sin(time + i) * 0.12;
      const full = 1 - smooth(1.9, 3.2, x);
      g.userData.load.forEach((b, j) => {
        b.scale.setScalar(Math.max(full, 0.001));
        b.position.y = [0.16, 0.16, -0.34][j] + (1 - full) * 1.6;
      });
      if (team) g.visible = Math.abs(x) < 6;
      else g.visible = true;
    });
    s.ox.opacity = s.trucks[2].position.x < 1.8 ? 1 : 0;

    // ---- the police: chase, catch, eat
    if (s.white.visible) {
      const t = team ? (time * 0.1) % 1 : f.t;
      const close = smooth(0.42, 0.62, t), gone = smooth(0.64, 0.82, t);
      const gx = lerp(lerp(4.6, 2.35, smooth(0, 0.4, t)), 0.6, gone);
      const gy = Math.sin(t * 20) * 0.35 * (1 - smooth(0.2, 0.42, t));
      s.germ.position.set(gx + Math.sin(time * 18) * 0.03 * close * (1 - gone), gy, 0);
      s.germ.scale.setScalar(Math.max(1 - smooth(0.84, 0.96, t), 0.001));
      s.gt.opacity = t < 0.8 ? 1 : 0;
      const B = s.wb;
      const w = (k) => Math.sin(time * 1.2 + k) * 0.08;
      B.begin(0.45).ball(-0.2, w(0), 0, 1.28).ball(-0.9, w(1), 0, 0.85);
      for (const [a, k] of [[1.9, 0], [2.8, 2], [3.8, 3.5], [4.8, 5], [1.0, 1.2]]) B.limb([0, 0, 0], [Math.cos(a) * (1.55 + w(k) * 2) - 0.2, Math.sin(a) * (1.45 + w(k) * 2), 0], 0.5, 0.28);
      const reach = smooth(0.12, 0.42, t) * (1 - smooth(0.6, 0.7, t));
      if (reach > 0.01) for (const sg of [-1, 1]) B.limb([0.5, sg * 0.4, 0], [lerp(0.8, 2.5, reach), sg * lerp(0.4, 0.8, reach), 0], 0.48, 0.28);
      if (close > 0.001 && gone < 0.999) {
        B.limb([0.4, 0, 0], [lerp(0.7, gx - 0.4, close), 0, 0], 0.85, lerp(0.5, 0.75, close));
        B.cup(gx, 0, 0, 1.0, [1, 0.05, 0.1], close);
        if (gone < 0.5) B.hole(gx, 0, 0, 0.68);
      }
      B.end();
      s.lobes.position.set(-0.6 + w(3) * 0.5, w(4) * 0.5, 0.2);
    }

    // ---- the message
    const u = (time * 0.36) % 1;
    s.path.getPointAt(Math.min(u * 1.12, 1), s.spark.position);
    s.spark.scale.setScalar(Math.max(u * 1.12 < 1 ? 1 + 0.15 * Math.sin(time * 14) : 0, 0.001));

    // ---- the arm
    let k = f.params.bend / 100;
    if (f.step === MUSCLE && f.t < 1) k = smooth(0.2, 0.42, f.t) - smooth(0.55, 0.7, f.t) + smooth(0.78, 0.95, f.t);
    else if (f.step === MUSCLE && f.params.bend === 0) k = 1;
    else if (team) k = 0.5 + 0.5 * Math.sin(time * 2);
    if (!team) {
      s.arm.position.set(-2.1, -1.15, 0);
      s.arm.scale.setScalar(0.9);
    }
    const a = lerp(0.12, 1.95, k);
    s.fore.rotation.z = a;
    // the muscle runs from the shoulder to just past the elbow
    const A = [0.35, 0.3], Bp = [3.0 + Math.cos(a) * 0.55 - Math.sin(a) * 0.16, Math.sin(a) * 0.55 + Math.cos(a) * 0.16];
    const len = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]);
    const ang = Math.atan2(Bp[1] - A[1], Bp[0] - A[0]);
    const belly = len * 0.74, fat = lerp(0.36, 0.66, k);
    s.biceps.position.set(A[0] + Math.cos(ang) * belly * 0.5, A[1] + Math.sin(ang) * belly * 0.5 + fat * 0.5, 0.15);
    s.biceps.rotation.z = ang;
    s.biceps.scale.set(belly * 0.54, fat, fat * 0.9);
    const x0 = A[0] + Math.cos(ang) * belly * 0.95, y0 = A[1] + Math.sin(ang) * belly * 0.95 + fat * 0.4;
    s.V.set(Bp[0] - x0, Bp[1] - y0, 0);
    s.string.scale.y = Math.max(s.V.length(), 0.01);
    s.string.position.set((x0 + Bp[0]) / 2, (y0 + Bp[1]) / 2, 0.15);
    s.string.quaternion.setFromUnitVectors(s.Y, s.V.normalize());
    s.cellsIn.forEach((m, i) => {
      const q = (i - 2) * 0.26;
      m.position.set(s.biceps.position.x - Math.sin(ang) * q * fat, s.biceps.position.y + Math.cos(ang) * q * fat, 0.15 + fat * 0.92 * Math.sqrt(1 - q * q * 1.2));
      m.rotation.z = ang;
      m.scale.set((belly * 0.5) * (1 - Math.abs(q) * 0.5), 1, 0.6);
    });
    s.mt.text = k > 0.55 ? '💪 Short and fat: it pulls!' : '💪 Long and thin: relaxed';

    const h = ctx.hud;
    h.clear();
    if (hs) {
      if (f.step === RED) h.note('a', 'Haemoglobin in the cell holds the oxygen. No nucleus!');
      else if (f.step === WHITE) h.note('a', 'This way of eating is called phagocytosis');
      else if (f.step === NERVE) h.note('a', 'Messages can travel at over 100 metres a second');
      else if (f.step === MUSCLE) h.note('a', 'The biceps contracts and the triceps relaxes');
    }
  },
};
