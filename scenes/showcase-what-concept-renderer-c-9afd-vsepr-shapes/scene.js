// VSEPR — shapes of molecules (Class 11, chemical bonding)
//
// One ball-and-stick "rig" with a central atom and four electron-domain slots.
// Each slot can hold a bonded atom (with its stick) or a lone-pair lobe. The rig
// morphs CH4 → NH3 → H2O → CO2 by interpolating the slot directions, atom colours
// and sizes. Slots 1 and 2 always carry the bond angle that is measured.
// Bond lengths are to scale (1 Å = 1.25 units); atom balls are ball-and-stick size, not true radii.

const S = 1.25; // units per ångström
const TET = 109.4712;

const COL = {
  C: [0.27, 0.29, 0.32],
  H: [0.95, 0.95, 0.95],
  N: [0.18, 0.4, 0.95],
  O: [0.9, 0.2, 0.16],
};
const RAD = { C: 0.34, N: 0.33, O: 0.31, H: 0.2 };

const d2r = (d) => (d * Math.PI) / 180;
// polar angle θ from +Y, azimuth φ from +Z toward +X
const dirPol = (th, ph) => [Math.sin(d2r(th)) * Math.sin(d2r(ph)), Math.cos(d2r(th)), Math.sin(d2r(th)) * Math.cos(d2r(ph))];

// NH3: three N–H bonds 120° apart in azimuth, H–N–H = 107°
const NH3_TH = (Math.acos(-Math.sqrt((Math.cos(d2r(107)) + 0.5) / 1.5)) * 180) / Math.PI;
const H2O_HALF = 104.5 / 2;
const LP_HALF = 57; // idealised lone-pair spread in water (not measurable; drawn for clarity)

const slot = (dir, el, L, extra = {}) => ({
  dir,
  a: el ? 1 : 0,
  lp: 0,
  col: COL[el || 'H'],
  r: RAD[el || 'H'],
  L: L || 1.3,
  dbl: 0,
  ...extra,
});
const lone = (dir) => ({ dir, a: 0, lp: 1, col: COL.H, r: RAD.H, L: 1.2, dbl: 0 });
const gone = (dir) => ({ dir, a: 0, lp: 0, col: COL.O, r: RAD.O, L: 1.45, dbl: 1 });

const CFG = [
  // CH4 — tetrahedral
  {
    cCol: COL.C, cR: RAD.C,
    slots: [
      slot([0, 1, 0], 'H', 1.09 * S),
      slot(dirPol(TET, -60), 'H', 1.09 * S),
      slot(dirPol(TET, 60), 'H', 1.09 * S),
      slot(dirPol(TET, 180), 'H', 1.09 * S),
    ],
  },
  // NH3 — trigonal pyramidal
  {
    cCol: COL.N, cR: RAD.N,
    slots: [
      lone([0, 1, 0]),
      slot(dirPol(NH3_TH, -60), 'H', 1.01 * S),
      slot(dirPol(NH3_TH, 60), 'H', 1.01 * S),
      slot(dirPol(NH3_TH, 180), 'H', 1.01 * S),
    ],
  },
  // H2O — bent
  {
    cCol: COL.O, cR: RAD.O,
    slots: [
      lone([0, Math.cos(d2r(LP_HALF)), Math.sin(d2r(LP_HALF))]),
      slot([-Math.sin(d2r(H2O_HALF)), -Math.cos(d2r(H2O_HALF)), 0], 'H', 0.96 * S),
      slot([Math.sin(d2r(H2O_HALF)), -Math.cos(d2r(H2O_HALF)), 0], 'H', 0.96 * S),
      lone([0, Math.cos(d2r(LP_HALF)), -Math.sin(d2r(LP_HALF))]),
    ],
  },
  // CO2 — linear, two C=O double bonds
  {
    cCol: COL.C, cR: RAD.C,
    slots: [
      gone([0, Math.cos(d2r(LP_HALF)), Math.sin(d2r(LP_HALF))]),
      slot([-1, 0, 0], 'O', 1.16 * S, { dbl: 1 }),
      slot([1, 0, 0], 'O', 1.16 * S, { dbl: 1 }),
      gone([0, Math.cos(d2r(LP_HALF)), -Math.sin(d2r(LP_HALF))]),
    ],
  },
];

const NAMES = [
  { f: 'CH₄', centre: 'Carbon (C)', shape: 'tetrahedral', ang: '109.5°' },
  { f: 'NH₃', centre: 'Nitrogen (N)', shape: 'trigonal pyramidal', ang: '107°' },
  { f: 'H₂O', centre: 'Oxygen (O)', shape: 'bent', ang: '104.5°' },
  { f: 'CO₂', centre: 'Carbon (C)', shape: 'linear', ang: '180°' },
];

// ---------------------------------------------------------------- small vector helpers
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scl = (v, s) => [v[0] * s, v[1] * s, v[2] * s];

// slots 1 & 2 are parametrised by half-angle h and bisector tilt psi (from −Y toward +Z),
// so the measured angle changes monotonically during a morph.
function pairDirs(h, psi) {
  const by = -Math.cos(psi);
  const bz = Math.sin(psi);
  return [
    norm([-Math.sin(h), by * Math.cos(h), bz * Math.cos(h)]),
    norm([Math.sin(h), by * Math.cos(h), bz * Math.cos(h)]),
  ];
}
CFG.forEach((c) => {
  const d1 = c.slots[1].dir;
  const d2 = c.slots[2].dir;
  c.h = Math.acos(Math.max(-1, Math.min(1, dot(d1, d2)))) / 2;
  const m = [d1[0] + d2[0], d1[1] + d2[1], d1[2] + d2[2]];
  c.psi = Math.hypot(...m) < 1e-6 ? 0 : Math.atan2(m[2], -m[1]);
});

function lerpCfg(A, B, k) {
  const pd = pairDirs(lerp(A.h, B.h, k), lerp(A.psi, B.psi, k));
  return {
    cCol: lerp3(A.cCol, B.cCol, k),
    cR: lerp(A.cR, B.cR, k),
    slots: A.slots.map((a, i) => {
      const b = B.slots[i];
      return {
        dir: i === 1 || i === 2 ? pd[i - 1] : norm(lerp3(a.dir, b.dir, k)),
        a: lerp(a.a, b.a, k),
        lp: lerp(a.lp, b.lp, k),
        col: lerp3(a.col, b.col, k),
        r: lerp(a.r, b.r, k),
        L: lerp(a.L, b.L, k),
        dbl: lerp(a.dbl, b.dbl, k),
      };
    }),
  };
}

const ARC_R = 0.62;
const BEADS = 44;

export default {
  title: 'VSEPR — shapes of molecules',
  kind: '3d',
  steps: [
    {
      title: 'Methane: four bond pairs → tetrahedral',
      caption: 'Carbon has four bond pairs. They repel each other equally and spread as far apart as possible in 3D, to the corners of a tetrahedron. Every H–C–H angle is 109.5°, not the 90° a flat drawing suggests.',
      duration: 2,
      camera: { pos: [0.9, 1.5, 7.4], target: [0, -0.05, 0] },
    },
    {
      title: 'Ammonia: one lone pair squeezes the angle',
      caption: 'Nitrogen still has four electron pairs, but one is a lone pair. A lone pair is held only by N, so it spreads wider and pushes harder. The three N–H bonds are squeezed together to 107°: trigonal pyramidal.',
      duration: 2.6,
    },
    {
      title: 'Water: two lone pairs → bent',
      caption: 'Oxygen has two bond pairs and two lone pairs. Lone pair–lone pair repulsion is the strongest of all, so the H–O–H angle closes further to 104.5°. Looking at only the atoms, the shape is bent.',
      duration: 2.6,
      camera: { pos: [1.4, 3.1, 6.8], target: [0, 0.1, 0] },
    },
    {
      title: 'Carbon dioxide: two double bonds → linear',
      caption: 'Carbon in CO₂ has no lone pairs and two bonding regions. Each C=O double bond counts as one region. Two regions sit as far apart as possible, on opposite sides: linear, 180°.',
      duration: 2.6,
      camera: { pos: [0.6, 1.3, 7.8], target: [0, -0.1, 0] },
    },
    {
      title: 'Compare the angles',
      caption: 'More lone pairs mean more squeezing: 109.5° → 107° → 104.5°. CO₂ has only two electron regions, so it goes straight to 180°. Repulsion order: lone pair–lone pair > lone pair–bond pair > bond pair–bond pair.',
      duration: 2.4,
      camera: { pos: [0, 1.7, 11.6], target: [0, -0.35, 0] },
    },
  ],

  setup(ctx) {
    const { kit, THREE, theme } = ctx;

    const sphereGeo = new THREE.SphereGeometry(1, 40, 28);
    const stickGeo = new THREE.CylinderGeometry(1, 1, 1, 20);
    const beadGeo = new THREE.SphereGeometry(1, 12, 8);
    // lone-pair lobe: teardrop, narrow at the nucleus, broad outward, along +Y
    const lobePts = [];
    for (let i = 0; i <= 28; i++) {
      const s = i / 28;
      const r = 0.4 * Math.pow(Math.sin(Math.PI * s), 0.75) * (0.3 + 0.7 * s);
      lobePts.push(new THREE.Vector2(Math.max(r, 0.0001), 0.12 + s * 0.95));
    }
    const lobeGeo = new THREE.LatheGeometry(lobePts, 36);
    const Y = new THREE.Vector3(0, 1, 0);

    function shadow(m) {
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    }

    function makeRig(withShapes) {
      const root = kit.group();
      const holder = kit.group(); // used for overall scale
      holder.add(root);
      const cMat = kit.mat.plastic(0x444444);
      cMat.roughness = 0.35;
      const centre = shadow(new THREE.Mesh(sphereGeo, cMat));
      root.add(centre);
      const stickMat = kit.mat.plastic(0xaeb4bd);
      const slots = [];
      for (let i = 0; i < 4; i++) {
        const aMat = kit.mat.plastic(0xffffff);
        aMat.roughness = 0.35;
        const atom = shadow(new THREE.Mesh(sphereGeo, aMat));
        const stA = shadow(new THREE.Mesh(stickGeo, stickMat));
        const stB = shadow(new THREE.Mesh(stickGeo, stickMat));
        const lobeG = kit.group();
        const lobe = new THREE.Mesh(lobeGeo, kit.mat.ghost(theme.violet, 0.34));
        lobe.renderOrder = 2;
        const eMat = kit.mat.glow(0xe6dcff, 1.1);
        const e1 = new THREE.Mesh(beadGeo, eMat);
        const e2 = new THREE.Mesh(beadGeo, eMat);
        e1.scale.setScalar(0.06);
        e2.scale.setScalar(0.06);
        e1.position.set(-0.1, 0.72, 0);
        e2.position.set(0.1, 0.72, 0);
        lobeG.add(lobe, e1, e2);
        const atomAnchor = kit.group();
        const lobeAnchor = kit.group();
        const bondAnchor = kit.group();
        root.add(atom, stA, stB, lobeG, atomAnchor, lobeAnchor, bondAnchor);
        slots.push({ atom, aMat, stA, stB, lobeG, atomAnchor, lobeAnchor, bondAnchor });
      }
      const arcMat = kit.mat.glow(theme.accent, 1.2);
      const beads = [];
      for (let i = 0; i < BEADS; i++) {
        const b = new THREE.Mesh(beadGeo, arcMat);
        root.add(b);
        beads.push(b);
      }
      const arcAnchor = kit.group();
      root.add(arcAnchor);

      const rig = { holder, root, centre, cMat, slots, beads, arcAnchor, shapes: null };

      if (withShapes) {
        // translucent polyhedra that make the named shape obvious
        const H0 = CFG[0].slots.map((s) => scl(s.dir, s.L));
        const tetGeo = new THREE.BufferGeometry();
        const tv = [];
        [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]].forEach((t) => t.forEach((j) => tv.push(...H0[j])));
        tetGeo.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3));
        tetGeo.computeVertexNormals();
        const tetMat = kit.mat.ghost(theme.flow, 0.13);
        tetMat.side = THREE.DoubleSide;
        const tet = new THREE.Mesh(tetGeo, tetMat);
        const tetEdges = [];
        [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]].forEach(([a, b]) => {
          const ln = kit.line([H0[a], H0[b]], { color: theme.flow });
          tetEdges.push(ln);
        });

        const H1 = CFG[1].slots.map((s) => scl(s.dir, s.L));
        const pyrGeo = new THREE.BufferGeometry();
        const pv = [];
        const O = [0, 0, 0];
        [[H1[1], H1[2], H1[3]], [O, H1[1], H1[2]], [O, H1[2], H1[3]], [O, H1[3], H1[1]]].forEach((t) => t.forEach((p) => pv.push(...p)));
        pyrGeo.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
        pyrGeo.computeVertexNormals();
        const pyrMat = kit.mat.ghost(theme.flow, 0.13);
        pyrMat.side = THREE.DoubleSide;
        const pyr = new THREE.Mesh(pyrGeo, pyrMat);
        const pyrEdges = [];
        [[1, 2], [2, 3], [3, 1]].forEach(([a, b]) => pyrEdges.push(kit.line([H1[a], H1[b]], { color: theme.flow })));
        root.add(tet, pyr, ...tetEdges, ...pyrEdges);
        rig.shapes = { tet, tetMat, tetEdges, pyr, pyrMat, pyrEdges };
      }
      return rig;
    }

    const tmpQ = new THREE.Quaternion();
    const tmpV = new THREE.Vector3();
    const tmpC = new THREE.Color();

    function orient(obj, dir) {
      tmpV.set(dir[0], dir[1], dir[2]);
      tmpQ.setFromUnitVectors(Y, tmpV);
      obj.quaternion.copy(tmpQ);
    }

    // pose a rig from a (possibly interpolated) configuration; returns the bond angle (deg)
    function pose(rig, cfg, arcVis) {
      rig.centre.scale.setScalar(cfg.cR);
      rig.cMat.color.setRGB(cfg.cCol[0], cfg.cCol[1], cfg.cCol[2], THREE.SRGBColorSpace);
      cfg.slots.forEach((c, i) => {
        const s = rig.slots[i];
        const pos = scl(c.dir, c.L);
        // atom
        const av = Math.max(c.a, 0);
        s.atom.visible = av > 0.01;
        s.atom.position.set(...pos);
        s.atom.scale.setScalar(c.r * av);
        s.aMat.color.setRGB(c.col[0], c.col[1], c.col[2], THREE.SRGBColorSpace);
        s.atomAnchor.position.set(...scl(c.dir, c.L + c.r * 0.6));
        // bond stick(s): one stick splits into two for a double bond
        let perp = cross(c.dir, [0, 0, 1]);
        if (Math.hypot(...perp) < 0.2) perp = [1, 0, 0];
        perp = norm(perp);
        const off = c.dbl * 0.085;
        const rad = lerp(0.075, 0.05, c.dbl) * av;
        const mid = scl(c.dir, c.L / 2);
        [[s.stA, 1], [s.stB, -1]].forEach(([st, sg]) => {
          st.visible = av > 0.01;
          st.position.set(mid[0] + perp[0] * off * sg, mid[1] + perp[1] * off * sg, mid[2] + perp[2] * off * sg);
          orient(st, c.dir);
          st.scale.set(rad, c.L, rad);
        });
        s.bondAnchor.position.set(...scl(c.dir, c.L * 0.5));
        // lone pair lobe
        s.lobeG.visible = c.lp > 0.01;
        orient(s.lobeG, c.dir);
        s.lobeG.scale.setScalar(Math.max(c.lp, 0.001));
        s.lobeAnchor.position.set(...scl(c.dir, 0.9));
      });

      // bond-angle arc between slot 1 and slot 2
      const d1 = cfg.slots[1].dir;
      const d2 = cfg.slots[2].dir;
      const ang = Math.acos(Math.max(-1, Math.min(1, dot(d1, d2))));
      let m = [d1[0] + d2[0], d1[1] + d2[1], d1[2] + d2[2]];
      if (Math.hypot(...m) < 0.05) m = [0, -1, 0]; // straight line: draw the arc underneath
      m = norm(m);
      let w = [m[0] - dot(m, d1) * d1[0], m[1] - dot(m, d1) * d1[1], m[2] - dot(m, d1) * d1[2]];
      w = norm(w);
      rig.beads.forEach((b, i) => {
        const t = (ang * i) / (BEADS - 1);
        const ct = Math.cos(t);
        const st = Math.sin(t);
        b.position.set((ct * d1[0] + st * w[0]) * ARC_R, (ct * d1[1] + st * w[1]) * ARC_R, (ct * d1[2] + st * w[2]) * ARC_R);
        b.scale.setScalar(0.032 * arcVis);
        b.visible = arcVis > 0.01;
      });
      rig.arcAnchor.position.set(...scl(m, ARC_R + 0.06));
      return (ang * 180) / Math.PI;
    }

    // ---------------------------------------------------------------- main morphing molecule
    const main = makeRig(true);
    ctx.add(main.holder);

    // ---------------------------------------------------------------- comparison row (step 5)
    const row = kit.group();
    const minis = CFG.map((cfg, i) => {
      const r = makeRig(false);
      r.holder.position.set(-3.9 + i * 2.6, -0.15, 0);
      row.add(r.holder);
      pose(r, cfg, 1);
      const tag = kit.group();
      tag.position.set(-0.8, -1.55, 0);
      r.holder.add(tag);
      r.tag = tag;
      return r;
    });
    ctx.add(row);

    // ---------------------------------------------------------------- labels
    const L = {
      centre: ctx.label(main.centre, 'Carbon (C)', { steps: [0, 1, 2], offset: [-220, 30] }),
      centreCO2: ctx.label(main.centre, 'Carbon (C)', { steps: [3], offset: [-40, -110] }),
      hydrogen: ctx.label(main.slots[0].atomAnchor, 'Hydrogen (H)', { steps: [0], offset: [150, -30] }),
      bond: ctx.label(main.slots[0].bondAnchor, 'Bond pair (2 shared e⁻)', { steps: [0], offset: [-170, -40] }),
      shape0: ctx.label(main.slots[2].atomAnchor, 'Tetrahedron', { steps: [0], offset: [150, 40], color: theme.flow }),
      lp1: ctx.label(main.slots[0].lobeAnchor, 'Lone pair', { steps: [1, 2], offset: [170, -40], color: theme.violet }),
      shape1: ctx.label(main.slots[2].atomAnchor, 'Pyramid', { steps: [1], offset: [150, 40], color: theme.flow }),
      lp2b: ctx.label(main.slots[3].lobeAnchor, 'Lone pair', { steps: [2], offset: [-170, -40], color: theme.violet }),
      dbl: ctx.label(main.slots[2].bondAnchor, 'C=O double bond (counts as one region)', { steps: [3], offset: [120, -80] }),
      oxy: ctx.label(main.slots[1].atomAnchor, 'Oxygen (O)', { steps: [3], offset: [-110, -70] }),
      angle: ctx.label(main.arcAnchor, '109.5°', { steps: [0, 1, 2, 3], offset: [0, 95], color: theme.accent }),
      minis: minis.map((r, i) =>
        ctx.label(r.tag, `${NAMES[i].f}  ${NAMES[i].shape}  ${NAMES[i].ang}`, { steps: [4], offset: [0, 36], color: i === 3 ? theme.ok : theme.accent }),
      ),
    };

    return { main, minis, row, pose, L };
  },

  update(ctx, s, f) {
    const i = f.step;
    const k = f.e;
    const m = Math.min(i, 3);
    const from = CFG[Math.max(Math.min(i - 1, 3), 0)];
    const to = CFG[m];
    const cfg = i === 0 ? CFG[0] : lerpCfg(from, to, i >= 4 ? 1 : k);

    // the main molecule shrinks away as the comparison row appears
    const mainVis = f.track([1, 1, 1, 1, 0]);
    const rowVis = f.track([0, 0, 0, 0, 1]);
    s.main.holder.visible = mainVis > 0.01;
    s.main.holder.scale.setScalar(Math.max(mainVis, 0.001));
    const ang = s.pose(s.main, cfg, 1);

    // slow back-and-forth turn so depth reads, but the angle stays mostly face-on
    s.main.root.rotation.y = f.track([0, 0, 0.3, 0, 0]) + 0.4 * Math.sin(f.time * 0.35);
    s.main.root.rotation.x = 0.06 * Math.sin(f.time * 0.23);

    s.row.visible = rowVis > 0.01;
    s.row.scale.setScalar(Math.max(rowVis, 0.001));
    s.minis.forEach((r, j) => {
      r.holder.scale.setScalar(0.72);
      r.root.rotation.y = 0.45 * Math.sin(f.time * 0.35 + j * 0.8);
    });

    // translucent shape guides
    const sh = s.main.shapes;
    const tv = f.visible([0]);
    const pv = f.visible([1]);
    sh.tet.visible = tv > 0.01;
    sh.tetMat.opacity = 0.025 * tv;
    sh.tetEdges.forEach((l) => { l.visible = tv > 0.01; l.material.opacity = 0.8 * tv; });
    sh.pyr.visible = pv > 0.01;
    sh.pyrMat.opacity = 0.07 * pv;
    sh.pyrEdges.forEach((l) => { l.visible = pv > 0.01; l.material.opacity = 0.8 * pv; });

    // labels
    const near = Math.abs(ang - Math.round(ang)) < 0.05;
    s.L.angle.text = `${near ? Math.round(ang) : ang.toFixed(1)}°`;
    s.L.centre.text = NAMES[Math.min(i, 2)].centre;

    // highlights
    if (i === 1) ctx.highlight([s.main.slots[0].lobeG]);
    if (i === 2) ctx.highlight([s.main.slots[0].lobeG, s.main.slots[3].lobeG]);

    // HUD
    const pairs = [
      ['4', '0'],
      ['3', '1'],
      ['2', '2'],
      ['2', '0'],
    ];
    const formula = ['\\mathrm{CH_4}', '\\mathrm{NH_3}', '\\mathrm{H_2O}', '\\mathrm{CO_2}'];
    const angName = ['H–C–H', 'H–N–H', 'H–O–H', 'O=C=O'];
    if (i <= 3) {
      ctx.hud.remove('cmp1');
      ctx.hud.remove('cmp2');
      ctx.hud.remove('cmp3');
      ctx.hud.remove('cmp4');
      ctx.hud.remove('order');
      const lpTxt = pairs[i][1] === '1' ? '\\text{lone pair}' : '\\text{lone pairs}';
      const bpTxt = i === 3 ? '\\text{bonding regions}' : '\\text{bond pairs}';
      ctx.hud.math('mol', `${formula[i]}:\\;\\; ${pairs[i][0]}\\ ${bpTxt},\\ ${pairs[i][1]}\\ ${lpTxt}`);
      ctx.hud.value('ang', `Bond angle ${angName[i]}`, ang, '°', 1);
      ctx.hud.note('shape', `Shape: ${NAMES[i].shape}`);
      if (i === 3) ctx.hud.note('star', 'Each C=O double bond counts as one bonding region');
      else ctx.hud.remove('star');
      if (i === 1 || i === 2) ctx.hud.math('rep', '\\text{lp–lp} > \\text{lp–bp} > \\text{bp–bp}');
      else ctx.hud.remove('rep');
    } else {
      ['mol', 'ang', 'shape', 'star', 'rep'].forEach((id) => ctx.hud.remove(id));
      ctx.hud.value('cmp1', 'CH₄ (0 lone pairs)', 109.5, '°', 1);
      ctx.hud.value('cmp2', 'NH₃ (1 lone pair)', 107, '°', 1);
      ctx.hud.value('cmp3', 'H₂O (2 lone pairs)', 104.5, '°', 1);
      ctx.hud.value('cmp4', 'CO₂ (2 regions only)', 180, '°', 1);
      ctx.hud.math('order', '\\text{lp–lp} > \\text{lp–bp} > \\text{bp–bp}');
    }
  },
};
