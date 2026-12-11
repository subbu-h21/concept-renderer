// A real human cell, scanned in 3D with an electron microscope (OpenOrganelle jrc_hela-2, CC BY 4.0).
// Every organelle here is measured, not modelled: see tools/cellmesh/. 1 unit = 5 µm; the cell is turned over
// (rotation.x = π) so its Golgi body faces up. Soft shadows are baked into the vertices.

const [WHOLE, OPEN, NUCLEUS, ER, GOLGI, ROADS, POWER, EXPLORE] = [0, 1, 2, 3, 4, 5, 6, 7];
const COL = { skin: 0x8f6a60, er: 0x4f86c6, nucleus: 0x8468cf, mito: 0xe0602f, golgi: 0xf2b530, tubules: 0xa9d3c9, endosomes: 0x5cb884 };

export default {
  title: 'Inside a real human cell',
  kind: '3d',
  params: {
    slice: { label: 'Slice down through the cell', min: 0, max: 100, value: 45, step: 1, unit: '%' },
    tech: { label: 'Show the numbers (senior classes)', min: 0, max: 1, value: 0, step: 1, toggle: true },
  },
  steps: [
    {
      title: 'One real human cell',
      caption: 'This is not a drawing. It is a real human cell, scanned with an electron microscope. Twenty of them side by side would be about as long as one millimetre.',
      duration: 12.7,
      camera: { pos: [2.6, 6.6, 9.6], target: [0, -0.2, 0] },
    },
    {
      title: 'Open the lid',
      caption: 'Cut the top off, and it is packed. Every one of these parts is a tiny machine with its own job.',
      duration: 9.3,
      camera: { pos: [1.0, 7.4, 7.4], target: [0, -0.1, 0.1] },
    },
    {
      title: 'The nucleus: the library',
      caption: 'The big purple ball is the nucleus. It keeps the DNA: the instructions for building everything in your body.',
      duration: 14.3,
      camera: { pos: [0.4, 4.6, 5.0], target: [0, 0, 0.1] },
    },
    {
      title: 'The ER: the factory floor',
      caption: 'Copies of the instructions leave the nucleus and reach this maze of sheets and tubes, the endoplasmic reticulum. Here, proteins are built.',
      duration: 12.3,
      camera: { pos: [-2.2, 4.6, 6.4], target: [-0.8, 0, 0.3] },
    },
    {
      title: 'The Golgi body: the post office',
      caption: 'New proteins arrive at the Golgi body, which finishes them, packs them into bubbles, and labels where they should go.',
      duration: 12.0,
      camera: { pos: [1.2, 3.2, 3.2], target: [0.45, 0.2, -0.3] },
    },
    {
      title: 'The roads: delivery',
      caption: 'Fine tubes, called microtubules, run through the cell like roads. Packages ride along them to the skin of the cell, and are released outside.',
      duration: 11.7,
      camera: { pos: [0.6, 8.2, 7.0], target: [0, 0, 0] },
    },
    {
      title: 'Mitochondria: the power stations',
      caption: 'All of this needs energy. These are the mitochondria. They burn sugar with the oxygen you breathe, and this one cell has hundreds of them.',
      duration: 13.4,
      camera: { pos: [-3.6, 3.0, 3.6], target: [-2.4, 0, 0.1] },
    },
    {
      title: 'Explore it yourself',
      caption: 'Drag the slice slider to saw through the cell at any height. Turn it, zoom in: everything here is real.',
      duration: 9.4,
      camera: { pos: [0.8, 8.0, 7.6], target: [0, -0.1, 0] },
    },
  ],

  async setup(ctx) {
    const { THREE, kit } = ctx;
    const C = kit.cell;
    ctx.look({ background: ['#26323f', '#06090d'], ground: false, light: 0.85, bloom: 0.2, ao: false });

    const { root } = await kit.loadModel('cell/hela.glb');
    const M = {
      skin: C.scan(COL.skin, { cut: true, bumps: 0.22, scale: 40, shade: 0x4a1f1c, rim: 0.1, rimColor: 0xffd2bd, roughness: 0.6 }),
      er: C.scan(COL.er, { cut: true, rim: 0.12 }),
      nucleus: C.scan(COL.nucleus, { cut: true, bumps: 0.3, scale: 20, rim: 0.12, roughness: 0.7, cap: 'chromatin', face: 0xb7a3ec, capDark: 0x35246e }),
      mito: C.scan(COL.mito, { cut: true, rim: 0.22, cap: 'cristae', face: 0xffb684, capDark: 0x8a2f12 }),
      golgi: C.scan(COL.golgi, { cut: true, rim: 0.2 }),
      tubules: C.scan(COL.tubules, { cut: true, rim: 0.3 }),
      endosomes: C.scan(COL.endosomes, { cut: true, rim: 0.2 }),
    };
    const cell = kit.group();
    const part = {};
    root.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.name.split('_')[0];
      o.material = M[n];
      o.castShadow = o.receiveShadow = false;
      part[n] = o;
    });
    {
      // the ER includes the double wall of the nucleus; drop the part of it inside the nucleus, so that a cut
      // nucleus shows its own contents. The nucleus is star-shaped about the origin: map its radius by direction.
      const NU = 96, NV = 48;
      const map = new Float32Array(NU * NV);
      const cell3 = (x, y, z) => {
        const u = Math.min(Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * NU), NU - 1);
        const v = Math.min(Math.floor((Math.acos(Math.max(-1, Math.min(1, y))) / Math.PI) * NV), NV - 1);
        return v * NU + u;
      };
      const np = part.nucleus.geometry.attributes.position;
      const YS = 4; // the nucleus is flat: stretch it before taking directions
      for (let i = 0; i < np.count; i++) {
        const x = np.getX(i), y = np.getY(i) * YS, z = np.getZ(i), L = Math.hypot(x, y, z);
        const k = cell3(x / L, y / L, z / L);
        if (L > map[k]) map[k] = L;
      }
      for (let v = 0; v < NV; v++) {
        const row = map.subarray(v * NU, v * NU + NU);
        const top = Math.max(...row);
        for (let u = 0; u < NU; u++) if (!row[u]) row[u] = top || 0.6 * YS; // directions no vertex fell in
      }
      const g = part.er.geometry, ep = g.attributes.position, idx = g.index.array, keep = [];
      const inN = (i) => {
        const x = ep.getX(i), y = ep.getY(i) * YS, z = ep.getZ(i), L = Math.hypot(x, y, z) || 1e-6;
        return L < map[cell3(x / L, y / L, z / L)] * 0.995;
      };
      for (let i = 0; i < idx.length; i += 3) if (!(inN(idx[i]) && inN(idx[i + 1]) && inN(idx[i + 2]))) keep.push(idx[i], idx[i + 1], idx[i + 2]);
      g.setIndex(keep);
    }
    cell.add(root);
    cell.rotation.x = Math.PI;
    ctx.add(cell);
    cell.updateMatrixWorld(true);

    // points on a real part (world space), for things to start from or travel to
    const r = C.rng(7);
    const sample = (name, n, test = () => true) => {
      const pos = part[name].geometry.attributes.position;
      const out = [];
      for (let tries = 0; out.length < n && tries < n * 400; tries++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, Math.floor(r() * pos.count)).applyMatrix4(part[name].matrixWorld);
        if (test(v)) out.push(v);
      }
      return out;
    };
    const gBox = new THREE.Box3().setFromObject(part.golgi);
    const gC = sample('golgi', 400).reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / 400);

    // a strand of DNA, magnified, drawn up out of the cut nucleus
    const dna = C.dna({ length: 1.5, radius: 0.12, turns: 4.5 });
    dna.position.set(0.1, 0, 0);
    ctx.add(dna);

    // vesicles at their real measured places
    const ves = await (await fetch('/data/assets/cell/hela_vesicles.json')).json();
    const vesicles = C.dots(ves.length, { radius: 0.013, material: C.flesh(0xc9b48a, { rim: 0.2 }) });
    ves.forEach(([x, y, z], i) => vesicles.put(i, (x - 23.885) * 0.2, -(y - 2.882) * 0.2, -(z - 13.995) * 0.2));
    vesicles.done();
    ctx.add(vesicles);

    // messages (nucleus → ER), finished proteins (ER → Golgi), packages (Golgi → skin), energy (mitochondria → everywhere)
    const around = (v) => Math.abs(v.y) < 0.35;
    const erPts = sample('er', 70, (v) => around(v) && v.length() < 3.4 && v.z > -0.6);
    const erFar = sample('er', 60, around);
    const skinPts = sample('skin', 46, (v) => Math.abs(v.y) < 0.12);
    const mitoPts = sample('mito', 260, around);
    const msg = C.dots(70, { radius: 0.024, material: C.flesh(0xffc861, { rim: 0.8 }) });
    const prot = C.dots(60, { radius: 0.024, material: C.flesh(0x7dffb0, { rim: 0.8 }) });
    const pack = C.dots(46, { radius: 0.045, material: C.flesh(0xffd874, { rim: 0.7 }) });
    const spill = C.dots(46 * 6, { radius: 0.028, material: C.flesh(0x7dffb0, { rim: 0.9 }) });
    const spark = C.dots(260, { radius: 0.02, material: C.flesh(0xfff0a0, { rim: 0.8 }) });
    for (const m of [msg.material, prot.material, spill.material, spark.material]) m.glow.value = 0.55;
    pack.material.glow.value = 0.35;
    ctx.add(msg, prot, pack, spill, spark);
    const rand = Array.from({ length: 400 }, () => [r(), r(), r()]);
    const water = ctx.add(C.specks({ count: 110, size: [16, 6, 12], radius: 0.02, color: 0xbcd3ea, opacity: 0.1 }));

    const anchor = (p) => {
      const g = kit.group();
      g.position.set(p.x, p.y, p.z);
      return ctx.add(g);
    };
    const mLabel = mitoPts.find((v) => v.x < -2.3 && v.z > 0.2) ?? mitoPts[0];
    const mNear = mitoPts.find((v) => v.x < -2.1 && v.z > 0.4 && v.y > 0) ?? mLabel;
    ctx.label(anchor({ x: 2.2, y: 0.3, z: 1.4 }), 'Cell membrane: the skin', { steps: [WHOLE], offset: [120, 80], color: '#f0b9a6' });
    const openTags = [
      ctx.label(anchor({ x: -0.6, y: 0.5, z: 0.2 }), 'Nucleus: keeps the instructions', { steps: [OPEN], offset: [-170, -150], color: '#c0aef5' }),
      ctx.label(anchor(mLabel), 'Mitochondria: make the energy', { steps: [OPEN, EXPLORE], offset: [-120, 110], color: '#ff9d75' }),
      ctx.label(anchor(gC), 'Golgi body: packs and posts', { steps: [OPEN], offset: [190, -150], color: '#ffd36b' }),
      ctx.label(anchor({ x: 2.6, y: 0.0, z: 1.1 }), 'ER: builds proteins', { steps: [OPEN, EXPLORE], offset: [110, 100], color: '#8fbdf0' }),
    ];
    ctx.label(dna, 'DNA, magnified: the instructions', { steps: [NUCLEUS], at: [0.12, 1.2, 0], offset: [130, -30], color: '#ffc861' });
    ctx.label(anchor({ x: -1.2, y: 0.06, z: 0.3 }), 'Tangled DNA fills the nucleus', { steps: [NUCLEUS], offset: [-130, 130], color: '#c0aef5' });
    ctx.label(anchor({ x: -1.5, y: 0.1, z: 0.8 }), 'Copies of the instructions', { steps: [ER], offset: [-150, 120], color: '#ffc861' });
    ctx.label(anchor(gC), 'Golgi body', { steps: [GOLGI], offset: [150, -110], color: '#ffd36b' });
    ctx.label(anchor(mNear), 'One mitochondrion', { steps: [POWER], offset: [-140, -110], color: '#ff9d75' });

    return { cell, openTags, M, part, dna, vesicles, msg, prot, pack, spill, spark, erPts, erFar, skinPts, mitoPts, gC, rand, water, V: new THREE.Vector3(), W: new THREE.Vector3(), top: gBox.max.y };
  },

  update(ctx, s, f) {
    const { kit } = ctx;
    const { smooth, lerp } = kit;
    const { M, V, W, rand } = s;
    const time = f.time;

    // ---- what is cut away
    const TOP = 1.1;
    const roll = f.step === WHOLE ? 0 : f.step === OPEN ? smooth(0, 0.28, f.t) : 1;
    const openK = f.step === WHOLE ? 0 : f.step === OPEN ? smooth(0.34, 0.62, f.t) : 1;
    s.cell.rotation.x = Math.PI * roll; // turned over, then opened
    s.cell.rotation.y = f.step === WHOLE ? Math.sin(time * 0.3) * 0.22 : 0;
    const lid = roll < 1 ? 99 : lerp(0.78, 0.2, openK);
    for (const l of s.openTags) l.opacity = f.step === OPEN ? openK : 1;
    const quick = (t) => smooth(0.05, 0.32, t);
    const explore = f.visible([EXPLORE]);
    const saw = lerp(0.85, -0.6, f.params.slice / 100);
    const cut = (normal) => lerp(normal, Math.min(saw, TOP), explore);
    M.skin.cutY.value = cut(lid);
    M.er.cutY.value = cut(lid);
    const loose = f.step <= OPEN ? lerp(99, 0.42, openK > 0 ? Math.max(openK, 0.99) : 0) : f.track([TOP, 0.42, 0.06, 0.42, 0.42, 0.42, 0.42, 0.42], quick);
    M.endosomes.cutY.value = cut(loose);
    const nOpen = f.track([TOP, TOP, 0.06, TOP, TOP, TOP, TOP, TOP], quick);
    M.nucleus.cutY.value = cut(nOpen);
    M.golgi.cutY.value = cut(f.track([TOP, TOP, -0.3, TOP, TOP, TOP, TOP, TOP], quick));
    M.mito.cutY.value = cut(f.track([TOP, TOP, 0.06, TOP, TOP, TOP, TOP, TOP], quick));
    M.tubules.cutY.value = cut(f.step <= OPEN ? (openK > 0 ? 0.4 : 99) : f.track([TOP, 0.4, 0.2, 0.4, 0.4, TOP, 0.4, TOP], quick));
    s.vesicles.visible = f.step !== WHOLE && f.step !== NUCLEUS && f.step !== EXPLORE && (f.step !== OPEN || openK > 0.6);
    const strand = f.visible([NUCLEUS]) * (f.step === NUCLEUS ? smooth(0.34, 0.66, f.t) : 1);
    s.dna.visible = strand > 0.01;
    s.dna.position.y = lerp(-1.6, -0.1, strand); // rises out of the cut (what is still below it stays hidden inside)
    s.dna.rotation.y = time * 0.5;

    // ---- which part the class is looking at
    const K = (steps) => f.visible(steps);
    const focusing = K([NUCLEUS, ER, GOLGI, ROADS, POWER]);
    const dim = (mat, mine, k = 0.82) => {
      mat.dim.value = k * focusing * (1 - K(mine));
    };
    dim(M.nucleus, [NUCLEUS]);
    dim(M.er, [ER], 0.72);
    dim(M.golgi, [GOLGI, ROADS], 0.8);
    dim(M.mito, [POWER], 0.8);
    dim(M.tubules, [ROADS], 0.7);
    dim(M.endosomes, []);
    dim(M.skin, [ROADS], 0.6);
    s.vesicles.material.dim.value = 0.85 * focusing * (1 - K([GOLGI, ROADS]));
    M.tubules.glow.value = 0.5 * K([ROADS]);
    M.mito.glow.value = K([POWER]) * (0.14 + 0.1 * Math.sin(time * 2.2));
    M.golgi.glow.value = 0.12 * K([GOLGI]);
    M.er.glow.value = 0.08 * K([ER]);

    // ---- messages leave the nucleus for the ER
    const mk = K([ER]);
    s.erPts.forEach((p, i) => {
      const u = (time * 0.16 + rand[i][0]) % 1;
      V.set(p.x * 0.3, 0.05, p.z * 0.3);
      V.lerp(p, smooth(0, 0.9, u));
      V.y += Math.sin(u * Math.PI) * 0.3;
      s.msg.put(i, V.x, V.y, V.z, mk * smooth(0, 0.12, u) * (1 - smooth(0.9, 1, u)));
    });
    s.msg.done();

    // ---- new proteins gather from the ER into the Golgi body
    const pk = K([ER, GOLGI]);
    s.erFar.forEach((p, i) => {
      const inER = f.step < GOLGI;
      const u = (time * 0.12 + rand[i][1]) % 1;
      if (inER) V.copy(p).setY(p.y + 0.04 + Math.sin(time * 2 + i) * 0.02);
      else {
        const k = smooth(0.1, 1, u);
        V.copy(p).lerp(s.gC, k);
        V.y += Math.sin(k * Math.PI) * 0.45;
      }
      const a = inER ? (p.length() < 3.6 ? smooth(0.3, 0.6, f.step === ER ? f.t : 0) : 0) * (0.7 + 0.3 * Math.sin(time * 3 + i)) : smooth(0, 0.1, u) * (1 - smooth(0.92, 1, u));
      s.prot.put(i, V.x, V.y, V.z, pk * a);
    });
    s.prot.done();

    // ---- packages ride the roads to the skin, and spill what they carry
    const dk = K([ROADS]);
    const gk = K([GOLGI]) * 0.8;
    let q = 0;
    s.skinPts.forEach((p, i) => {
      const u = (time * 0.11 + rand[i][2]) % 1;
      const k = Math.min(u / 0.78, 1);
      V.copy(s.gC).lerp(p, k);
      const bow = (rand[i][0] - 0.5) * 1.4 * Math.sin(k * Math.PI);
      W.set(p.z - s.gC.z, 0, -(p.x - s.gC.x)).normalize();
      V.addScaledVector(W, bow);
      V.y += Math.sin(k * Math.PI) * 0.35;
      const size = dk > 0.01 ? dk : gk * (k < 0.35 ? 1 - k / 0.35 : 0);
      s.pack.put(i, V.x, V.y, V.z, size * smooth(0, 0.06, u) * (1 - smooth(0.76, 0.84, u)));
      const out = smooth(0.79, 1, u);
      W.set(p.x, 0, p.z).normalize();
      for (let j = 0; j < 6; j++, q++) {
        const b = rand[(i * 6 + j) % 400];
        s.spill.put(q, p.x + W.x * out * (0.25 + b[0] * 0.6) + (b[1] - 0.5) * out * 0.5, p.y + (b[2] - 0.5) * out * 0.5, p.z + W.z * out * (0.25 + b[0] * 0.6) + (b[0] - 0.5) * out * 0.5, u > 0.79 ? dk * (1 - out) : 0);
      }
    });
    s.spill.done();
    s.pack.done();

    // ---- energy
    const ek = K([POWER]);
    s.mitoPts.forEach((p, i) => {
      const u = (time * 0.35 + rand[i][0]) % 1;
      const b = rand[(i + 130) % 400];
      s.spark.put(i, p.x + (b[0] - 0.5) * u * 0.9, p.y + u * (0.25 + b[1] * 0.35), p.z + (b[2] - 0.5) * u * 0.9, ek * Math.sin(u * Math.PI));
    });
    s.spark.done();

    s.water.drift(time, [0.05, 0.01, 0.02]);
    s.water.visible = f.step === WHOLE;

    const h = ctx.hud;
    h.clear();
    if (f.params.tech) {
      if (f.step <= OPEN) {
        h.value('a', 'This cell, end to end', '48', 'µm');
        h.value('b', 'Thickness', '6', 'µm');
        h.value('c', 'Scan resolution', '4', 'nm');
        h.note('d', 'Focused-ion-beam scanning electron microscopy (FIB-SEM)');
      } else if (f.step === NUCLEUS) {
        h.value('a', 'Nucleus length', '22', 'µm');
        h.value('b', 'DNA in a normal human cell', '2', 'm');
        h.note('c', '46 chromosomes; DNA thread drawn far thicker than real');
      } else if (f.step === ER) {
        h.note('a', 'DNA → mRNA (transcription) → protein (translation, on ribosomes)');
        h.value('b', 'One ribosome adds', '≈ 5', 'amino acids/s');
      } else if (f.step === GOLGI) h.note('a', 'Golgi: glycosylation, sorting, packing into vesicles');
      else if (f.step === ROADS) {
        h.note('a', 'Motor proteins (kinesin) walk along microtubules');
        h.value('b', 'Kinesin speed', '≈ 0.8', 'µm/s');
      } else if (f.step === POWER) {
        h.value('a', 'Mitochondria counted in this scan', '299', '');
        h.math('b', 'C_6H_{12}O_6 + 6O_2 \\to 6CO_2 + 6H_2O + \\text{ATP}');
      }
    }
  },
};
