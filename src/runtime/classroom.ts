import * as THREE from 'three/webgpu';
import { float, mix, normalViewGeometry, positionViewDirection, uniform } from 'three/tsl';

// Simple, bold classroom models for school pupils: few parts, plain colours, nothing to puzzle over.
// Handed to scenes as ctx.kit.easy. Everything faces +Z (the camera).

type Col = THREE.ColorRepresentation;

/** One colour per part, the same in every simple scene. */
export const easyColors = {
  membrane: 0xff8f7a,
  jelly: 0xffe2c8,
  nucleus: 0x8b6cf0,
  mitochondria: 0xff8a2b,
  wall: 0x6fb63f,
  chloroplast: 0x2f9e44,
  vacuole: 0x5db8f2,
  er: 0x3f7fe0,
  golgi: 0xf5c518,
  ribosome: 0xe0457b,
  lysosome: 0x37b89a,
  amoeba: 0x3bbfb2,
  bacterium: 0x9c7be8,
};

export interface Clay extends THREE.MeshPhysicalNodeMaterial {
  tint: { value: THREE.Color };
  /** 0..1: fade towards the background, so another part stands out */
  dim: { value: number };
  /** 0..1: lit up */
  glow: { value: number };
  /** 0..1 opacity (see-through clay only) */
  fade: { value: number };
}

/** Plain modelling clay: one clear colour, soft shine. `see` < 1 makes it see-through. */
function clay(c: Col, o: { see?: number; side?: THREE.Side; rough?: number; pale?: Col } = {}): Clay {
  const m = new THREE.MeshPhysicalNodeMaterial({ roughness: o.rough ?? 0.5, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.35, side: o.side ?? THREE.FrontSide }) as Clay;
  const tint = uniform(new THREE.Color(c));
  const pale = uniform(new THREE.Color(o.pale ?? 0xc9d9e2));
  const dim = uniform(0);
  const glow = uniform(0);
  const fade = uniform(o.see ?? 1);
  const rim: any = float(1).sub(normalViewGeometry.dot(positionViewDirection).abs().clamp(0, 1)).pow(2.2);
  m.colorNode = mix(tint as any, pale as any, dim.mul(0.82) as any);
  m.emissiveNode = (tint as any).mul(glow.mul(0.55).add(0.06)).mul(float(1).sub(dim.mul(0.9)));
  if (o.see !== undefined) {
    m.transparent = true;
    m.opacityNode = fade.add(rim.mul(0.45)).clamp(0, 1).mul(fade.greaterThan(0.005).select(float(1), float(0)) as any) as any;
    m.depthWrite = false;
  }
  m.tint = tint as any;
  m.dim = dim as any;
  m.glow = glow as any;
  m.fade = fade as any;
  return m;
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = !m.transparent;
  return o;
}
const group = (...c: THREE.Object3D[]) => {
  const g = new THREE.Group();
  if (c.length) g.add(...c);
  return g;
};
const ball = (r: number, m: THREE.Material, x = 0, y = 0, z = 0) => mesh(new THREE.SphereGeometry(r, 40, 28), m, x, y, z);

/** A part of a model: what to show, and the materials to dim or light up. */
export interface Part extends THREE.Group {
  mats: Clay[];
}
function part(mats: Clay[], ...c: THREE.Object3D[]): Part {
  return Object.assign(group(...c), { mats });
}

/** Rounded rectangle outline (w × h, corner radius r). */
function roundRect<T extends THREE.Path>(path: T, w: number, h: number, r: number): T {
  const x = w / 2, y = h / 2;
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y);
  path.quadraticCurveTo(x, -y, x, -y + r);
  path.lineTo(x, y - r);
  path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y);
  path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, -y + r);
  path.quadraticCurveTo(-x, -y, -x + r, -y);
  return path;
}
function frame(w: number, h: number, t: number, r: number, depth: number, m: THREE.Material) {
  const s = roundRect(new THREE.Shape(), w, h, r);
  s.holes.push(roundRect(new THREE.Path(), w - 2 * t, h - 2 * t, Math.max(r - t, 0.05)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 16 });
  g.translate(0, 0, -depth / 2);
  return mesh(g, m);
}
function plate(w: number, h: number, r: number, depth: number, m: THREE.Material) {
  const g = new THREE.ExtrudeGeometry(roundRect(new THREE.Shape(), w, h, r), { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 16 });
  g.translate(0, 0, -depth / 2);
  return mesh(g, m);
}

/** Nucleus with a window in the front: a dark centre and a few loops of DNA. */
function nucleus(R = 0.8) {
  const skin = clay(easyColors.nucleus, { side: THREE.DoubleSide });
  const inside = clay(0xc9b8ff);
  const core = clay(0x5b3fc4);
  const dna = clay(0xffd34d);
  const open = 0.95; // window half-angle
  const pts: THREE.Vector2[] = [];
  const t = R * 0.12;
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI - (i / 40) * (Math.PI - open);
    pts.push(new THREE.Vector2(Math.max(Math.sin(a) * R, 0), Math.cos(a) * R));
  }
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const r = R - t / 2 + (Math.cos(a) * t) / 2;
    const b = open - (Math.sin(a) * t * 0.5) / R;
    pts.push(new THREE.Vector2(Math.sin(b) * r, Math.cos(b) * r));
  }
  for (let i = 0; i <= 40; i++) {
    const a = open + (i / 40) * (Math.PI - open);
    pts.push(new THREE.Vector2(Math.max(Math.sin(a) * (R - t), 0), Math.cos(a) * (R - t)));
  }
  const shell = mesh(new THREE.LatheGeometry(pts, 64).rotateX(Math.PI / 2), skin);
  const fill = ball(R * 0.82, inside);
  fill.scale.z = 0.62;
  const centre = ball(R * 0.26, core, R * 0.2, -R * 0.12, R * 0.46);
  const loop = new THREE.CatmullRomCurve3(
    [[-0.5, 0.05], [-0.36, 0.36], [-0.12, 0.2], [0.05, 0.44], [0.3, 0.34], [0.5, 0.2], [0.36, 0.1], [-0.05, 0.12], [-0.28, -0.08], [-0.45, -0.22], [-0.2, -0.36], [-0.02, -0.2], [0.02, -0.46], [0.28, -0.44]].map(([x, y]) => new THREE.Vector3(x * R, y * R, R * (0.62 - 0.42 * (x * x + y * y)))),
  );
  const thread = mesh(new THREE.TubeGeometry(loop, 120, R * 0.045, 10), dna);
  return Object.assign(part([skin, inside, core, dna], shell, fill, centre, thread), { radius: R });
}

/** Mitochondrion, cut open: a bean with a wavy fold inside. Long axis X. */
function mitochondrion(L = 1) {
  const skin = clay(easyColors.mitochondria);
  const inside = clay(0xffd9a8);
  const fold = clay(0xd95a0b);
  const R = L * 0.27;
  const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, Math.max(len - 2 * r, 0.01), 12, 32).rotateZ(Math.PI / 2);
  const body = mesh(cap(R, L), skin);
  body.scale.z = 0.75;
  const face = mesh(cap(R * 0.78, L * 0.84), inside, 0, 0, R * 0.34);
  face.scale.z = 0.5;
  const pts: THREE.Vector3[] = [];
  const n = 6;
  for (let i = 0; i <= n * 2; i++) {
    const x = -L * 0.3 + (L * 0.6 * i) / (n * 2);
    pts.push(new THREE.Vector3(x, (Math.floor((i + 1) / 2) % 2 ? 1 : -1) * R * 0.42, R * 0.72 - x * x * 0.25));
  }
  const w = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.6), 120, R * 0.1, 10), fold);
  return part([skin, inside, fold], body, face, w);
}

/** Chloroplast, cut open: a green bean with stacks of coins. Long axis X. */
function chloroplast(L = 0.8) {
  const skin = clay(easyColors.chloroplast);
  const inside = clay(0xa5de7a);
  const coin = clay(0x176b2c);
  const body = ball(L / 2, skin);
  body.scale.set(1, 0.62, 0.45);
  const face = ball(L * 0.42, inside, 0, 0, L * 0.075);
  face.scale.set(1, 0.58, 0.4);
  const p = part([skin, inside, coin], body, face);
  for (const x of [-0.22, 0, 0.22]) for (let i = 0; i < 4; i++) {
    const c = mesh(new THREE.CylinderGeometry(L * 0.085, L * 0.085, L * 0.04, 24), coin, x * L, (i - 1.5) * L * 0.066, L * 0.235 - Math.abs(x) * L * 0.18);
    p.add(c);
  }
  return p;
}

/** The extra parts older pupils learn: ER, ribosomes, Golgi body, lysosomes. Placed round a nucleus at the origin. */
function extras(R = 0.8) {
  const erM = clay(easyColors.er), rib = clay(easyColors.ribosome), gol = clay(easyColors.golgi), lys = clay(easyColors.lysosome);
  const er = part([erM, rib]);
  for (let i = 0; i < 3; i++) {
    const rr = R * 1.22 + i * 0.2;
    const c = new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, j) => {
      const a = -0.95 + (j / 11) * (1.9 - i * 0.25) + i * 0.1;
      const w = rr + Math.sin(j * 1.9 + i) * 0.035;
      return new THREE.Vector3(Math.cos(a) * w, Math.sin(a) * w, 0.06 - i * 0.05);
    }));
    const t = mesh(new THREE.TubeGeometry(c, 80, 0.07, 14), erM);
    t.scale.z = 1.7;
    er.add(t);
    for (let j = 0; j < 8; j++) {
      const q = c.getPoint((j + 0.5) / 8);
      er.add(ball(0.045, rib, q.x + Math.cos(j) * 0.05, q.y + Math.sin(j) * 0.05, q.z + 0.15));
    }
  }
  const golgi = part([gol]);
  for (let i = 0; i < 4; i++) {
    const c = new THREE.CatmullRomCurve3([-1, -0.5, 0, 0.5, 1].map((k) => new THREE.Vector3(k * (0.42 - Math.abs(i - 1.5) * 0.04), (i - 1.5) * 0.15 + k * k * 0.13, 0)));
    const t = mesh(new THREE.TubeGeometry(c, 40, 0.055, 14), gol);
    t.scale.z = 2.2;
    golgi.add(t);
  }
  for (const [x, y] of [[0.55, 0.28], [-0.5, 0.36], [0.3, 0.5]]) golgi.add(ball(0.07, gol, x, y, 0.05));
  const lysosomes = part([lys], ball(0.15, lys, 0, 0, 0), ball(0.12, lys, 0.36, 0.1, 0.02), ball(0.1, lys, 0.14, -0.28, 0));
  return { er, golgi, lysosomes };
}

/** Round animal cell, cut in half and facing you: membrane, jelly, nucleus, mitochondria (and the extra parts, hidden until wanted). */
function animalCell(o: { radius?: number } = {}) {
  const R = o.radius ?? 2.3;
  const memM = clay(easyColors.membrane);
  const jelM = clay(easyColors.jelly);
  // bowl: a thick, shallow dish with a fat round rim
  const dish = mesh(new THREE.SphereGeometry(R, 72, 40, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).rotateX(Math.PI / 2), memM);
  dish.scale.z = 0.5;
  const rim = mesh(new THREE.TorusGeometry(R, 0.14, 24, 120), memM);
  const membrane = part([memM], dish, rim);
  const jel = ball(R - 0.04, jelM, 0, 0, -0.05);
  jel.scale.z = 0.1;
  const jelly = part([jelM], jel);
  const nuc = nucleus(R * 0.36);
  nuc.position.set(-R * 0.16, R * 0.1, 0.32);
  const mito = part([]);
  const place: [number, number, number, number][] = [[0.6, -0.5, 0.5, 1.05], [-0.5, -0.62, -0.35, 0.95], [-0.66, 0.36, 1.2, 0.9], [0.18, 0.72, 0.15, 0.9]];
  for (const [x, y, a, L] of place) {
    const m = mitochondrion(L * (R / 2.3));
    m.position.set(x * R, y * R, 0.24);
    m.rotation.z = a;
    mito.add(m);
    mito.mats.push(...m.mats);
  }
  const x = extras(nuc.radius);
  x.er.position.copy(nuc.position).z = 0.2;
  x.golgi.position.set(R * 0.62, R * 0.22, 0.22);
  x.golgi.rotation.z = -1.1;
  x.lysosomes.position.set(R * 0.12, -R * 0.68, 0.22);
  const root = group(membrane, jelly, nuc, mito, x.er, x.golgi, x.lysosomes);
  return Object.assign(root, { R, membrane, jelly, nucleus: nuc, mito, er: x.er, golgi: x.golgi, lysosomes: x.lysosomes, basic: [membrane, jelly, nuc, mito] as Part[], extra: [x.er, x.golgi, x.lysosomes] as Part[] });
}

/** Box-shaped plant cell facing you: wall, membrane, jelly, big vacuole, nucleus, chloroplasts, mitochondria. */
function plantCell(o: { width?: number; height?: number } = {}) {
  const W = o.width ?? 5, H = o.height ?? 3.6;
  const wallM = clay(easyColors.wall), memM = clay(0xcbe68a), jelM = clay(0xf0f8d8), vacM = clay(easyColors.vacuole);
  const wall = part([wallM], frame(W, H, 0.26, 0.5, 1.0, wallM), mesh(plate(W - 0.2, H - 0.2, 0.4, 0.1, wallM).geometry, wallM, 0, 0, -0.5));
  const membrane = part([memM], frame(W - 0.56, H - 0.56, 0.1, 0.34, 0.8, memM));
  const jelly = part([jelM], mesh(plate(W - 0.62, H - 0.62, 0.3, 0.1, jelM).geometry, jelM, 0, 0, -0.36));
  // a plump water bag: a ball squared off at the sides
  const vg = new THREE.SphereGeometry(1, 64, 40);
  const vp = vg.attributes.position;
  const sq = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.62);
  for (let i = 0; i < vp.count; i++) vp.setXYZ(i, sq(vp.getX(i)) * W * 0.27, sq(vp.getY(i)) * H * 0.25, vp.getZ(i) * 0.4);
  vg.computeVertexNormals();
  const vac = mesh(vg, vacM);
  const vacuole = part([vacM], vac);
  vacuole.position.set(W * 0.09, -H * 0.02, 0.0);
  const nuc = nucleus(0.52);
  nuc.position.set(-W * 0.31, H * 0.2, 0.1);
  const chloro = part([]);
  for (const [x, y, a] of [[-0.31, -0.22, 0.9], [-0.1, -0.36, 0.1], [0.13, -0.36, -0.15], [0.36, -0.29, 0.7], [0.385, 0.06, 1.5], [0.28, 0.345, 0.2], [0.04, 0.36, -0.1]]) {
    const c = chloroplast(0.78);
    c.position.set(x * W, y * H, 0.12);
    c.rotation.z = a;
    chloro.add(c);
    chloro.mats.push(...c.mats);
  }
  const mito = part([]);
  for (const [x, y, a] of [[-0.4, -0.02, 1.4], [-0.15, 0.36, 0.5]]) {
    const m = mitochondrion(0.55);
    m.position.set(x * W, y * H, 0.1);
    m.rotation.z = a;
    mito.add(m);
    mito.mats.push(...m.mats);
  }
  const root = group(wall, membrane, jelly, vacuole, nuc, chloro, mito);
  return Object.assign(root, { W, H, wall, membrane, jelly, vacuole, vac, nucleus: nuc, chloro, mito, basic: [wall, membrane, jelly, vacuole, nuc, chloro, mito] as Part[] });
}

/** A little plant in a pot. `.droop(k)`: 0 = standing tall, 1 = wilted. */
function pottedPlant() {
  const potM = clay(0xd9774a), soil = clay(0x5b3a26), green = clay(0x43a047), dry = new THREE.Color(0xb6a23c), fresh = new THREE.Color(0x43a047);
  const g = group();
  g.add(mesh(new THREE.LatheGeometry([[0, -0.9], [0.5, -0.9], [0.66, 0], [0.74, 0], [0.74, 0.16], [0.62, 0.16], [0.6, 0.04], [0, 0.04]].map(([x, y]) => new THREE.Vector2(x, y)), 48), potM));
  g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 40), soil, 0, 0.08, 0));
  const joints: THREE.Group[] = [];
  const leaves: THREE.Group[] = [];
  let parent: THREE.Object3D = g;
  const N = 6, seg = 0.36;
  for (let i = 0; i < N; i++) {
    const j = new THREE.Group();
    j.position.y = i ? seg : 0.1;
    parent.add(j);
    const r = 0.085 - i * 0.008;
    j.add(mesh(new THREE.CapsuleGeometry(r, seg, 6, 16), green, 0, seg / 2, 0));
    if (i > 0) {
      const lf = new THREE.Group();
      lf.position.y = seg * 0.4;
      const side = i % 2 ? 1 : -1;
      lf.userData.side = side;
      const l = mesh(new THREE.SphereGeometry(0.5, 28, 18), green, side * 0.5, 0, 0);
      l.scale.set(1, 0.14, 0.5);
      lf.add(l);
      lf.rotation.z = side * 0.45;
      j.add(lf);
      leaves.push(lf);
    }
    joints.push(j);
    parent = j;
  }
  const tip = mesh(new THREE.SphereGeometry(0.34, 28, 18), green, 0, seg + 0.28, 0);
  tip.scale.set(0.5, 1, 0.2);
  parent.add(tip);
  const droop = (k: number) => {
    joints.forEach((j, i) => (j.rotation.z = -k * (0.12 + i * 0.1)));
    leaves.forEach((l) => (l.rotation.z = l.userData.side * (0.45 - k * 1.35)));
    green.tint.value.copy(fresh).lerp(dry, k * 0.75);
  };
  droop(0);
  return Object.assign(g, { droop });
}

/** A smiling-bright sun with rays. `.spin(time)` */
function sun(R = 0.6) {
  const m = clay(0xffc928);
  m.glow.value = 0.9;
  const g = group(ball(R, m));
  const rays = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const c = mesh(new THREE.ConeGeometry(R * 0.16, R * 0.5, 16), m, Math.cos(a) * R * 1.42, Math.sin(a) * R * 1.42, 0);
    c.rotation.z = a - Math.PI / 2;
    rays.add(c);
  }
  g.add(rays);
  g.traverse((o) => (o.castShadow = false));
  return Object.assign(g, { spin: (t: number) => (rays.rotation.z = t * 0.3) });
}

/** A fat, friendly arrow from a to b. */
function arrow(a: [number, number, number], b: [number, number, number], c: Col = 0x263442, r = 0.07) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const m = clay(c, { see: 1 });
  const L = A.distanceTo(B);
  const head = Math.min(r * 4.5, L * 0.45);
  const g = group(mesh(new THREE.CylinderGeometry(r, r, L - head, 20), m, 0, (L - head) / 2, 0), mesh(new THREE.ConeGeometry(r * 2.5, head, 28), m, 0, L - head / 2, 0));
  g.position.copy(A);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return Object.assign(g, { mat: m });
}

/** Make one part stand out: dims every part except `on` by k (0..1). */
function spotlight(all: Part[], on: Part[], k: number, pulse = 0) {
  for (const p of all) {
    const mine = on.includes(p);
    for (const m of p.mats) {
      m.dim.value = mine ? 0 : k;
      m.glow.value = mine ? k * (0.25 + 0.2 * pulse) : 0;
    }
  }
}

export const easyKit = { colors: easyColors, clay, part, ball, nucleus, mitochondrion, chloroplast, animalCell, plantCell, pottedPlant, sun, arrow, spotlight, frame, plate, mesh };
