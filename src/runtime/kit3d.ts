import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraProjectionMatrix,
  cameraWorldMatrix,
  color as tslColor,
  cos,
  dot,
  float,
  fract,
  mix,
  modelViewMatrix,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { cellKit } from './cells';
import { easyKit } from './classroom';
import { bearing, bevelGear, bolt, wheel } from './machine';
import { theme } from './theme';
import type { Vec3 } from './types';

// The 3D construction kit handed to scenes as ctx.kit. The point of the kit is
// that generated scenes describe *engineering intent* (a 24-tooth gear, a
// piston turned from this profile, cut in half) and the kit turns that into
// geometry that looks machined rather than hand-placed.

type Mat = THREE.Material;
const CREASE = THREE.MathUtils.degToRad(32);

const toV3 = (v: Vec3 | THREE.Vector3) => (v instanceof THREE.Vector3 ? v.clone() : new THREE.Vector3(...v));

// ---------------------------------------------------------------- materials

function std(params: Record<string, unknown>) {
  return new THREE.MeshStandardNodeMaterial(params as any);
}
function phys(params: Record<string, unknown>) {
  return new THREE.MeshPhysicalNodeMaterial(params as any);
}

export const materials = {
  steel: () => std({ color: 0xb9bec6, metalness: 1, roughness: 0.3 }),
  darkSteel: () => std({ color: 0x6f757d, metalness: 1, roughness: 0.42 }),
  castIron: () => std({ color: 0x4a4e55, metalness: 0.8, roughness: 0.58 }),
  aluminium: () => std({ color: 0xd8dbe0, metalness: 1, roughness: 0.22 }),
  brass: () => std({ color: 0xd4a94f, metalness: 1, roughness: 0.3 }),
  copper: () => std({ color: 0xd07a4a, metalness: 1, roughness: 0.3 }),
  rubber: () => std({ color: 0x1c1e21, metalness: 0, roughness: 0.88 }),
  friction: () => std({ color: 0x6e5440, metalness: 0, roughness: 0.95 }),
  plastic: (c: THREE.ColorRepresentation = 0xe8e8e8) => std({ color: c, metalness: 0, roughness: 0.45 }),
  /** Glossy painted metal, e.g. a caliper body. */
  paint: (c: THREE.ColorRepresentation = 0xc0392b) =>
    phys({ color: c, metalness: 0.15, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  /** See-through shell for showing what's inside. */
  ghost: (c: THREE.ColorRepresentation = 0xbfd6ff, opacity = 0.16) =>
    phys({ color: c, metalness: 0, roughness: 0.1, transparent: true, opacity, depthWrite: false }),
  /** Fluid / gas fill. */
  fluid: (c: THREE.ColorRepresentation = theme.flow, opacity = 0.75) =>
    phys({
      color: c,
      emissive: c,
      emissiveIntensity: 0.25,
      metalness: 0,
      roughness: 0.15,
      transparent: opacity < 1,
      opacity,
    }),
  /** Self-lit accent (indicators, highlighted parts). */
  glow: (c: THREE.ColorRepresentation = theme.accent, intensity = 1.6) =>
    std({ color: c, emissive: c, emissiveIntensity: intensity, metalness: 0, roughness: 0.5 }),
  /** CAD-style hatched cut face used by section views. */
  section: (c: THREE.ColorRepresentation = theme.section, hatch: THREE.ColorRepresentation = theme.sectionHatch) => {
    const m = std({ metalness: 0.1, roughness: 0.7, side: THREE.DoubleSide });
    const density = uniform(26);
    const stripe = step(float(0.72), fract(dot(positionWorld, vec3(1, 1, 1)).mul(density)));
    m.colorNode = mix(tslColor(new THREE.Color(c)), tslColor(new THREE.Color(hatch)), stripe);
    (m as any).userData = { density };
    return m;
  },
};

// ---------------------------------------------------------------- geometry

export interface RevolveOptions {
  segments?: number;
  /** Remove a wedge of this many degrees to reveal the inside (section view). 0 = full part. */
  cut?: number;
  /** Rotate the cut wedge around the axis (degrees). Default places the opening toward +Z. */
  cutRotation?: number;
  material?: Mat;
  capMaterial?: Mat;
}

function signedArea(pts: [number, number][]) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

/**
 * A turned part: a closed (radius, height) profile revolved around the Y axis.
 * Pistons, drums, cylinders, bores, shafts, nuts, pulleys. `cut` makes it a section view.
 */
function revolve(profile: [number, number][], opts: RevolveOptions = {}) {
  const pts = profile.map(([r, y]) => [Math.max(r, 0), y] as [number, number]);
  if (signedArea(pts) < 0) pts.reverse();
  const cut = THREE.MathUtils.degToRad(opts.cut ?? 0);
  const segments = opts.segments ?? 96;
  const phiLength = Math.PI * 2 - cut;
  // Lathe places phi=0 on +Z. Centre the removed wedge on +Z (toward the default camera).
  const phiStart = cut / 2 + THREE.MathUtils.degToRad(opts.cutRotation ?? 0);
  const closed = [...pts, pts[0]].map(([r, y]) => new THREE.Vector2(r, y));
  const lathe = new THREE.LatheGeometry(closed, Math.max(8, Math.round(segments * (phiLength / (Math.PI * 2)))), phiStart, phiLength);
  const body = new THREE.Mesh(toCreasedNormals(lathe, CREASE), opts.material ?? materials.steel());
  body.castShadow = body.receiveShadow = true;
  if (!cut) return body;

  const group = new THREE.Group();
  group.add(body);
  const shape = new THREE.Shape(pts.map(([r, y]) => new THREE.Vector2(r, y)));
  const capMat = opts.capMaterial ?? materials.section();
  for (const phi of [phiStart, phiStart + phiLength]) {
    const g = new THREE.ShapeGeometry(shape);
    g.rotateY(-Math.PI / 2);
    g.rotateY(phi);
    const cap = new THREE.Mesh(g, capMat);
    cap.castShadow = cap.receiveShadow = true;
    group.add(cap);
  }
  return group;
}

/** Straight extrusion of a 2D outline (in XY) along Z, centred on Z=0, with soft bevels. */
function extrude(
  outline: [number, number][] | THREE.Shape,
  opts: { depth?: number; bevel?: number; holes?: [number, number][][]; material?: Mat; curveSegments?: number } = {},
) {
  const shape = outline instanceof THREE.Shape ? outline : new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of opts.holes ?? []) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const depth = opts.depth ?? 0.2;
  const bevel = opts.bevel ?? Math.min(0.02, depth * 0.15);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth - bevel * 2, 0.001),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: opts.curveSegments ?? 24,
  });
  g.translate(0, 0, -depth / 2 + bevel);
  const m = new THREE.Mesh(toCreasedNormals(g, CREASE), opts.material ?? materials.steel());
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Circle helper for outlines/holes: returns points of a circle (or arc) as [x,y][]. */
function circle(r: number, cx = 0, cy = 0, n = 48, a0 = 0, a1 = Math.PI * 2) {
  const out: [number, number][] = [];
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const count = full ? n : n + 1;
  for (let i = 0; i < count; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

/** Annular sector outline (for extrude): radii r1<r2, angles in degrees, counter-clockwise from +X. */
function arcBand(r1: number, r2: number, a0deg: number, a1deg: number, n = 40): [number, number][] {
  const a0 = THREE.MathUtils.degToRad(a0deg);
  const a1 = THREE.MathUtils.degToRad(a1deg);
  const outer = circle(r2, 0, 0, n, a0, a1);
  const inner = circle(r1, 0, 0, n, a0, a1).reverse();
  return [...outer, ...inner];
}

export interface GearOptions {
  teeth: number;
  /** Module (pitch diameter / teeth). */
  module?: number;
  width?: number;
  bore?: number;
  pressureAngle?: number;
  material?: Mat;
}

/** Involute spur gear, axis along Z. userData.pitchRadius is set for meshing maths. */
function gear(opts: GearOptions) {
  const z = Math.max(6, Math.round(opts.teeth));
  const m = opts.module ?? 0.1;
  const a = THREE.MathUtils.degToRad(opts.pressureAngle ?? 20);
  const rp = (m * z) / 2;
  const rb = rp * Math.cos(a);
  const ra = rp + m;
  const rf = Math.max(rp - 1.25 * m, m * 0.5);
  const inv = (x: number) => Math.tan(x) - x;
  const beta = Math.PI / (2 * z) + inv(a);
  const N = 7;
  const pts: [number, number][] = [];
  const polar = (r: number, ang: number): [number, number] => [Math.cos(ang) * r, Math.sin(ang) * r];
  const r0 = Math.max(rb, rf);
  const flank: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const r = r0 + ((ra - r0) * i) / N;
    const phi = r > rb ? inv(Math.acos(rb / r)) : 0;
    flank.push([r, Math.max(beta - phi, 0.0005)]);
  }
  for (let k = 0; k < z; k++) {
    const c = (2 * Math.PI * k) / z;
    if (rf < rb) pts.push(polar(rf, c - beta));
    for (const [r, off] of flank) pts.push(polar(r, c - off));
    for (let i = flank.length - 1; i >= 0; i--) pts.push(polar(flank[i][0], c + flank[i][1]));
    if (rf < rb) pts.push(polar(rf, c + beta));
    const a0 = c + beta;
    const a1 = c + (2 * Math.PI) / z - beta;
    for (let j = 1; j < 4; j++) pts.push(polar(rf, a0 + ((a1 - a0) * j) / 4));
  }
  const holes = opts.bore ? [circle(opts.bore / 2)] : [];
  const mesh = extrude(pts, { depth: opts.width ?? m * 4, bevel: m * 0.06, holes, material: opts.material ?? materials.steel() });
  mesh.userData.pitchRadius = rp;
  mesh.userData.teeth = z;
  return mesh;
}

class HelixCurve extends THREE.Curve<THREE.Vector3> {
  constructor(public radius: number, public length: number, public turns: number) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const a = t * this.turns * Math.PI * 2;
    return target.set(Math.cos(a) * this.radius, t * this.length, Math.sin(a) * this.radius);
  }
}

/** Coil spring along +Y from 0 to length. Call spring.setLength(L) every frame to compress it. */
function spring(opts: { radius?: number; wire?: number; turns?: number; length?: number; material?: Mat }) {
  const radius = opts.radius ?? 0.2;
  const wire = opts.wire ?? radius * 0.12;
  const turns = opts.turns ?? 8;
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), opts.material ?? materials.darkSteel()) as THREE.Mesh & {
    setLength(l: number): void;
  };
  mesh.castShadow = mesh.receiveShadow = true;
  let current = -1;
  const cache = new Map<number, THREE.BufferGeometry>();
  mesh.setLength = (l: number) => {
    const key = Math.round(Math.max(l, wire * turns * 1.05) * 400) / 400;
    if (key === current) return;
    current = key;
    let g = cache.get(key);
    if (!g) {
      g = new THREE.TubeGeometry(new HelixCurve(radius, key, turns), Math.round(turns * 28), wire, 10, false);
      if (cache.size > 64) {
        const first = cache.keys().next().value!;
        cache.get(first)!.dispose();
        cache.delete(first);
      }
      cache.set(key, g);
    }
    mesh.geometry = g;
  };
  mesh.setLength(opts.length ?? 1);
  return mesh;
}

/** Tube through points (smooth curve). Returns the mesh; mesh.userData.curve is the path (for flow()). */
function pipe(points: Vec3[], opts: { radius?: number; material?: Mat; closed?: boolean; tension?: number } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), opts.closed ?? false, 'catmullrom', opts.tension ?? 0.15);
  const g = new THREE.TubeGeometry(curve, Math.max(32, points.length * 24), opts.radius ?? 0.05, 16, opts.closed ?? false);
  const m = new THREE.Mesh(g, opts.material ?? materials.steel());
  m.castShadow = m.receiveShadow = true;
  m.userData.curve = curve;
  return m;
}

/** Polyline path with sharp corners — for pipe runs that follow straight segments. */
function path(points: Vec3[]) {
  const cp = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < points.length - 1; i++) cp.add(new THREE.LineCurve3(new THREE.Vector3(...points[i]), new THREE.Vector3(...points[i + 1])));
  return cp;
}

function box(size: Vec3, opts: { radius?: number; material?: Mat } = {}) {
  const r = opts.radius ?? Math.min(...size) * 0.08;
  const m = new THREE.Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 4, r), opts.material ?? materials.steel());
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Solid or hollow cylinder along Y, centred at origin, with small chamfers. */
function cylinder(opts: { radius: number; height: number; inner?: number; chamfer?: number; material?: Mat; cut?: number }) {
  const { radius: R, height: H } = opts;
  const c = opts.chamfer ?? Math.min(R, H) * 0.04;
  const ri = opts.inner ?? 0;
  const h = H / 2;
  const profile: [number, number][] = ri > 0
    ? [[ri, -h], [R - c, -h], [R, -h + c], [R, h - c], [R - c, h], [ri, h]]
    : [[0, -h], [R - c, -h], [R, -h + c], [R, h - c], [R - c, h], [0, h]];
  return revolve(profile, { material: opts.material, cut: opts.cut });
}

function sphere(radius: number, material?: Mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), material ?? materials.steel());
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- annotation objects

export interface Arrow extends THREE.Group {
  /** Place the arrow: tail at `from`, pointing along `dir`, `length` long. */
  set(from: Vec3 | THREE.Vector3, dir: Vec3 | THREE.Vector3, length: number): Arrow;
  /** Place the arrow so its *tip* touches `to` (forces acting on a surface). */
  pointAt(to: Vec3 | THREE.Vector3, dir: Vec3 | THREE.Vector3, length: number): Arrow;
  opacity: number;
}

/** Force / motion arrow. Thickness is fixed so lengths can be compared visually. */
function arrow(opts: { color?: THREE.ColorRepresentation; thickness?: number } = {}): Arrow {
  const col = new THREE.Color(opts.color ?? theme.force);
  const th = opts.thickness ?? 0.035;
  const mat = std({ color: col, emissive: col, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0, transparent: true });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(th, th, 1, 16), mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(th * 2.6, th * 7, 24), mat);
  const g = new THREE.Group() as Arrow;
  g.add(shaft, head);
  const up = new THREE.Vector3(0, 1, 0);
  let opacity = 1;
  Object.defineProperty(g, 'opacity', {
    get: () => opacity,
    set: (v: number) => {
      opacity = v;
      mat.opacity = v;
      g.visible = v > 0.01;
    },
  });
  g.set = (from, dir, length) => {
    const d = toV3(dir).normalize();
    const L = Math.max(length, 1e-4);
    const headLen = Math.min(th * 7, L * 0.45);
    g.position.copy(toV3(from));
    g.quaternion.setFromUnitVectors(up, d);
    shaft.scale.set(1, Math.max(L - headLen, 1e-4), 1);
    shaft.position.y = (L - headLen) / 2;
    head.scale.setScalar(headLen / (th * 7));
    head.position.y = L - headLen / 2;
    return g;
  };
  g.pointAt = (to, dir, length) => {
    const d = toV3(dir).normalize();
    return g.set(toV3(to).addScaledVector(d, -length), d, length);
  };
  g.set([0, 0, 0], [0, 1, 0], 1);
  return g;
}

export interface Flow extends THREE.InstancedMesh {
  /** Advance particles: `time` from f.time, `speed` in path-lengths per second (negative = reverse), opacity 0..1. */
  update(time: number, speed?: number, opacity?: number): void;
}

/** Particles streaming along a path — fluid in a line, air through a duct, current in a wire. */
function flow(curve: THREE.Curve<THREE.Vector3> | Vec3[], opts: { count?: number; size?: number; color?: THREE.ColorRepresentation; jitter?: number } = {}): Flow {
  const c = Array.isArray(curve) ? new THREE.CatmullRomCurve3(curve.map((p) => new THREE.Vector3(...p))) : curve;
  const count = opts.count ?? 60;
  const size = opts.size ?? 0.025;
  const col = new THREE.Color(opts.color ?? theme.flow);
  const mat = std({ color: col, emissive: col, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0, transparent: true });
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 12, 8), mat, count) as unknown as Flow;
  inst.frustumCulled = false;
  const jitter = opts.jitter ?? size * 0.8;
  const offsets = Array.from({ length: count }, (_, i) => {
    // deterministic pseudo-random offsets so frames are reproducible
    const s = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 12543.123;
    return new THREE.Vector3((s - Math.floor(s) - 0.5) * jitter, (s2 - Math.floor(s2) - 0.5) * jitter, 0);
  });
  const m4 = new THREE.Matrix4();
  const p = new THREE.Vector3();
  inst.update = (time, speed = 0.25, opacity = 1) => {
    mat.opacity = opacity;
    inst.visible = opacity > 0.01;
    if (!inst.visible) return;
    for (let i = 0; i < count; i++) {
      let u = (i / count + time * speed) % 1;
      if (u < 0) u += 1;
      c.getPointAt(u, p);
      p.add(offsets[i]);
      m4.makeTranslation(p.x, p.y, p.z);
      inst.setMatrixAt(i, m4);
    }
    inst.instanceMatrix.needsUpdate = true;
  };
  inst.update(0, 0, 1);
  return inst;
}

export interface Smoke extends THREE.Mesh {
  /** Place puff i: centre, radius, opacity 0..1, and how far it has turned (radians). */
  put(i: number, x: number, y: number, z: number, size: number, alpha: number, spin?: number): void;
  /** Colour puff i. Values above 1 glow (fire). */
  tint(i: number, r: number, g: number, b: number): void;
  /** Call once after placing them all. Puffs from `count` on are not drawn. */
  done(count: number): void;
}

let puffTexture: THREE.CanvasTexture | null = null;
/** One ragged, see-through puff, drawn once and shared. */
function puffMap() {
  if (puffTexture) return puffTexture;
  const n = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * n * 0.27;
    const r = n * (0.08 + rnd() * 0.13);
    const x = n / 2 + Math.cos(a) * d;
    const y = n / 2 + Math.sin(a) * d;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  }
  puffTexture = new THREE.CanvasTexture(cv);
  return puffTexture;
}

/**
 * Gas: soft puffs that always face the camera. Vapour, smoke, exhaust, flame, steam. Place them every frame with
 * put() + done(). `inside(p)` may return a 0..1 TSL node from the world position, to keep the gas within its
 * container whatever way the puffs face (a puff is a flat picture, so its edge would otherwise poke through a wall).
 */
function smoke(count: number, opts: { inside?: (p: any) => any } = {}): Smoke {
  const geo = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(0.002, 0.002); // (tiny: passes that ignore vertexNode, such as outlines, must not see a big quad)
  geo.setIndex(q.index);
  for (const name of ['position', 'normal', 'uv']) geo.setAttribute(name, q.attributes[name]);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage);
  const colour = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPlace', place);
  geo.setAttribute('aLook', look);
  geo.setAttribute('aColour', colour);
  geo.instanceCount = count;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const at: any = attribute('aPlace', 'vec4');
  const lk: any = attribute('aLook', 'vec2');
  const corner: any = (positionGeometry as any).xy.mul(1000);
  const cs: any = cos(lk.y);
  const sn: any = sin(lk.y);
  const turned: any = vec2(corner.x.mul(cs).sub(corner.y.mul(sn)), corner.x.mul(sn).add(corner.y.mul(cs)));
  const view: any = (modelViewMatrix as any).mul(vec4(at.xyz, 1)).add(vec4(turned.mul(at.w), 0, 0));
  m.vertexNode = (cameraProjectionMatrix as any).mul(view);
  m.colorNode = varying(attribute('aColour', 'vec3') as any) as any;
  let alpha: any = (texture(puffMap(), varying(corner.mul(0.5).add(0.5)) as any) as any).a.mul(varying(lk.x) as any);
  if (opts.inside) alpha = alpha.mul(opts.inside(varying((cameraWorldMatrix as any).mul(view).xyz)));
  m.opacityNode = alpha;
  const mesh = new THREE.Mesh(geo, m) as unknown as Smoke;
  mesh.frustumCulled = false;
  mesh.userData.ignoreBounds = true;
  mesh.put = (i, x, y, z, size, a, spin = 0) => {
    place.setXYZW(i, x, y, z, size);
    look.setXY(i, a, spin);
  };
  mesh.tint = (i, r, g, b) => {
    colour.setXYZ(i, r, g, b);
  };
  mesh.done = (n) => {
    geo.instanceCount = Math.min(n, count);
    mesh.visible = n > 0;
    place.needsUpdate = look.needsUpdate = colour.needsUpdate = true;
  };
  return mesh;
}

export interface FlowStream extends THREE.Mesh {
  /**
   * distance: how far the liquid has travelled (model units) — integrate it: state.d += speed * f.dt,
   * and make speed jump on each heartbeat/pump stroke for a pulsing flow. intensity 0..1 = brightness of the
   * travelling pulses; opacity 0..1.
   */
  update(distance: number, intensity?: number, opacity?: number): void;
  length: number;
}

/**
 * A stream of LIQUID moving along a path: blood in a vessel, water in a pipe, a jet through a chamber.
 * Large, high-contrast pulses with a sharp leading edge travel in the path's direction, so the
 * eye reads it as flow (small noise just reads as shimmer). Point order = flow direction.
 */
function flowStream(
  path: Vec3[] | THREE.Curve<THREE.Vector3>,
  opts: { radius?: number; deep?: THREE.ColorRepresentation; bright?: THREE.ColorRepresentation; period?: number; taper?: boolean } = {},
): FlowStream {
  const curve = Array.isArray(path) ? new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.3) : path;
  const len = curve.getLength();
  const r = opts.radius ?? 0.04;
  const geo = new THREE.TubeGeometry(curve, Math.max(48, Math.round((len / r) * 3)), r, 14, false);
  const period = opts.period ?? Math.max(r * 9, len / 6);
  // everything per-stream is a uniform, so all streams share ONE compiled shader
  // (baked-in constants made each stream compile its own pipeline: a multi-second stall)
  const dist = uniform(0);
  const inten = uniform(1);
  const opac = uniform(1);
  const lenOverPeriod = uniform(len / period);
  const invPeriod = uniform(1 / period);
  const u = uv();
  const s = fract(u.x.mul(lenOverPeriod).sub(dist.mul(invPeriod)));
  // one pulse per period: soft tail behind, sharp bright front at the leading end
  const band = smoothstep(0.35, 0.92, s).mul(float(1).sub(smoothstep(0.92, 1.0, s)));
  const deep = uniform(new THREE.Color(opts.deep ?? 0x6a0812));
  const bright = uniform(new THREE.Color(opts.bright ?? 0xff3a4c));
  const taper = uniform(opts.taper === false ? 0 : 1);
  const ends = mix(float(1), smoothstep(0, 0.06, u.x).mul(float(1).sub(smoothstep(0.94, 1, u.x))), taper);
  const m = new THREE.MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false, metalness: 0 });
  m.colorNode = mix(deep, bright, band.mul(inten));
  m.emissiveNode = bright.mul(band.mul(inten).mul(0.85)).add(deep.mul(0.25));
  m.roughnessNode = float(0.14);
  m.clearcoatNode = float(1);
  m.clearcoatRoughnessNode = float(0.08);
  m.opacityNode = float(0.6).add(band.mul(inten).mul(0.4)).mul(opac).mul(ends);
  const mesh = new THREE.Mesh(geo, m) as unknown as FlowStream;
  mesh.length = len;
  mesh.update = (d, i = 1, o = 1) => {
    dist.value = d;
    inten.value = i;
    opac.value = o;
    mesh.visible = o > 0.01;
  };
  return mesh;
}

/** Thin line through points (dimension lines, trajectories, axes). */
function line(points: Vec3[], opts: { color?: THREE.ColorRepresentation; dashed?: boolean } = {}) {
  const g = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
  const mat = new THREE.LineBasicNodeMaterial({ color: new THREE.Color(opts.color ?? theme.inkDim), transparent: true });
  return new THREE.Line(g, mat);
}

function group(...children: THREE.Object3D[]) {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
}

// ---------------------------------------------------------------- real models

const gltfLoader = new GLTFLoader();

/**
 * Load a model from the project's assets/ folder (e.g. 'heart-ct/heart_pt1_NIH3D.glb') and return
 * its merged geometry, with smooth normals computed if the file has none. Units are whatever the
 * file uses; scale the mesh yourself. Use this for real scanned anatomy, parts and specimens.
 */
async function loadGeometry(path: string, opts: { smooth?: boolean } = {}): Promise<THREE.BufferGeometry> {
  const gltf = await gltfLoader.loadAsync(`/data/assets/${path}`);
  const geos: THREE.BufferGeometry[] = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      const g = m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      geos.push(g);
    }
  });
  let geo = geos.length > 1 ? mergeGeometries(geos)! : geos[0];
  if (!geo.attributes.normal || opts.smooth !== false) {
    geo.deleteAttribute('normal');
    geo = mergeVertices(geo, 1e-4);
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox();
  return geo;
}

/**
 * Poses an animated model from its clips, as a pure function of time (no internal clock):
 * `anim.pose(['Walk_Loop', f.time])`, or blend: `anim.pose(['Walk_Loop', t, 0.3], ['Idle_Loop', t, 0.7])`.
 */
export interface Animator {
  names: string[];
  duration(name: string): number;
  pose(...layers: [name: string, seconds: number, weight?: number][]): void;
}
function makeAnimator(root: THREE.Object3D, clips: THREE.AnimationClip[]): Animator {
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map(clips.map((c) => [c.name, mixer.clipAction(c)] as const));
  for (const a of actions.values()) {
    a.play();
    a.setEffectiveWeight(0);
  }
  return {
    names: [...actions.keys()],
    duration: (name) => actions.get(name)?.getClip().duration ?? 0,
    pose(...layers) {
      for (const a of actions.values()) a.setEffectiveWeight(0);
      for (const [name, t, w = 1] of layers) {
        const a = actions.get(name);
        if (!a) throw new Error(`no animation "${name}" (has: ${[...actions.keys()].join(', ')})`);
        const d = a.getClip().duration || 1;
        a.setEffectiveWeight(w);
        a.time = ((t % d) + d) % d;
      }
      mixer.update(0);
    },
  };
}

/**
 * Load a glTF model as it is — materials, textures, skinning and animation clips — from /data/assets/<path>.
 * `root` is the model; `animator()` poses it; `clone()` makes an independent copy (skinned meshes included)
 * with its own animator. Meshes cast and receive shadows.
 */
async function loadModel(path: string) {
  const gltf = await gltfLoader.loadAsync(`/data/assets/${path}`);
  const prep = (root: THREE.Object3D) => {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false; // bounds don't follow the pose
      }
    });
    return root;
  };
  const clips = gltf.animations;
  const make = (root: THREE.Object3D) => ({ root, clips, animator: () => makeAnimator(root, clips) });
  const first = make(prep(gltf.scene));
  return { ...first, clone: () => make(prep(cloneSkinned(gltf.scene))) };
}

// ---------------------------------------------------------------- maths helpers

const maths = {
  deg: (d: number) => (d * Math.PI) / 180,
  lerp: (a: number, b: number, k: number) => a + (b - a) * k,
  clamp: (x: number, a = 0, b = 1) => Math.min(Math.max(x, a), b),
  smooth: (a: number, b: number, x: number) => {
    const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
    return t * t * (3 - 2 * t);
  },
  v: (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
};

export const kit3d = {
  mat: materials,
  revolve,
  extrude,
  circle,
  arcBand,
  gear,
  bevelGear,
  wheel,
  bearing,
  bolt,
  cell: cellKit,
  easy: easyKit,
  spring,
  pipe,
  path,
  box,
  cylinder,
  sphere,
  arrow,
  flow,
  flowStream,
  smoke,
  line,
  group,
  loadGeometry,
  loadModel,
  ...maths,
};

export type Kit3D = typeof kit3d;
