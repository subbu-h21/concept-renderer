import * as THREE from 'three/webgpu';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { materials } from './kit3d';

// Detailed machine elements for the 3D kit: bevel gears, road wheels, roller bearings, bolts.
// All have their axis along +Z.

type Mat = THREE.Material;
const CREASE = THREE.MathUtils.degToRad(32);

function solid(g: THREE.BufferGeometry, material: Mat) {
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Closed (radius, z) profile turned about Z. */
function turned(profile: [number, number][], segments = 72) {
  let area = 0;
  profile.forEach(([x1, y1], i) => {
    const [x2, y2] = profile[(i + 1) % profile.length];
    area += x1 * y2 - x2 * y1;
  });
  const pts = area < 0 ? [...profile].reverse() : profile;
  const g = new THREE.LatheGeometry([...pts, pts[0]].map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), segments);
  g.rotateX(Math.PI / 2); // lathe axis Y -> Z
  return toCreasedNormals(g, CREASE);
}

export interface BevelGearOptions {
  teeth: number;
  /** Teeth of the gear it meshes with (shafts at 90°). Sets the pitch cone. */
  mate: number;
  /** Module at the outer end (pitch diameter / teeth). Both gears of a pair must use the same one. */
  module?: number;
  /** Tooth length along the cone. Default 0.3 × cone distance. */
  face?: number;
  /** Bore radius. */
  bore?: number;
  /** Solid metal behind the teeth. */
  backing?: number;
  hubRadius?: number;
  hubLength?: number;
  /** Spiral angle in degrees (0 = straight teeth). Mating gears need opposite signs. */
  spiral?: number;
  material?: Mat;
}

/**
 * Bevel gear: true involute teeth on the back cone, tapering to the apex. The **apex is at the origin** and the
 * gear sits towards +Z, so two mating gears mesh when both are placed at the same point with their axes at 90°.
 * A tooth is centred on local +X. userData: pitchRadius, pitchAngle, coneDistance, teeth, backZ, pitchZ.
 */
export function bevelGear(o: BevelGearOptions) {
  const z = Math.max(6, Math.round(o.teeth));
  const m = o.module ?? 0.1;
  const a = THREE.MathUtils.degToRad(20);
  const delta = Math.atan2(z, o.mate);
  const sinD = Math.sin(delta), cosD = Math.cos(delta);
  const rp = (m * z) / 2;
  const Re = rp / sinD;
  const F = Math.min(o.face ?? Re * 0.3, Re * 0.6);
  // Tredgold: the teeth are those of a virtual spur gear wrapped on the back cone
  const rv = rp / cosD;
  const rb = rv * Math.cos(a), ra = rv + m * 0.95, rf = Math.max(rv - m * 1.15, rv * 0.3);
  const inv = (x: number) => Math.tan(x) - x;
  const beta = (Math.PI * cosD) / (2 * z) + inv(a) - (0.03 * m) / rv;
  const r0 = Math.max(rb, rf);
  const N = 5;
  const flank: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const r = r0 + ((ra - r0) * i) / N;
    flank.push([r, Math.max(beta - (r > rb ? inv(Math.acos(rb / r)) : 0), 0.004)]);
  }
  if (rf < rb) flank.unshift([rf, beta]);
  // one ring of points: [distance on the back cone, angle about the axis]
  const ring: [number, number][] = [];
  for (let k = 0; k < z; k++) {
    const c = (2 * Math.PI * k) / z;
    for (const [r, off] of flank) ring.push([r, c - off / cosD]);
    ring.push([ra, c]);
    for (let i = flank.length - 1; i >= 0; i--) ring.push([flank[i][0], c + flank[i][1] / cosD]);
    const g0 = c + beta / cosD, g1 = c + (2 * Math.PI) / z - beta / cosD;
    for (let j = 1; j < 3; j++) ring.push([rf, g0 + ((g1 - g0) * j) / 3]);
  }
  const apexZ = Re / cosD;
  const at = (rho: number, s: number): [number, number] => [rho * cosD * s, (apexZ - rho * sinD) * s];
  const tanB = Math.tan(THREE.MathUtils.degToRad(o.spiral ?? 0));
  const twist = (s: number) => (tanB * Math.log(s)) / sinD;
  const sToe = 1 - F / Re;

  type Ring = { r: (i: number) => number; z: (i: number) => number; tw: number };
  const circleRing = (r: number, zz: number, tw: number): Ring => ({ r: () => r, z: () => zz, tw });
  const bore = o.bore ?? rp * 0.3;
  const [rRootH, zRootH] = at(rf * 0.985, 1);
  const [rRootT, zRootT] = at(rf * 0.985, sToe);
  const zBack = zRootH + (o.backing ?? m * 0.8);
  const hubR = Math.min(Math.max(o.hubRadius ?? bore * 1.6, bore * 1.05), rRootH);
  const zHub = zBack + (o.hubLength ?? 0);
  const rings: Ring[] = [circleRing(bore, zHub, 0)];
  if (zHub > zBack) rings.push(circleRing(hubR, zHub, 0), circleRing(hubR, zBack, 0));
  rings.push(circleRing(rRootH, zBack, 0), circleRing(rRootH, zRootH, 0));
  const S = o.spiral ? 8 : 1;
  for (let i = 0; i <= S; i++) {
    const s = 1 + ((sToe - 1) * i) / S;
    rings.push({ r: (j) => at(ring[j][0], s)[0], z: (j) => at(ring[j][0], s)[1], tw: twist(s) });
  }
  rings.push(circleRing(rRootT, zRootT, twist(sToe)), circleRing(bore, zRootT, twist(sToe)));
  rings.push(rings[0]);

  const P = ring.length;
  const pt = (R: Ring, j: number) => {
    const ang = ring[j][1] + R.tw, r = R.r(j);
    return new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, R.z(j));
  };
  const tri: number[] = [];
  const cols = rings.map((R) => Array.from({ length: P }, (_, j) => pt(R, j)));
  let volume = 0;
  const push = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3) => {
    const n = q.clone().sub(p).cross(r.clone().sub(p));
    if (n.lengthSq() < 1e-16) return;
    volume += p.dot(q.clone().cross(r));
    tri.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z);
  };
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < P; j++) {
      const k = (j + 1) % P;
      push(cols[i][j], cols[i][k], cols[i + 1][k]);
      push(cols[i][j], cols[i + 1][k], cols[i + 1][j]);
    }
  if (volume < 0)
    for (let i = 0; i < tri.length; i += 9)
      for (let c = 0; c < 3; c++) [tri[i + 3 + c], tri[i + 6 + c]] = [tri[i + 6 + c], tri[i + 3 + c]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  g.computeVertexNormals();
  const mesh = solid(toCreasedNormals(g, CREASE), o.material ?? materials.steel());
  mesh.userData = { pitchRadius: rp, pitchAngle: delta, coneDistance: Re, teeth: z, backZ: zHub, plateZ: zBack, pitchZ: Re * cosD, rootRadius: rRootH };
  return mesh;
}

/** Road wheel: tyre with tread, alloy rim with spokes, hub and nuts. Axis Z, outer face towards +Z; spin with rotation.z. */
export function wheel(o: { radius?: number; width?: number; spokes?: number; tyre?: Mat; rim?: Mat } = {}) {
  const R = o.radius ?? 0.31, w = o.width ?? R * 0.66, n = o.spokes ?? 5;
  const rubber = o.tyre ?? new THREE.MeshStandardNodeMaterial({ color: 0x24272b, roughness: 0.86 });
  const alloy = o.rim ?? new THREE.MeshStandardNodeMaterial({ color: 0xc3c8cf, metalness: 0.85, roughness: 0.32 });
  const dark = new THREE.MeshStandardNodeMaterial({ color: 0x34383e, metalness: 0.7, roughness: 0.5 });
  const group = new THREE.Group();
  // tyre: rounded sidewalls, flat tread with three grooves
  const gd = R * 0.028, tread: [number, number][] = [];
  for (const c of [-0.22, 0, 0.22]) tread.push([R, (c - 0.032) * w], [R - gd, (c - 0.022) * w], [R - gd, (c + 0.022) * w], [R, (c + 0.032) * w]);
  const side: [number, number][] = [[0.67, 0.4], [0.72, 0.455], [0.8, 0.495], [0.88, 0.5], [0.94, 0.48], [0.975, 0.445], [0.994, 0.4]];
  const prof: [number, number][] = [
    ...side.map(([r, y]) => [r * R, -y * w] as [number, number]),
    [R, -0.36 * w], ...tread, [R, 0.36 * w],
    ...side.slice().reverse().map(([r, y]) => [r * R, y * w] as [number, number]),
  ];
  group.add(solid(turned(prof, 96), rubber));
  // shoulder tread blocks: shallow, part of the tyre's surface
  const blocks = 46;
  const lug = new THREE.InstancedMesh(new THREE.BoxGeometry(R * 0.05, (Math.PI * 2 * R * 0.62) / blocks, w * 0.13), rubber, blocks * 2);
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < blocks; i++)
    for (const s of [0, 1]) {
      const ang = ((i + s * 0.5) / blocks) * Math.PI * 2;
      const r = R * 0.963;
      q.setFromEuler(e.set(0, 0, ang));
      lug.setMatrixAt(i * 2 + s, mt.compose(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, (s ? 1 : -1) * w * 0.385), q, one));
    }
  lug.castShadow = lug.receiveShadow = true;
  group.add(lug);
  // rim barrel and lip
  group.add(solid(turned([[0.6 * R, -0.42 * w], [0.685 * R, -0.43 * w], [0.685 * R, -0.36 * w], [0.64 * R, -0.3 * w], [0.64 * R, 0.3 * w], [0.685 * R, 0.36 * w], [0.685 * R, 0.43 * w], [0.6 * R, 0.4 * w]], 72), alloy));
  // spoked face
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 0.625 * R, 0, Math.PI * 2, false);
  const half = Math.PI / n;
  for (let k = 0; k < n; k++) {
    const c = (k / n) * Math.PI * 2 + half;
    const p = new THREE.Path();
    const aIn = half * 0.42, aOut = half * 0.74;
    p.absarc(0, 0, 0.56 * R, c - aOut, c + aOut, false);
    p.absarc(0, 0, 0.27 * R, c + aIn, c - aIn, true);
    p.closePath();
    shape.holes.push(p);
  }
  const fg = new THREE.ExtrudeGeometry(shape, { depth: 0.1 * w, bevelEnabled: true, bevelSize: 0.012 * R, bevelThickness: 0.03 * w, bevelSegments: 2, curveSegments: 20 });
  fg.translate(0, 0, 0.2 * w);
  group.add(solid(toCreasedNormals(fg, CREASE), alloy));
  // dark backing (the drum/disc behind the spokes), hub cap, nuts
  const back = solid(turned([[0, -0.05 * w], [0.5 * R, -0.05 * w], [0.5 * R, 0.05 * w], [0, 0.05 * w]], 48), dark);
  const cap = solid(turned([[0, 0.3 * w], [0.1 * R, 0.3 * w], [0.1 * R, 0.4 * w], [0.07 * R, 0.43 * w], [0, 0.43 * w]], 32), dark);
  group.add(back, cap);
  const nuts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) {
    const g = new THREE.CylinderGeometry(0.036 * R, 0.036 * R, 0.12 * w, 6);
    g.rotateX(Math.PI / 2);
    const c = (k / n) * Math.PI * 2;
    g.translate(Math.cos(c) * 0.19 * R, Math.sin(c) * 0.19 * R, 0.36 * w);
    nuts.push(g);
  }
  group.add(solid(toCreasedNormals(mergeGeometries(nuts)!, CREASE), dark));
  group.userData = { radius: R, width: w };
  return group;
}

/** Roller bearing, axis Z, centred. `inner`/`outer` are radii. Call `bearing.userData.spin(shaftAngle)` in update. */
export function bearing(o: { inner: number; outer: number; width?: number; rollers?: number; taper?: number; material?: Mat }) {
  const { inner: ri, outer: ro } = o;
  const w = o.width ?? (ro - ri) * 0.9, n = o.rollers ?? 16;
  const t = ro - ri, rr = t * 0.21, rm = (ri + ro) / 2;
  const steel = o.material ?? new THREE.MeshStandardNodeMaterial({ color: 0xd2d6dc, metalness: 1, roughness: 0.2 });
  const cageMat = new THREE.MeshStandardNodeMaterial({ color: 0xb08a4a, metalness: 0.9, roughness: 0.45 });
  const g = new THREE.Group();
  const innerRace = solid(turned([[ri, -w / 2], [ri + t * 0.27, -w / 2], [ri + t * 0.27, w / 2], [ri, w / 2]]), steel);
  const outerRace = solid(turned([[ro - t * 0.25, -w / 2], [ro, -w / 2], [ro, w / 2], [ro - t * 0.25, w / 2]]), steel);
  const rollers = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) {
    const c = new THREE.CylinderGeometry(rr * 0.92, rr, w * 0.82, 14);
    c.rotateX(Math.PI / 2);
    const a = (k / n) * Math.PI * 2;
    c.translate(Math.cos(a) * rm, Math.sin(a) * rm, 0);
    geos.push(c);
  }
  rollers.add(solid(toCreasedNormals(mergeGeometries(geos)!, CREASE), steel));
  for (const s of [-1, 1]) rollers.add(solid(turned([[rm - rr * 0.55, s * w * 0.43], [rm + rr * 0.55, s * w * 0.43], [rm + rr * 0.55, s * w * 0.48], [rm - rr * 0.55, s * w * 0.48]]), cageMat));
  g.add(innerRace, outerRace, rollers);
  g.userData.spin = (angle: number) => {
    innerRace.rotation.z = angle;
    rollers.rotation.z = angle * 0.42; // rollers roll between the races at a bit under half shaft speed
  };
  return g;
}

/** Hex bolt, axis Z: head sits on z=0 facing +Z, shank goes to −Z. */
export function bolt(o: { radius?: number; length?: number; material?: Mat } = {}) {
  const r = o.radius ?? 0.04, L = o.length ?? r * 4;
  const head = new THREE.CylinderGeometry(r * 1.85, r * 1.85, r * 1.2, 6);
  head.rotateX(Math.PI / 2);
  head.translate(0, 0, r * 0.75);
  const washer = new THREE.CylinderGeometry(r * 2.2, r * 2.2, r * 0.25, 24);
  washer.rotateX(Math.PI / 2);
  washer.translate(0, 0, r * 0.12);
  const shank = new THREE.CylinderGeometry(r, r, L, 18);
  shank.rotateX(Math.PI / 2);
  shank.translate(0, 0, -L / 2);
  return solid(toCreasedNormals(mergeGeometries([head, washer, shank].map((g) => g.toNonIndexed()))!, CREASE), o.material ?? materials.darkSteel());
}
