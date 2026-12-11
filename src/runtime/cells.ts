import * as THREE from 'three/webgpu';
import {
  Fn,
  If,
  attribute,
  cameraProjectionMatrix,
  cameraPosition,
  cos,
  float,
  frontFacing,
  mix,
  modelViewMatrix,
  modelWorldMatrix,
  mx_fractal_noise_float,
  mx_noise_float,
  mx_noise_vec3,
  normalView,
  normalViewGeometry,
  positionGeometry,
  positionLocal,
  positionViewDirection,
  positionWorld,
  select,
  sin,
  smoothstep,
  uniform,
  varying,
  vec3,
  vec4,
} from 'three/tsl';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Living things: soft surfaces that crawl, swallow and divide, see-through membranes, and the parts
// found inside cells. Handed to scenes as ctx.kit.cell. One colour per part, in every scene:
export const cellColors = {
  amoeba: 0x35c9c0,
  bacterium: 0x9a7bff,
  plant: 0x5fc95a,
  human: 0xff9a7a,
  nucleus: 0x8d6bf0,
  nucleolus: 0x5a3bb8,
  dna: 0xffc35a,
  mitochondrion: 0xff7a3c,
  er: 0x4f9dff,
  ribosome: 0xff5f8a,
  golgi: 0xffd04a,
  vesicle: 0xffe08a,
  lysosome: 0x58d68d,
  vacuole: 0x6fc7ff,
  chloroplast: 0x2fae4e,
  grana: 0x14702f,
  wall: 0x9ccf6a,
  skeleton: 0x9fb4c8,
};

type Col = THREE.ColorRepresentation;
type P3 = [number, number, number];

/** Deterministic random numbers (every run of a scene looks the same). */
export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- materials

const DIM = new THREE.Color(0x2a3542);

/** Uniforms shared by the living materials: `dim` 0..1 greys the part out (to point at another one), `fade` 0..1 = opacity. */
export interface LivingMaterial extends THREE.MeshPhysicalNodeMaterial {
  tint: { value: THREE.Color };
  dim: { value: number };
  fade: { value: number };
  glow: { value: number };
  /** scan({ cut: true }) only: world height above which the part is cut away. */
  cutY: { value: number };
}

/** Soft, moist, opaque tissue: organelles. `bumps` roughens the surface; `glow` (uniform) lights it up. */
function flesh(c: Col, o: { rim?: number; rimColor?: Col; bumps?: number; scale?: number; speckle?: number; roughness?: number; side?: THREE.Side; transparent?: boolean } = {}): LivingMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, roughness: o.roughness ?? 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3, side: o.side ?? THREE.FrontSide }) as LivingMaterial;
  const tint = uniform(new THREE.Color(c));
  const rimCol = uniform(new THREE.Color(o.rimColor ?? c).lerp(new THREE.Color(0xffffff), o.rimColor ? 0 : 0.35));
  const dim = uniform(0);
  const fade = uniform(1);
  const glow = uniform(0);
  const scale = uniform(o.scale ?? 6);
  const p = positionLocal.mul(scale);
  const n = mx_noise_float(p);
  const rim = float(1).sub(normalViewGeometry.dot(positionViewDirection).clamp(0, 1)).pow(2.4);
  m.colorNode = mix(tint.mul(n.mul(o.speckle ?? 0.16).add(1)), uniform(DIM), dim.mul(0.86));
  m.emissiveNode = tint
    .mul(float(0.1).add(glow))
    .add(rimCol.mul(rim.mul(o.rim ?? 0.45)))
    .mul(float(1).sub(dim.mul(0.92)));
  if (o.bumps) m.normalNode = normalViewGeometry.add(mx_noise_vec3(p.mul(1.7)).mul(o.bumps)).normalize();
  if (o.transparent) {
    m.transparent = true;
    m.opacityNode = fade;
  }
  m.tint = tint as any;
  m.dim = dim as any;
  m.fade = fade as any;
  m.glow = glow as any;
  return m;
}

/** See-through membrane: clear in the middle, glowing at the edges, with a wet shine. */
function membrane(c: Col, o: { opacity?: number; rim?: number; power?: number; rimColor?: Col; glow?: number; side?: THREE.Side; bumps?: number; scale?: number; roughness?: number } = {}): LivingMaterial {
  const m = new THREE.MeshPhysicalNodeMaterial({
    metalness: 0,
    roughness: o.roughness ?? 0.18,
    transparent: true,
    depthWrite: false,
    side: o.side ?? THREE.DoubleSide,
  }) as LivingMaterial;
  const tint = uniform(new THREE.Color(c));
  const rimCol = uniform(new THREE.Color(o.rimColor ?? c).lerp(new THREE.Color(0xffffff), o.rimColor ? 0 : 0.25));
  const dim = uniform(0);
  const fade = uniform(1);
  const glow = uniform(0);
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs().clamp(0, 1)).pow(o.power ?? 2.2);
  m.colorNode = mix(tint, uniform(DIM), dim.mul(0.8));
  m.emissiveNode = rimCol.mul(rim.mul(o.glow ?? 0.7).add(glow)).mul(float(1).sub(dim.mul(0.85)));
  m.opacityNode = float(o.opacity ?? 0.16)
    .add(rim.mul(o.rim ?? 0.6))
    .add(glow.mul(0.3))
    .clamp(0, 1)
    .mul(fade);
  if (o.bumps) m.normalNode = normalView.add(mx_noise_vec3(positionLocal.mul(o.scale ?? 3)).mul(o.bumps)).normalize();
  m.tint = tint as any;
  m.dim = dim as any;
  m.fade = fade as any;
  m.glow = glow as any;
  return m;
}

/**
 * For real scanned anatomy whose soft shadows are baked into its vertex colours (assets/cell/*.glb).
 * `cut: true` lets it be sawn open: everything above world height `material.cutY.value` is removed, and the cut
 * shows as a solid face in the part's colour.
 */
function scan(c: Col, o: { rim?: number; rimColor?: Col; bumps?: number; scale?: number; roughness?: number; shade?: Col; transparent?: boolean; cut?: boolean; face?: Col; cap?: 'chromatin' | 'cristae'; capDark?: Col } = {}): LivingMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: o.roughness ?? 0.42, side: o.cut ? THREE.DoubleSide : THREE.FrontSide }) as unknown as LivingMaterial;
  const tint = uniform(new THREE.Color(c));
  const shadeCol = uniform(o.shade ? new THREE.Color(o.shade) : new THREE.Color(c).multiplyScalar(0.12));
  const rimCol = uniform(new THREE.Color(o.rimColor ?? c).lerp(new THREE.Color(0xffffff), o.rimColor ? 0 : 0.3));
  const faceCol = uniform(new THREE.Color(o.face ?? c).lerp(new THREE.Color(0xffffff), o.face ? 0 : 0.12));
  const dim = uniform(0), fade = uniform(1), glow = uniform(0), cutY = uniform(1e6);
  const ao = (attribute('color', 'vec4') as any).x;
  const p = positionLocal.mul(o.scale ?? 14);
  const rim = float(1).sub(normalViewGeometry.dot(positionViewDirection).clamp(0, 1)).pow(2.6);
  const grain: any = o.bumps ? mx_noise_float(p.mul(0.5)).mul(0.14).add(1) : float(1);
  const lit = mix(shadeCol as any, (tint as any).mul(grain), ao.pow(1.5));
  const col: any = mix(lit as any, (uniform(DIM) as any).mul(ao.mul(0.8).add(0.2)), dim.mul(0.9) as any);
  const em: any = (tint as any)
    .mul(ao.mul(ao))
    .mul(glow)
    .add((rimCol as any).mul(rim.mul(ao).mul(o.rim ?? 0.2)))
    .mul(float(1).sub(dim.mul(0.93)));
  if (o.cut) {
    // looking at the inside of a wall means it was sawn open there: paint it flat, like a solid cut face
    // (worked out only for those pixels: the patterns are expensive)
    const faceLit = (): any => {
      if (!o.cap) return (faceCol as any).mul(0.62);
      // the point where the line of sight crosses the cut: the pattern is taken there, so the cut looks flat and solid
      const ray: any = positionWorld.sub(cameraPosition);
      const hit: any = (cameraPosition as any).add(ray.mul((cutY as any).sub(cameraPosition.y).div(ray.y)));
      const darkCol = uniform(new THREE.Color(o.capDark ?? c).multiplyScalar(o.capDark ? 1 : 0.22)) as any;
      if (o.cap === 'chromatin') {
        const q = vec3(hit.x, 0.3, hit.z);
        const clumps: any = mx_fractal_noise_float(q.mul(4.2), 4, 2.1, 0.55, 1).mul(0.9).add(mx_noise_float(q.mul(30)).mul(0.22));
        return mix(darkCol, faceCol as any, smoothstep(-0.35, 0.5, clumps)).mul(0.75);
      }
      const wave: any = sin((hit.x as any).mul(95).add((hit.z as any).mul(60)).add((mx_noise_float(vec3(hit.x, 0.1, hit.z).mul(9)) as any).mul(7)));
      return mix(darkCol, faceCol as any, smoothstep(-0.1, 0.5, wave)).mul(0.8);
    };
    m.colorNode = select(frontFacing as any, col, vec3(0, 0, 0) as any);
    m.emissiveNode = (Fn as any)(() => {
      const out: any = vec3(0).toVar();
      If(frontFacing as any, () => {
        out.assign(em);
      }).Else(() => {
        out.assign(mix(faceLit(), uniform(DIM) as any, dim.mul(0.85) as any));
      });
      return out;
    })();
    m.maskNode = positionWorld.y.lessThan(cutY) as any;
  } else {
    m.colorNode = col;
    m.emissiveNode = em;
  }
  if (o.bumps) m.normalNode = normalViewGeometry.add(mx_noise_vec3(p).mul(o.bumps)).normalize();
  if (o.transparent) {
    m.transparent = true;
    m.opacityNode = fade;
  }
  m.tint = tint as any;
  m.dim = dim as any;
  m.fade = fade as any;
  m.glow = glow as any;
  m.cutY = cutY as any;
  return m;
}

/**
 * What a light microscope shows (DIC / Nomarski): almost clear, bright on one side and dark on the other, as if lit
 * from the top left. `alpha` = how much the body itself veils what is behind it, `relief` = strength of the light and
 * dark sides, `edge` = how crisp the outline is, `bumps` = wrinkles.
 */
function dic(c: Col, o: { alpha?: number; relief?: number; bumps?: number; scale?: number; light?: Col; dark?: Col; power?: number; edge?: number; side?: THREE.Side } = {}): LivingMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: o.side ?? THREE.FrontSide }) as unknown as LivingMaterial;
  const tint = uniform(new THREE.Color(c));
  const light = uniform(new THREE.Color(o.light ?? c).lerp(new THREE.Color(0xffffff), o.light ? 0 : 0.75));
  const dark = uniform(new THREE.Color(o.dark ?? c).multiplyScalar(o.dark ? 1 : 0.1));
  const dim = uniform(0), fade = uniform(1), glow = uniform(0);
  let n: any = normalViewGeometry;
  if (o.bumps) n = n.add(mx_noise_vec3(positionLocal.mul(o.scale ?? 4)).add(mx_noise_vec3(positionLocal.mul((o.scale ?? 4) * 2.9)).mul(0.6)).mul(o.bumps)).normalize();
  const s = n.x.mul(-0.72).add(n.y.mul(0.69));
  // a crisp line at the outline, on top of the gentle relief
  const outline: any = float(1).sub(normalViewGeometry.dot(positionViewDirection).abs().clamp(0, 1)).pow(5).mul(o.edge ?? 0);
  const k = s.abs().pow(o.power ?? 1.6).mul(o.relief ?? 0.9).add(outline.mul(s.abs().add(0.25))).clamp(0, 1);
  const edge = mix(dark, light, smoothstep(-0.12, 0.12, s));
  m.colorNode = mix(tint, edge, k).add(tint.mul(glow));
  m.opacityNode = float(o.alpha ?? 0.2).add(k.mul(0.75)).add(glow.mul(0.3)).clamp(0, 1).mul(fade);
  m.tint = tint as any;
  m.dim = dim as any;
  m.fade = fade as any;
  m.glow = glow as any;
  return m;
}

// ---------------------------------------------------------------- blob: a soft surface rebuilt every frame

export interface Blob extends THREE.Mesh {
  /** Start a new shape. `k` = how softly the pieces melt into each other. */
  begin(k?: number): Blob;
  /** Add a ball (optionally squashed vertically: sy < 1). */
  ball(x: number, y: number, z: number, r: number, sy?: number): Blob;
  /** Add a limb from a to b, radius r1 → r2 (squashed vertically by sy). */
  limb(a: P3, b: P3, r1: number, r2: number, sy?: number): Blob;
  /**
   * Add a hollow cup of outer radius R at (x,y,z), open towards `axis`, closing as `close` goes 0 → 1
   * (a cell swallowing something). Follow with .hole(...) for the inside.
   */
  cup(x: number, y: number, z: number, R: number, axis: P3, close: number): Blob;
  /** Cut a ball out (a bubble inside the cell, or the inside of a cup). */
  hole(x: number, y: number, z: number, r: number): Blob;
  /** Build the surface. */
  end(): Blob;
  /** Distance to the surface (negative inside) at a point, from the last build. */
  distance(x: number, y: number, z: number): number;
}

/**
 * A soft body made of melted-together balls and limbs, meshed every frame (surface nets). For anything
 * that changes shape: an amoeba, a white blood cell, a cell dividing, a bubble budding off a membrane.
 * `size` = the box it must stay inside (centred on `center`), `detail` = grid cell size (size/70 is fine).
 */
function blob(o: { size: P3; center?: P3; detail?: number; material?: THREE.Material; maxVertices?: number }): Blob {
  const h = o.detail ?? Math.max(...o.size) / 64;
  const [cx, cy, cz] = o.center ?? [0, 0, 0];
  const nx = Math.ceil(o.size[0] / h) + 3;
  const ny = Math.ceil(o.size[1] / h) + 3;
  const nz = Math.ceil(o.size[2] / h) + 3;
  const ox = cx - ((nx - 1) * h) / 2;
  const oy = cy - ((ny - 1) * h) / 2;
  const oz = cz - ((nz - 1) * h) / 2;
  const sy_ = nx;
  const sz_ = nx * ny;
  const N = nx * ny * nz;
  const F = new Float32Array(N);
  const vid = new Int32Array(N);
  const maxV = o.maxVertices ?? 24000;
  const pos = new Float32Array(maxV * 3);
  const nor = new Float32Array(maxV * 3);
  const idx = new Uint32Array(maxV * 6);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const na = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
  const ia = new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa);
  geo.setAttribute('normal', na);
  geo.setIndex(ia);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.hypot(...o.size) / 2);
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(cx - o.size[0] / 2, cy - o.size[1] / 2, cz - o.size[2] / 2), new THREE.Vector3(cx + o.size[0] / 2, cy + o.size[1] / 2, cz + o.size[2] / 2));
  const mesh = new THREE.Mesh(geo, o.material ?? membrane(cellColors.amoeba)) as unknown as Blob;
  mesh.frustumCulled = false;
  let k = 0.25;
  const FAR = 1e3;

  const clampI = (v: number, n: number) => (v < 1 ? 1 : v > n - 2 ? n - 2 : v);
  // run `d(x,y,z)` over the grid points near a primitive and merge it in
  const apply = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, d: (x: number, y: number, z: number) => number, cut: boolean) => {
    const pad = k + h * 2;
    const i0 = clampI(Math.floor((x0 - pad - ox) / h), nx), i1 = clampI(Math.ceil((x1 + pad - ox) / h), nx);
    const j0 = clampI(Math.floor((y0 - pad - oy) / h), ny), j1 = clampI(Math.ceil((y1 + pad - oy) / h), ny);
    const l0 = clampI(Math.floor((z0 - pad - oz) / h), nz), l1 = clampI(Math.ceil((z1 + pad - oz) / h), nz);
    for (let l = l0; l <= l1; l++) {
      const z = oz + l * h;
      for (let j = j0; j <= j1; j++) {
        const y = oy + j * h;
        let q = i0 + j * sy_ + l * sz_;
        for (let i = i0; i <= i1; i++, q++) {
          let b = d(ox + i * h, y, z);
          const a = F[q];
          if (cut) {
            b = -b;
            const e = k * 0.5;
            const m = e - Math.abs(a - b);
            F[q] = (a > b ? a : b) + (m > 0 ? (m * m) / (4 * e) : 0);
          } else {
            const m = k - Math.abs(a - b);
            F[q] = (a < b ? a : b) - (m > 0 ? (m * m) / (4 * k) : 0);
          }
        }
      }
    }
  };

  mesh.begin = (kk = 0.25) => {
    k = kk;
    F.fill(FAR);
    return mesh;
  };
  mesh.ball = (x, y, z, r, s = 1) => {
    if (r <= 0) return mesh;
    apply(x - r, x + r, y - r * s, y + r * s, z - r, z + r, (px, py, pz) => {
      const dx = px - x, dy = (py - y) / s, dz = pz - z;
      const L = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // divide by the gradient so a squashed ball still melts evenly
      const g = L > 1e-6 ? Math.sqrt(dx * dx + (dy * dy) / (s * s) + dz * dz) / L : 1;
      return (L - r) / g;
    }, false);
    return mesh;
  };
  mesh.limb = (a, b, r1, r2, s = 1) => {
    const [ax, ay, az] = a;
    const bx = b[0] - ax, by = (b[1] - ay) / s, bz = b[2] - az;
    const bb = bx * bx + by * by + bz * bz || 1e-6;
    const R = Math.max(r1, r2);
    apply(Math.min(ax, b[0]) - R, Math.max(ax, b[0]) + R, Math.min(ay, b[1]) - R * s, Math.max(ay, b[1]) + R * s, Math.min(az, b[2]) - R, Math.max(az, b[2]) + R, (px, py, pz) => {
      const dx = px - ax, dy = (py - ay) / s, dz = pz - az;
      let t = (dx * bx + dy * by + dz * bz) / bb;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = dx - bx * t, ey = dy - by * t, ez = dz - bz * t;
      const L = Math.sqrt(ex * ex + ey * ey + ez * ez);
      const g = L > 1e-6 ? Math.sqrt(ex * ex + (ey * ey) / (s * s) + ez * ez) / L : 1;
      return (L - (r1 + (r2 - r1) * t)) / g;
    }, false);
    return mesh;
  };
  mesh.cup = (x, y, z, R, axis, close) => {
    const al = Math.hypot(...axis) || 1;
    const ux = axis[0] / al, uy = axis[1] / al, uz = axis[2] / al;
    const s = -R + 2.15 * R * close;
    const e = R * 0.22;
    apply(x - R, x + R, y - R, y + R, z - R, z + R, (px, py, pz) => {
      const dx = px - x, dy = py - y, dz = pz - z;
      const a = Math.sqrt(dx * dx + dy * dy + dz * dz) - R;
      const b = dx * ux + dy * uy + dz * uz - s;
      const m = e - Math.abs(a - b);
      return (a > b ? a : b) + (m > 0 ? (m * m) / (4 * e) : 0);
    }, false);
    return mesh;
  };
  mesh.hole = (x, y, z, r) => {
    if (r <= 0) return mesh;
    apply(x - r, x + r, y - r, y + r, z - r, z + r, (px, py, pz) => Math.hypot(px - x, py - y, pz - z) - r, true);
    return mesh;
  };

  const sample = (x: number, y: number, z: number) => {
    let fx = (x - ox) / h, fy = (y - oy) / h, fz = (z - oz) / h;
    fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx;
    fy = fy < 0 ? 0 : fy > ny - 1.001 ? ny - 1.001 : fy;
    fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
    const i = fx | 0, j = fy | 0, l = fz | 0;
    const u = fx - i, v = fy - j, w = fz - l;
    const q = i + j * sy_ + l * sz_;
    const a = F[q] + (F[q + 1] - F[q]) * u;
    const b = F[q + sy_] + (F[q + sy_ + 1] - F[q + sy_]) * u;
    const c = F[q + sz_] + (F[q + sz_ + 1] - F[q + sz_]) * u;
    const d = F[q + sz_ + sy_] + (F[q + sz_ + sy_ + 1] - F[q + sz_ + sy_]) * u;
    const e = a + (b - a) * v;
    return e + (c + (d - c) * v - e) * w;
  };
  mesh.distance = sample;

  const O = [0, 1, sy_, sy_ + 1, sz_, sz_ + 1, sz_ + sy_, sz_ + sy_ + 1];
  const EDGES = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
  mesh.end = () => {
    let nv = 0;
    let ni = 0;
    // 1. one vertex in every grid cell the surface passes through
    for (let l = 0; l < nz - 1; l++) {
      for (let j = 0; j < ny - 1; j++) {
        let q = j * sy_ + l * sz_;
        for (let i = 0; i < nx - 1; i++, q++) {
          // quick reject: far from the surface
          const f0 = F[q];
          if (f0 > h * 2.5 || f0 < -h * 2.5) {
            vid[q] = -1;
            continue;
          }
          let mask = 0;
          for (let c = 0; c < 8; c++) if (F[q + O[c]] < 0) mask |= 1 << c;
          if (mask === 0 || mask === 255 || nv >= maxV) {
            vid[q] = -1;
            continue;
          }
          let sx = 0, sy = 0, sz = 0, n = 0;
          for (let e = 0; e < 24; e += 2) {
            const a = EDGES[e], b = EDGES[e + 1];
            if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
            const fa = F[q + O[a]], fb = F[q + O[b]];
            const t = fa / (fa - fb);
            sx += (a & 1) + ((b & 1) - (a & 1)) * t;
            sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
            n++;
          }
          vid[q] = nv;
          pos[nv * 3] = ox + (i + sx / n) * h;
          pos[nv * 3 + 1] = oy + (j + sy / n) * h;
          pos[nv * 3 + 2] = oz + (l + sz / n) * h;
          nv++;
        }
      }
    }
    // 2. smooth normals from the field
    for (let v = 0; v < nv; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      const gx = sample(x + h, y, z) - sample(x - h, y, z);
      const gy = sample(x, y + h, z) - sample(x, y - h, z);
      const gz = sample(x, y, z + h) - sample(x, y, z - h);
      const L = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
      nor[v * 3] = gx / L;
      nor[v * 3 + 1] = gy / L;
      nor[v * 3 + 2] = gz / L;
    }
    // 3. join them up around every grid edge the surface crosses
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
      if (a < 0 || b < 0 || c < 0 || d < 0 || ni + 6 > idx.length) return;
      if (flip) {
        idx[ni++] = a; idx[ni++] = c; idx[ni++] = b;
        idx[ni++] = a; idx[ni++] = d; idx[ni++] = c;
      } else {
        idx[ni++] = a; idx[ni++] = b; idx[ni++] = c;
        idx[ni++] = a; idx[ni++] = c; idx[ni++] = d;
      }
    };
    for (let l = 1; l < nz - 1; l++) {
      for (let j = 1; j < ny - 1; j++) {
        let q = 1 + j * sy_ + l * sz_;
        for (let i = 1; i < nx - 1; i++, q++) {
          if (vid[q] < 0 && vid[q - 1] < 0 && vid[q - sy_] < 0 && vid[q - sz_] < 0) continue;
          const s0 = F[q] < 0;
          if (s0 !== F[q + 1] < 0) quad(vid[q - sy_ - sz_], vid[q - sz_], vid[q], vid[q - sy_], !s0);
          if (s0 !== F[q + sy_] < 0) quad(vid[q - sz_ - 1], vid[q - 1], vid[q], vid[q - sz_], !s0);
          if (s0 !== F[q + sz_] < 0) quad(vid[q - 1 - sy_], vid[q - sy_], vid[q], vid[q - 1], !s0);
        }
      }
    }
    pa.needsUpdate = true;
    na.needsUpdate = true;
    ia.needsUpdate = true;
    geo.setDrawRange(0, ni);
    return mesh;
  };
  mesh.userData.vertexCount = () => geo.drawRange.count;
  return mesh;
}

// ---------------------------------------------------------------- shapes

/** Round shell with a window cut in it: opening faces +Y, `open` = half-angle of the window in degrees (0 = whole). */
function shell(o: { radius: number; thickness?: number; open?: number; material?: THREE.Material; segments?: number }) {
  const R = o.radius;
  const t = o.thickness ?? R * 0.06;
  const th0 = THREE.MathUtils.degToRad(o.open ?? 0);
  const n = 40;
  const pts: THREE.Vector2[] = [];
  const at = (r: number, a: number) => new THREE.Vector2(Math.max(Math.sin(a) * r, 0), Math.cos(a) * r);
  for (let i = 0; i <= n; i++) pts.push(at(R, Math.PI - (i / n) * (Math.PI - th0)));
  if (th0 > 0) {
    // rounded rim
    const c = at(R - t / 2, th0);
    const rad = new THREE.Vector2(Math.sin(th0), Math.cos(th0));
    const tan = new THREE.Vector2(-Math.cos(th0), Math.sin(th0));
    for (let i = 1; i < 10; i++) {
      const a = (i / 10) * Math.PI;
      pts.push(c.clone().addScaledVector(rad, (Math.cos(a) * t) / 2).addScaledVector(tan, (Math.sin(a) * t) / 2));
    }
    for (let i = 0; i <= n; i++) pts.push(at(R - t, th0 + (i / n) * (Math.PI - th0)));
  }
  const g = new THREE.LatheGeometry(pts, o.segments ?? 96);
  const m = new THREE.Mesh(g, o.material ?? flesh(cellColors.human));
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Closed soft surface from a centre-line: for u in 0..1 give the centre, and the two half-axes of an oval cross-section. */
function sweep(center: (u: number) => THREE.Vector3, axes: (u: number) => [THREE.Vector3, THREE.Vector3], o: { nu?: number; nv?: number; square?: number; material?: THREE.Material } = {}) {
  const nu = o.nu ?? 80;
  const nv = o.nv ?? 24;
  const sq = o.square ?? 1; // <1 = boxier oval
  const P: number[] = [];
  const I: number[] = [];
  const pw = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), sq);
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    const taper = Math.sqrt(Math.max(1 - Math.pow(Math.abs(2 * u - 1), 10), 0));
    const c = center(u);
    const [a, b] = axes(u);
    for (let j = 0; j < nv; j++) {
      const t = (j / nv) * Math.PI * 2;
      const p = c.clone().addScaledVector(a, pw(Math.cos(t)) * taper).addScaledVector(b, pw(Math.sin(t)) * taper);
      P.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * nv + j, b = i * nv + ((j + 1) % nv), c = a + nv, d = b + nv;
      I.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, o.material ?? flesh(cellColors.er, { side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Sausage shape along X: length end to end. `bend` curves it (radians over its length). */
function rodGeometry(radius: number, length: number, bend = 0) {
  const g = new THREE.CapsuleGeometry(radius, Math.max(length - radius * 2, 0.001), 16, 40, 24);
  g.rotateZ(Math.PI / 2);
  if (bend) bendGeometry(g, length, bend);
  return g;
}
function bendGeometry(g: THREE.BufferGeometry, length: number, bend: number) {
  const R = length / bend;
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / R;
    const r = R - p.getY(i);
    p.setXY(i, Math.sin(a) * r, R - Math.cos(a) * r);
  }
  g.computeVertexNormals();
  return g;
}

/** Many copies of one small thing. `dots.put(i, x, y, z, size)` in setup or update, then `dots.done()`. */
export interface Dots extends THREE.InstancedMesh {
  put(i: number, x: number, y: number, z: number, s?: number): void;
  done(): void;
}
function dots(count: number, o: { radius?: number; color?: Col; material?: THREE.Material; geometry?: THREE.BufferGeometry } = {}): Dots {
  const g = o.geometry ?? new THREE.IcosahedronGeometry(o.radius ?? 0.03, 2);
  const m = new THREE.InstancedMesh(g, o.material ?? flesh(o.color ?? cellColors.ribosome), count) as unknown as Dots;
  m.frustumCulled = false;
  const M = new THREE.Matrix4();
  for (let i = 0; i < count; i++) m.setMatrixAt(i, M.makeScale(0, 0, 0));
  m.put = (i, x, y, z, s = 1) => {
    M.makeScale(s, s, s).setPosition(x, y, z);
    m.setMatrixAt(i, M);
  };
  m.done = () => {
    m.instanceMatrix.needsUpdate = true;
  };
  return m;
}

/** Thousands of tiny round grains, drawn as flat discs that always face the camera (cheap: two triangles each). */
export interface Grains extends THREE.Mesh {
  put(i: number, x: number, y: number, z: number, size: number): void;
  tint(i: number, c: Col): void;
  done(): void;
  fade: { value: number };
}
/**
 * Microscope grains: each looks like a tiny glass bead lit from the top left (`relief` 0..1). `soft` 0..1 blurs them
 * into out-of-focus discs. Set positions with put() + done(); size is a radius in scene units.
 */
function grains(count: number, o: { color?: Col; alpha?: number; relief?: number; soft?: number; light?: Col; dark?: Col } = {}): Grains {
  const g = new THREE.InstancedBufferGeometry();
  const q = new THREE.PlaneGeometry(2, 2);
  g.setIndex(q.index);
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('normal', q.attributes.normal);
  const C = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const tintA = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const col = new THREE.Color(o.color ?? 0xffffff);
  for (let i = 0; i < count; i++) tintA.setXYZ(i, col.r, col.g, col.b);
  g.setAttribute('aC', C);
  g.setAttribute('aT', tintA);
  g.instanceCount = count;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const fade = uniform(1);
  const c: any = attribute('aC', 'vec4');
  const t: any = attribute('aT', 'vec3');
  const corner: any = positionGeometry.xy;
  const grow: any = (modelWorldMatrix as any).mul(vec4(1, 0, 0, 0)).xyz.length(); // follow the parent's scale
  m.vertexNode = (cameraProjectionMatrix as any).mul((modelViewMatrix as any).mul(vec4(c.xyz, 1)).add(vec4(corner.mul(c.w).mul(grow), 0, 0)));
  const p: any = varying(corner);
  const r: any = p.length();
  const s: any = p.x.mul(-0.72).add(p.y.mul(0.69));
  const light = uniform(new THREE.Color(o.light ?? 0xffffff)) as any;
  const dark = uniform(new THREE.Color(o.dark ?? 0x10222a)) as any;
  const k = s.abs().mul(o.relief ?? 0.8).clamp(0, 1);
  m.colorNode = mix(varying(t) as any, mix(dark, light, smoothstep(-0.15, 0.15, s)), k);
  const soft = o.soft ?? 0;
  const edge = float(1).sub(smoothstep(Math.max(0.82 - soft * 0.8, 0.02), 1, r));
  const ring = soft > 0 ? float(0.55).add(smoothstep(0.4, 0.9, r).mul(0.45)) : float(1);
  m.opacityNode = edge.mul(ring as any).mul(float(o.alpha ?? 0.8).mul(k.mul(0.5).add(0.5))).mul(fade) as any;
  const mesh = new THREE.Mesh(g, m) as unknown as Grains;
  mesh.frustumCulled = false;
  mesh.userData.ignoreBounds = true;
  mesh.fade = fade as any;
  mesh.put = (i, x, y, z, size) => {
    C.setXYZW(i, x, y, z, size);
  };
  mesh.tint = (i, cc) => {
    const k2 = new THREE.Color(cc);
    tintA.setXYZ(i, k2.r, k2.g, k2.b);
    tintA.needsUpdate = true;
  };
  mesh.done = () => {
    C.needsUpdate = true;
  };
  return mesh;
}

/** Give a plain shape the vertex colours scan() needs, so it can be sawn open with scan({ cut: true }). */
function paint<T extends THREE.BufferGeometry>(g: T): T {
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4));
  return g;
}

/** Space-filling molecules (real shapes, standard colours): many copies, posed with put(i, x, y, z, size, spin). */
function molecules(kind: 'water' | 'co2' | 'oxygen' | 'sugar', count: number) {
  const RED = 0xe0463a, WHITE = 0xf2f2f2, GREY = 0x4a4f57;
  const atoms: Record<string, [number, number, number, number, number][]> = {
    water: [[0, 0, 0, 0.62, RED], [0.5, 0.38, 0, 0.42, WHITE], [-0.5, 0.38, 0, 0.42, WHITE]],
    co2: [[0, 0, 0, 0.62, GREY], [0.72, 0, 0, 0.56, RED], [-0.72, 0, 0, 0.56, RED]],
    oxygen: [[0.36, 0, 0, 0.6, RED], [-0.36, 0, 0, 0.6, RED]],
    sugar: [],
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const up = i % 2 ? 0.16 : -0.16;
    atoms.sugar.push([Math.cos(a) * 0.62, up, Math.sin(a) * 0.62, 0.42, i === 5 ? RED : GREY]);
    if (i === 5) continue;
    atoms.sugar.push([Math.cos(a) * 1.1, up * 2.2, Math.sin(a) * 1.1, 0.36, RED], [Math.cos(a) * 0.72, up * 4.2, Math.sin(a) * 0.72, 0.27, WHITE]);
  }
  const geos = atoms[kind].map(([x, y, z, r, c]) => {
    const g = new THREE.SphereGeometry(r, 16, 12).translate(x, y, z);
    const col = new THREE.Color(c);
    const a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  });
  const m = new THREE.InstancedMesh(mergeGeometries(geos)!, new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.4 }), count);
  m.frustumCulled = false;
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  return Object.assign(m, {
    put(i: number, x: number, y: number, z: number, size = 0.06, spin = 0) {
      m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(spin + i, spin * 0.7 + i * 2.1, i)), S.setScalar(size)));
    },
    done() {
      m.instanceMatrix.needsUpdate = true;
    },
  });
}

/** Evenly spread points on a ball (radius 1). */
function fibonacci(n: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    out.push(new THREE.Vector3(Math.cos(g * i) * r, y, Math.sin(g * i) * r));
  }
  return out;
}

/** A tangled thread filling an oval (DNA in a bacterium, chromatin in a nucleus). `closed` = one loop. */
function tangle(o: { size: P3; knots?: number; radius?: number; seed?: number; closed?: boolean; material?: THREE.Material }) {
  const r = rng(o.seed ?? 3);
  const n = o.knots ?? 60;
  const pts: THREE.Vector3[] = [];
  const p = new THREE.Vector3();
  const d = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) {
    // wander, steering back inside the unit ball
    d.add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(2.2)).addScaledVector(p, -p.lengthSq() * 1.5);
    d.normalize();
    p.addScaledVector(d, 0.42);
    if (p.length() > 1) p.setLength(1);
    pts.push(new THREE.Vector3(p.x * o.size[0], p.y * o.size[1], p.z * o.size[2]));
  }
  const curve = new THREE.CatmullRomCurve3(pts, o.closed ?? false, 'catmullrom', 0.5);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, n * 8, o.radius ?? 0.03, 8, o.closed ?? false), o.material ?? flesh(cellColors.dna));
  m.castShadow = true;
  m.userData.curve = curve;
  return m;
}

/** DNA double helix along Y from 0 to `length`: two ribbons joined by coloured rungs. */
function dna(o: { length?: number; radius?: number; turns?: number } = {}) {
  const L = o.length ?? 2;
  const R = o.radius ?? 0.12;
  const turns = o.turns ?? 5;
  const g = new THREE.Group();
  const back = flesh(0xf2d9a8, { rim: 0.5 });
  class H extends THREE.Curve<THREE.Vector3> {
    constructor(private ph: number) {
      super();
    }
    getPoint(t: number, v = new THREE.Vector3()) {
      const a = t * turns * Math.PI * 2 + this.ph;
      return v.set(Math.cos(a) * R, t * L, Math.sin(a) * R);
    }
  }
  for (const ph of [0, 2.4]) g.add(new THREE.Mesh(new THREE.TubeGeometry(new H(ph), Math.round(turns * 40), R * 0.13, 10), back));
  const n = Math.round(turns * 10);
  const cols = [0xff6b6b, 0x4fc3ff, 0xffc861, 0x5ee39b];
  const mats = cols.map((c) => flesh(c, { rim: 0.3 }));
  const a = new H(0), b = new H(2.4);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = a.getPoint(t), q = b.getPoint(t);
    const mid = p.clone().add(q).multiplyScalar(0.5);
    const pair = (i * 7) % 4;
    for (const [s0, s1, k] of [[p, mid, pair], [mid, q, (pair + 2) % 4]] as [THREE.Vector3, THREE.Vector3, number][]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.075, R * 0.075, s0.distanceTo(s1), 8), mats[k]);
      m.position.copy(s0).add(s1).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(up, s1.clone().sub(s0).normalize());
      g.add(m);
    }
  }
  return Object.assign(g, { materials: [back, ...mats] });
}

// ---------------------------------------------------------------- parts of cells

/** Nucleus, opening towards +Y (`open` = half-angle of the window, 0 = closed): pores, threads of DNA, nucleolus. */
function nucleus(o: { radius?: number; open?: number; pores?: number; color?: Col } = {}) {
  const R = o.radius ?? 1;
  const open = o.open ?? 0;
  const g = new THREE.Group();
  const mat = flesh(o.color ?? cellColors.nucleus, { bumps: 0.12, scale: 5 / R });
  g.add(shell({ radius: R, thickness: R * 0.07, open, material: mat }));
  // pores: little rings all over
  const n = o.pores ?? 90;
  const poreMat = flesh(0x4a2fa0, { rim: 0.3 });
  const pores = dots(n, { geometry: new THREE.TorusGeometry(R * 0.052, R * 0.02, 8, 18), material: poreMat });
  const M = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const z = new THREE.Vector3(0, 0, 1);
  const one = new THREE.Vector3(1, 1, 1);
  const lim = Math.cos(THREE.MathUtils.degToRad(open + (open ? 7 : 0)));
  fibonacci(n).forEach((v, i) => {
    if (open && v.y > lim) return;
    M.compose(v.clone().multiplyScalar(R * 1.004), q.setFromUnitVectors(z, v), one);
    pores.setMatrixAt(i, M);
  });
  g.add(pores);
  const nucleolusMat = flesh(cellColors.nucleolus, { bumps: 0.35, scale: 9 / R });
  const chromatinMat = flesh(cellColors.dna, { rim: 0.2 });
  let nucleolus: THREE.Mesh | null = null;
  let chromatin: THREE.Mesh | null = null;
  if (open) {
    nucleolus = new THREE.Mesh(new THREE.SphereGeometry(R * 0.3, 40, 28), nucleolusMat);
    nucleolus.position.set(R * 0.18, -R * 0.12, 0.1 * R);
    chromatin = tangle({ size: [R * 0.8, R * 0.72, R * 0.8], knots: 70, radius: R * 0.028, seed: 11, material: chromatinMat });
    chromatin.position.y = -R * 0.1;
    g.add(nucleolus, chromatin);
  }
  return Object.assign(g, { materials: [mat, poreMat, nucleolusMat, chromatinMat], nucleolus, chromatin, pores });
}

/** Mitochondrion along X. `open` shows the folded inner membrane (the cut faces +Y). */
function mitochondrion(o: { length?: number; radius?: number; open?: boolean; bend?: number; color?: Col } = {}) {
  const L = o.length ?? 1;
  const R = o.radius ?? L * 0.23;
  const g = new THREE.Group();
  const outer = flesh(o.color ?? cellColors.mitochondrion, { bumps: 0.14, scale: 9 / L, side: THREE.DoubleSide });
  const inner = flesh(0xffc08a, { side: THREE.DoubleSide, rim: 0.2 });
  const bend = o.bend ?? 0;
  if (!o.open) {
    const m = new THREE.Mesh(rodGeometry(R, L, bend), outer);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  } else {
    // lower half of a capsule: outer wall, inner wall, then folds standing inside
    const half = (r: number, len: number) => {
      const pts: THREE.Vector2[] = [];
      const hl = Math.max(len / 2 - r, 0);
      for (let i = 0; i <= 14; i++) {
        const a = -Math.PI / 2 + (i / 14) * (Math.PI / 2);
        pts.push(new THREE.Vector2(Math.cos(a) * r, -hl + Math.sin(a) * r));
      }
      for (let i = 1; i <= 12; i++) pts.push(new THREE.Vector2(r, -hl + (2 * hl * i) / 12));
      for (let i = 1; i <= 14; i++) {
        const a = (i / 14) * (Math.PI / 2);
        pts.push(new THREE.Vector2(Math.max(Math.cos(a) * r, 0), hl + Math.sin(a) * r));
      }
      const geo = new THREE.LatheGeometry(pts, 40, Math.PI / 2, Math.PI);
      geo.rotateZ(Math.PI / 2); // length along X, half below Y=0 after the next turn
      geo.computeBoundingBox();
      if (geo.boundingBox!.max.y > r * 0.5) geo.rotateX(Math.PI);
      geo.computeBoundingBox();
      if (geo.boundingBox!.max.z - geo.boundingBox!.min.z < r * 1.5) geo.rotateX(Math.PI / 2);
      return geo;
    };
    const gOut = half(R, L);
    const gIn = half(R * 0.86, L - R * 0.28);
    const rim = new THREE.Shape();
    const hl = L / 2 - R;
    const ring = (r: number, s: THREE.Shape | THREE.Path) => {
      s.moveTo(-hl, -r);
      s.lineTo(hl, -r);
      s.absarc(hl, 0, r, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(-hl, r);
      s.absarc(-hl, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    };
    ring(R, rim);
    const holePath = new THREE.Path();
    ring(R * 0.86, holePath);
    rim.holes.push(holePath);
    const gRim = new THREE.ShapeGeometry(rim, 20);
    gRim.rotateX(-Math.PI / 2);
    const folds: THREE.BufferGeometry[] = [];
    const n = Math.max(5, Math.round((L / R) * 2.1));
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + R * 0.75 + ((L - R * 1.5) * i) / (n - 1);
      const side = i % 2 ? 1 : -1;
      const w = R * 0.86;
      const s = new THREE.Shape();
      // a rounded fin reaching most of the way across
      s.moveTo(side * w * 0.98, 0.0);
      s.lineTo(-side * w * 0.5, 0.0);
      s.quadraticCurveTo(-side * w * 0.72, 0, -side * w * 0.7, -w * 0.25);
      s.quadraticCurveTo(-side * w * 0.45, -w * 0.8, 0, -w * 0.97);
      s.quadraticCurveTo(side * w * 0.7, -w * 0.7, side * w * 0.98, 0);
      const fin = new THREE.ExtrudeGeometry(s, { depth: R * 0.1, bevelEnabled: true, bevelThickness: R * 0.045, bevelSize: R * 0.045, bevelSegments: 3, curveSegments: 10 });
      fin.translate(0, -R * 0.04, -R * 0.05);
      fin.rotateY(Math.PI / 2);
      fin.translate(x, 0, 0);
      folds.push(fin);
    }
    const all = [[gOut, outer], [gIn, flesh(0xb8400f, { side: THREE.DoubleSide, rim: 0.1 })], [gRim, inner], ...folds.map((x) => [x, inner])] as [THREE.BufferGeometry, THREE.Material][];
    for (const [geo, mat] of all) {
      if (bend) bendGeometry(geo, L, bend);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
  }
  return Object.assign(g, { materials: [outer, inner] });
}

/** Chloroplast, long axis X. `open` takes off the top so the stacks (grana) show. */
function chloroplast(o: { length?: number; open?: boolean } = {}) {
  const L = o.length ?? 1;
  const g = new THREE.Group();
  const mat = flesh(cellColors.chloroplast, { bumps: 0.1, scale: 7 / L, side: THREE.DoubleSide });
  const granaMat = flesh(cellColors.grana, { rim: 0.25 });
  const body = new THREE.Group();
  body.scale.set(1, 0.42, 0.62);
  g.add(body);
  if (!o.open) body.add(new THREE.Mesh(new THREE.SphereGeometry(L / 2, 48, 32), mat));
  else {
    body.add(shell({ radius: L / 2, thickness: L * 0.035, open: 84, material: mat }));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(L * 0.465, 48), flesh(0x8fdc7a, { rim: 0.1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -L * 0.06;
    body.add(floor);
    const disc = new THREE.CylinderGeometry(L * 0.056, L * 0.056, L * 0.016, 24);
    const spots: [number, number, number][] = [[-0.31, 0.02, 5], [-0.17, 0.14, 6], [-0.16, -0.13, 6], [0, 0.03, 7], [0.02, -0.19, 5], [0.04, 0.2, 5], [0.17, -0.07, 7], [0.18, 0.12, 5], [0.33, 0, 5]];
    const total = spots.reduce((s, x) => s + x[2], 0);
    const inst = dots(total, { geometry: disc, material: granaMat });
    let k = 0;
    for (const [x, z, n] of spots) for (let i = 0; i < n; i++) inst.put(k++, x * L, L * (-0.015 + i * 0.0215), z * L * 0.8);
    inst.castShadow = true;
    g.add(inst);
  }
  g.traverse((x) => {
    x.castShadow = x.receiveShadow = true;
  });
  return Object.assign(g, { materials: [mat, granaMat] });
}

/** Golgi body: a stack of curved, flattened sacs. Receiving side −Y, shipping side +Y. */
function golgi(o: { radius?: number; layers?: number } = {}) {
  const R = o.radius ?? 0.5;
  const n = o.layers ?? 5;
  const g = new THREE.Group();
  const mat = flesh(cellColors.golgi, { bumps: 0.06, side: THREE.DoubleSide });
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const w = R * (0.78 + 0.22 * Math.sin(Math.PI * (0.15 + k * 0.8)));
    const y = (i - (n - 1) / 2) * R * 0.24;
    // a flattened sac, longer than wide, cupped, with fat rims
    const s = sweep(
      (u) => {
        const x = (u - 0.5) * 2 * w;
        return new THREE.Vector3(x, y + (x * x * 0.42) / R, 0);
      },
      (u) => {
        const t = (u - 0.5) * 2;
        const fat = 0.052 + 0.045 * Math.pow(Math.abs(t), 3);
        return [new THREE.Vector3(0, 0, R * (0.52 - 0.12 * t * t)), new THREE.Vector3(0, R * fat, 0)];
      },
      { nu: 60, nv: 28, square: 0.8, material: mat },
    );
    g.add(s);
  }
  return Object.assign(g, { materials: [mat] });
}

/**
 * Rough ER: folded sheets wrapped around a ball of radius `inner` (the nucleus), studded with ribosomes.
 * Sheets lie round the Y axis between angles a0..a1 (degrees).
 */
function roughER(o: { inner?: number; layers?: number; gap?: number; a0?: number; a1?: number; height?: number; ribosomes?: number } = {}) {
  const R0 = o.inner ?? 1.15;
  const gap = o.gap ?? 0.17;
  const n = o.layers ?? 4;
  const g = new THREE.Group();
  const mat = flesh(cellColors.er, { bumps: 0.05, side: THREE.DoubleSide, rim: 0.35 });
  const dotMat = flesh(cellColors.ribosome, { rim: 0.2 });
  const d2r = THREE.MathUtils.degToRad;
  const spots: THREE.Vector3[] = [];
  const r = rng(5);
  for (let i = 0; i < n; i++) {
    const A0 = d2r((o.a0 ?? -70) + i * 6 * (i % 2 ? 1 : -0.5));
    const A1 = d2r((o.a1 ?? 70) - i * 5);
    const H = (o.height ?? 0.55) * (1 - i * 0.06);
    const rad = (u: number) => R0 + i * gap + Math.sin(u * 16 + i * 1.7) * gap * 0.2;
    const ang = (u: number) => A0 + (A1 - A0) * u;
    const c = (u: number) => new THREE.Vector3(Math.sin(ang(u)) * rad(u), Math.sin(u * 7 + i) * 0.04, Math.cos(ang(u)) * rad(u));
    const ax = (u: number): [THREE.Vector3, THREE.Vector3] => [new THREE.Vector3(0, H, 0), new THREE.Vector3(Math.sin(ang(u)), 0, Math.cos(ang(u))).multiplyScalar(gap * 0.26)];
    g.add(sweep(c, ax, { nu: 120, nv: 28, square: 0.62, material: mat }));
    const per = Math.round((o.ribosomes ?? 320) / n);
    for (let j = 0; j < per; j++) {
      const u = 0.03 + r() * 0.94;
      const side = r() < 0.6 ? 1 : -1;
      const v = (r() * 2 - 1) * 0.9;
      const [, b] = ax(u);
      spots.push(c(u).add(new THREE.Vector3(0, v * H, 0)).addScaledVector(b, side * 1.05 * Math.pow(1 - Math.pow(Math.abs(v), 3.2), 0.31)));
    }
  }
  const inst = dots(spots.length, { radius: gap * 0.11, material: dotMat });
  spots.forEach((p, i) => inst.put(i, p.x, p.y, p.z));
  g.add(inst);
  return Object.assign(g, { materials: [mat, dotMat], spots });
}

/** Centriole: the 9-sided barrel of tubes, axis Y. */
function centriole(o: { radius?: number; length?: number } = {}) {
  const R = o.radius ?? 0.12;
  const L = o.length ?? 0.36;
  const mat = flesh(0xff8fc0);
  const tube = new THREE.CylinderGeometry(R * 0.16, R * 0.16, L, 10);
  const inst = new THREE.InstancedMesh(tube, mat, 27);
  const M = new THREE.Matrix4();
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 3; j++) {
      const a = (i / 9) * Math.PI * 2 + j * 0.22;
      const r = R * (0.72 + j * 0.17);
      inst.setMatrixAt(i * 3 + j, M.makeTranslation(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
  inst.castShadow = true;
  return Object.assign(new THREE.Group().add(inst), { materials: [mat] });
}

/** Red blood cell (real biconcave profile, Evans & Fung), flat side up (+Y). */
function redCell(radius = 1, material?: THREE.Material) {
  const pts: THREE.Vector2[] = [];
  const D = 2;
  const z = (r: number) => {
    const q = (r * r) / (D * D);
    return D * Math.sqrt(Math.max(1 - 4 * q, 0)) * (0.0518 + 2.0026 * q - 4.491 * q * q);
  };
  const n = 44;
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(Math.sin((i / n) * (Math.PI / 2)), 0));
  const prof = [...pts.map((p) => new THREE.Vector2(p.x, -z(p.x))), ...pts.slice(0, -1).reverse().map((p) => new THREE.Vector2(p.x, z(p.x)))];
  const g = new THREE.LatheGeometry(prof.map((p) => p.multiplyScalar(radius)), 64);
  const m = new THREE.Mesh(g, material ?? flesh(0xd8323c, { rim: 0.55, rimColor: 0xff7a6a, roughness: 0.35, speckle: 0.08 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- moving hairs

export interface Hairs extends THREE.Mesh {
  /** seconds; speed in beats per second */
  beat(time: number, speed?: number): void;
}

/** A coat of beating hairs (cilia). roots: where each starts, dirs: which way it points, sweeps: which way it beats. */
function cilia(roots: THREE.Vector3[], dirs: THREE.Vector3[], sweeps: THREE.Vector3[], o: { length?: number; radius?: number; color?: Col; phase?: (i: number) => number; opacity?: number } = {}): Hairs {
  const L = o.length ?? 0.15;
  const R = o.radius ?? L * 0.035;
  const seg = 6;
  const P: number[] = [], Nn: number[] = [], K: number[] = [], S: number[] = [], Ph: number[] = [], I: number[] = [];
  const x = new THREE.Vector3(), y = new THREE.Vector3(), p = new THREE.Vector3(), nn = new THREE.Vector3();
  roots.forEach((root, i) => {
    const d = dirs[i], s = sweeps[i];
    x.copy(Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(d).normalize();
    y.copy(d).cross(x);
    const base = P.length / 3;
    const ph = o.phase ? o.phase(i) : root.x * 6;
    for (let a = 0; a <= seg; a++) {
      const k = a / seg;
      const rr = R * (1 - k * 0.75);
      for (let b = 0; b < 4; b++) {
        const t = (b / 4) * Math.PI * 2;
        nn.copy(x).multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t));
        p.copy(root).addScaledVector(d, k * L).addScaledVector(nn, rr);
        P.push(p.x, p.y, p.z);
        Nn.push(nn.x, nn.y, nn.z);
        K.push(k);
        S.push(s.x, s.y, s.z);
        Ph.push(ph);
      }
    }
    for (let a = 0; a < seg; a++)
      for (let b = 0; b < 4; b++) {
        const q = base + a * 4 + b, q2 = base + a * 4 + ((b + 1) % 4);
        I.push(q, q + 4, q2, q2, q + 4, q2 + 4);
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 3));
  g.setAttribute('aPh', new THREE.Float32BufferAttribute(Ph, 1));
  g.setIndex(I);
  const t = uniform(0);
  const m = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(o.color ?? 0xd8fff6), emissive: new THREE.Color(o.color ?? 0xd8fff6), emissiveIntensity: 0.3, roughness: 0.5, transparent: true, opacity: o.opacity ?? 0.75 });
  const k = attribute('aK', 'float');
  const w = t.sub(attribute('aPh', 'float'));
  m.positionNode = positionLocal.add((attribute('aS', 'vec3') as any).mul(sin(w).mul(0.6).add(sin(w.mul(2)).mul(0.2)).mul((k as any).pow(1.6)).mul(L)));
  const mesh = new THREE.Mesh(g, m) as unknown as Hairs;
  mesh.frustumCulled = false;
  mesh.beat = (time, speed = 2) => {
    t.value = time * speed * Math.PI * 2;
  };
  return mesh;
}

export interface Flagellum extends THREE.Mesh {
  /** turns = how many times it has spun round */
  spin(turns: number): void;
  /** 0 = limp, 1 = full corkscrew */
  curl: number;
}

/** A spinning corkscrew tail along −X from the origin. */
function flagellum(o: { length?: number; radius?: number; width?: number; turns?: number; color?: Col; phase?: number; bumps?: number } = {}): Flagellum {
  const L = o.length ?? 3;
  const R = o.radius ?? 0.03;
  const W = o.width ?? 0.2;
  const g = new THREE.CylinderGeometry(R, R * 0.7, L, 10, 160, false);
  g.rotateZ(-Math.PI / 2);
  g.translate(-L / 2, 0, 0);
  const t = uniform(0);
  const curl = uniform(1);
  const m = flesh(o.color ?? 0xb9a5ff, { rim: 0.4, bumps: o.bumps, scale: 7 });
  const u = positionLocal.x.negate().div(L); // 0 at the root
  const a = u.mul((o.turns ?? 3) * Math.PI * 2).sub(t).add(o.phase ?? 0);
  const amp = u.mul(6).clamp(0, 1).mul(curl).mul(W);
  m.positionNode = positionLocal.add(vec3(0, cos(a).mul(amp), sin(a).mul(amp)));
  const mesh = new THREE.Mesh(g, m) as unknown as Flagellum;
  mesh.frustumCulled = false;
  mesh.spin = (turns) => {
    t.value = turns * Math.PI * 2;
  };
  Object.defineProperty(mesh, 'curl', { get: () => curl.value, set: (v: number) => (curl.value = v) });
  return mesh;
}

/** Floating specks in the water around a cell; call .drift(time, [vx,vy,vz]) every frame. */
function specks(o: { count?: number; size?: P3; radius?: number; color?: Col; opacity?: number; seed?: number; clear?: number } = {}) {
  const n = o.count ?? 140;
  const S = o.size ?? [12, 7, 12];
  const r = rng(o.seed ?? 9);
  const mat = membrane(o.color ?? 0x9fd8ff, { opacity: o.opacity ?? 0.12, rim: 0.4, glow: 0.5 });
  const d = dots(n, { geometry: new THREE.IcosahedronGeometry(o.radius ?? 0.035, 2), material: mat });
  const seeds = Array.from({ length: n }, () => [r(), r(), r(), 0.35 + r() * r() * 1.4, r() * 6.28]);
  const mod = (x: number) => x - Math.floor(x);
  const drift = (time: number, v: P3 = [0, 0, 0]) => {
    for (let i = 0; i < n; i++) {
      const s = seeds[i];
      const x = (mod(s[0] + (v[0] * time) / S[0]) - 0.5) * S[0] + Math.sin(time * 0.4 + s[4]) * 0.08;
      const y = (mod(s[1] + (v[1] * time) / S[1]) - 0.5) * S[1] + Math.sin(time * 0.33 + s[4] * 2) * 0.08;
      const z = (mod(s[2] + (v[2] * time) / S[2]) - 0.5) * S[2];
      const edge = Math.min(0.5 - Math.abs(x / S[0]), 0.5 - Math.abs(z / S[2]), 0.5 - Math.abs(y / S[1]));
      let k = Math.min(Math.max(edge * 10, 0), 1);
      if (o.clear && Math.hypot(x, y, z) < o.clear) k = 0;
      d.put(i, x, y, z, s[3] * k);
    }
    d.done();
  };
  drift(0);
  d.userData.ignoreBounds = true;
  return Object.assign(d, { drift, mat });
}

export const cellKit = {
  colors: cellColors,
  rng,
  flesh,
  membrane,
  scan,
  dic,
  blob,
  shell,
  sweep,
  rodGeometry,
  dots,
  grains,
  paint,
  molecules,
  fibonacci,
  tangle,
  dna,
  nucleus,
  mitochondrion,
  chloroplast,
  golgi,
  roughER,
  centriole,
  redCell,
  cilia,
  flagellum,
  specks,
};
