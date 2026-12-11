// Organic drawing tools for 2D scenes: biology, anatomy, natural forms.
// Engineering scenes use rectangles, hatching and pipes; living things need
// smooth curves, soft shading, shapes that squeeze and blood that looks like
// blood. These helpers make that the easy path.

const NS = 'http://www.w3.org/2000/svg';
type Pt = [number, number];
type Parent = SVGElement;

let uid = 0;

// Filter region in canvas units. The default (a box around the shape's geometry) clips the
// stroke of thin or straight shapes — a vertical vessel would render only a few px wide.
const REGION = { filterUnits: 'userSpaceOnUse', x: -400, y: -400, width: 2400, height: 1700 };

/** Smooth closed or open curve through points (Catmull–Rom → cubic Bézier). Returns path data. */
export function spline(pts: Pt[], closed = true, tension = 0.5): string {
  const n = pts.length;
  if (n < 2) return '';
  const P = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.min(Math.max(i, 0), n - 1)]);
  const k = tension / 3;
  let d = `M${P(0)[0].toFixed(1)},${P(0)[1].toFixed(1)}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1);
    const p1 = P(i);
    const p2 = P(i + 1);
    const p3 = P(i + 2);
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return closed ? d + ' Z' : d;
}

/** Interpolate two point lists of equal length (shape A → shape B). */
export function lerpPts(a: Pt[], b: Pt[], k: number): Pt[] {
  return a.map((p, i) => [p[0] + (b[i][0] - p[0]) * k, p[1] + (b[i][1] - p[1]) * k]);
}

/** Scale points toward/away from a centre (squeeze a chamber: s < 1). */
export function scalePts(pts: Pt[], s: number, center?: Pt): Pt[] {
  const c = center ?? centroid(pts);
  return pts.map(([x, y]) => [c[0] + (x - c[0]) * s, c[1] + (y - c[1]) * s]);
}

export function centroid(pts: Pt[]): Pt {
  const s = pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]);
  return [s[0] / pts.length, s[1] / pts.length];
}

export interface Blob {
  el: SVGPathElement;
  /** Redraw through new points (same count) — use with lerpPts/scalePts to animate. */
  set(pts: Pt[]): void;
  points: Pt[];
}

export interface Vessel {
  el: SVGGElement;
  /** Centre-line path (feed to cells() for flow). */
  center: SVGPathElement;
  set(pts: Pt[]): void;
}

export interface Cells {
  el: SVGGElement;
  /** time from f.time; speed in path-lengths per second; opacity 0..1. */
  update(time: number, speed?: number, opacity?: number): void;
}

export interface OrganicKit {
  /** Path data for a smooth curve through points. */
  spline(pts: Pt[], closed?: boolean, tension?: number): string;
  lerpPts(a: Pt[], b: Pt[], k: number): Pt[];
  scalePts(pts: Pt[], s: number, center?: Pt): Pt[];
  centroid(pts: Pt[]): Pt;
  /** Smooth closed organic shape through points. Style like ctx.path; `filter` may be ctx.emboss()/ctx.innerShadow(). */
  blob(pts: Pt[], style?: Record<string, string | number | undefined>, parent?: Parent): Blob;
  /**
   * Fill URL for a gradient. type 'radial' (centre→edge) or 'linear' (angle in degrees, 90 = top→bottom).
   * stops: [offset 0..1, color, opacity?][]
   */
  gradient(stops: [number, string, number?][], opts?: { type?: 'radial' | 'linear'; angle?: number; cx?: number; cy?: number; r?: number }): string;
  /** Filter URL: soft 3D sheen for tissue, organs, vessels (glossy, lit from top-left). */
  emboss(opts?: { strength?: number; blur?: number }): string;
  /** Filter URL: shadow inside a shape — makes cavities and lumens read as hollow. */
  innerShadow(opts?: { blur?: number; opacity?: number }): string;
  /** Filter URL: soft outer glow (highlighting a structure). */
  glow(color?: string, size?: number): string;
  /** Blood vessel / duct / tube along a smooth centre-line: wall + lumen + sheen. */
  vessel(pts: Pt[], opts?: { width?: number; color?: string; wall?: string; lumen?: string }, parent?: Parent): Vessel;
  /** Red/blue blood cells (or any cells) flowing along a path, oriented with the flow, spread across `spread` px. */
  cells(path: SVGPathElement, opts?: { count?: number; size?: number; color?: string; core?: string; spread?: number }, parent?: Parent): Cells;
  /**
   * LIQUID flowing along a centre-line: blood, water, sap, lymph. A continuous body of fluid
   * with soft surges and a gloss highlight travelling through it, never separate particles.
   * Draw it over a ctx.vessel() lumen with width ≈ 0.62 × vessel width, or alone (base: true).
   */
  liquid(pts: Pt[], opts?: LiquidOptions, parent?: Parent): Liquid;
  /**
   * GAS as soft drifting mist streaming along a path (O₂, CO₂, steam, smoke): blurred, overlapping
   * puffs that read as a cloud, not dots. Fades in at the start and out at the end of the path.
   */
  gas(pts: Pt[], opts?: { color?: string; count?: number; size?: number; spread?: number }, parent?: Parent): Gas;
}

export interface LiquidOptions {
  width?: number;
  /** Main fluid colour. */
  color?: string;
  /** Colour of the surges/highlights inside the fluid (default: a lighter tint of color). */
  light?: string;
  /** Draw the solid fluid body (default true). Set false for "currents" inside a pool (chambers, tanks). */
  base?: boolean;
  /** Linear gradient fill instead of a flat colour: e.g. blue → red for blood picking up oxygen. Applied along the x axis of the path's bounding box unless angle is given. */
  gradient?: [number, string][];
  gradientAngle?: number;
}

export interface Liquid {
  el: SVGGElement;
  /**
   * Advance the flow. `distance` = how far the fluid has travelled in px (f.time × speed, or integrate
   * speed × f.dt for a pulsing flow). `opacity` 0..1. `fill` 0..1 reveals the fluid from the start of the
   * path — use it to show liquid arriving / filling a vessel. `intensity` 0..1 brightens the surges
   * (e.g. 1 at each heartbeat's ejection for a visible pulse; default 0.6).
   */
  flow(distance: number, opacity?: number, fill?: number, intensity?: number): void;
  set(pts: Pt[]): void;
}

export interface Gas {
  el: SVGGElement;
  /** time from f.time; speed in path-lengths per second; opacity 0..1. */
  update(time: number, speed?: number, opacity?: number): void;
}

export function createOrganic(svgEl: SVGSVGElement, defs: SVGDefsElement, root: SVGGElement): OrganicKit {
  const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number | undefined> = {}, parent: Element = root) => {
    const e = document.createElementNS(NS, tag) as SVGElementTagNameMap[K];
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined) e.setAttribute(k, String(v));
    parent.appendChild(e);
    return e;
  };
  const filterCache = new Map<string, string>();
  const cached = (key: string, make: (id: string) => void) => {
    const hit = filterCache.get(key);
    if (hit) return hit;
    const id = `org-${uid++}`;
    make(id);
    const url = `url(#${id})`;
    filterCache.set(key, url);
    return url;
  };

  const kit: OrganicKit = {
    spline,
    lerpPts,
    scalePts,
    centroid,
    blob(pts, style = {}, parent) {
      const p = el('path', { d: spline(pts), fill: 'none', ...style }, parent ?? root);
      const b: Blob = {
        el: p,
        points: pts,
        set(next) {
          b.points = next;
          p.setAttribute('d', spline(next));
        },
      };
      return b;
    },
    gradient(stops, opts = {}) {
      const id = `grad-${uid++}`;
      let g: SVGElement;
      if ((opts.type ?? 'radial') === 'radial') {
        g = el('radialGradient', { id, cx: opts.cx ?? 0.42, cy: opts.cy ?? 0.38, r: opts.r ?? 0.75 }, defs);
      } else {
        const a = ((opts.angle ?? 90) * Math.PI) / 180;
        g = el('linearGradient', { id, x1: 0.5 - Math.cos(a) / 2, y1: 0.5 - Math.sin(a) / 2, x2: 0.5 + Math.cos(a) / 2, y2: 0.5 + Math.sin(a) / 2 }, defs);
      }
      for (const [o, c, op] of stops) el('stop', { offset: o, 'stop-color': c, 'stop-opacity': op ?? 1 }, g);
      return `url(#${id})`;
    },
    emboss(opts = {}) {
      const strength = opts.strength ?? 0.55;
      const blur = opts.blur ?? 7;
      return cached(`emboss-${strength}-${blur}`, (id) => {
        const f = el('filter', { id, ...REGION, 'color-interpolation-filters': 'sRGB' }, defs);
        el('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: blur, result: 'b' }, f);
        const spec = el('feSpecularLighting', { in: 'b', surfaceScale: 5, specularConstant: strength, specularExponent: 22, 'lighting-color': '#ffffff', result: 's' }, f);
        el('fePointLight', { x: 300, y: -200, z: 520 }, spec);
        el('feComposite', { in: 's', in2: 'SourceAlpha', operator: 'in', result: 'si' }, f);
        el('feComposite', { in: 'SourceGraphic', in2: 'si', operator: 'arithmetic', k1: 0, k2: 1, k3: 0.9, k4: 0 }, f);
      });
    },
    innerShadow(opts = {}) {
      const blur = opts.blur ?? 9;
      const op = opts.opacity ?? 0.6;
      return cached(`inner-${blur}-${op}`, (id) => {
        const f = el('filter', { id, ...REGION }, defs);
        const ct = el('feComponentTransfer', { in: 'SourceAlpha', result: 'inv' }, f);
        el('feFuncA', { type: 'table', tableValues: '1 0' }, ct);
        el('feGaussianBlur', { in: 'inv', stdDeviation: blur, result: 'blur' }, f);
        el('feOffset', { in: 'blur', dx: 0, dy: 5, result: 'off' }, f);
        el('feComposite', { in: 'off', in2: 'SourceAlpha', operator: 'in', result: 'shadow' }, f);
        el('feFlood', { 'flood-color': '#000', 'flood-opacity': op, result: 'col' }, f);
        el('feComposite', { in: 'col', in2: 'shadow', operator: 'in', result: 'sh' }, f);
        const m = el('feMerge', {}, f);
        el('feMergeNode', { in: 'SourceGraphic' }, m);
        el('feMergeNode', { in: 'sh' }, m);
      });
    },
    glow(color = '#ffb547', size = 10) {
      return cached(`glow-${color}-${size}`, (id) => {
        const f = el('filter', { id, ...REGION }, defs);
        el('feGaussianBlur', { in: 'SourceAlpha', stdDeviation: size, result: 'b' }, f);
        el('feFlood', { 'flood-color': color, 'flood-opacity': 0.8, result: 'c' }, f);
        el('feComposite', { in: 'c', in2: 'b', operator: 'in', result: 'g' }, f);
        const m = el('feMerge', {}, f);
        el('feMergeNode', { in: 'g' }, m);
        el('feMergeNode', { in: 'SourceGraphic' }, m);
      });
    },
    vessel(pts, opts = {}, parent) {
      const w = opts.width ?? 46;
      const color = opts.color ?? '#b3405a';
      const g = el('g', {}, parent ?? root);
      const d = spline(pts, false);
      const wall = el('path', { d, fill: 'none', stroke: opts.wall ?? color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', filter: kit.emboss({ strength: 0.5, blur: 6 }) }, g);
      const lumen = el('path', { d, fill: 'none', stroke: opts.lumen ?? '#000', 'stroke-opacity': opts.lumen ? 1 : 0.28, 'stroke-width': w * 0.62, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
      const center = el('path', { d, fill: 'none', stroke: 'none' }, g);
      return {
        el: g,
        center,
        set(next) {
          const nd = spline(next, false);
          wall.setAttribute('d', nd);
          lumen.setAttribute('d', nd);
          center.setAttribute('d', nd);
        },
      };
    },
    cells(path, opts = {}, parent) {
      const count = opts.count ?? 18;
      const size = opts.size ?? 9;
      const spread = opts.spread ?? 14;
      const g = el('g', {}, parent ?? root);
      const items = Array.from({ length: count }, (_, i) => {
        // deterministic per-cell variation
        const r1 = fract(Math.sin(i * 12.9898) * 43758.5453);
        const r2 = fract(Math.sin(i * 78.233) * 12543.123);
        const c = el('g', {}, g);
        const s = size * (0.85 + 0.3 * r1);
        el('ellipse', { rx: s, ry: s * 0.62, fill: opts.color ?? '#e04a4a' }, c);
        el('ellipse', { rx: s * 0.45, ry: s * 0.26, fill: opts.core ?? '#9e2330', opacity: 0.85 }, c);
        return { c, off: (r2 - 0.5) * spread, phase: r1 * 0.07 };
      });
      let total = 0;
      let lastD = '';
      return {
        el: g,
        update(time, speed = 0.12, opacity = 1) {
          g.setAttribute('opacity', String(opacity));
          if (opacity < 0.01) return;
          const d = path.getAttribute('d') ?? '';
          if (d !== lastD) {
            lastD = d;
            total = path.getTotalLength();
          }
          if (!total) return;
          items.forEach((it, i) => {
            let u = (i / count + it.phase + time * speed) % 1;
            if (u < 0) u += 1;
            const L = u * total;
            const p = path.getPointAtLength(L);
            const q = path.getPointAtLength(Math.min(L + 2, total));
            const ang = Math.atan2(q.y - p.y, q.x - p.x);
            const nx = -Math.sin(ang) * it.off;
            const ny = Math.cos(ang) * it.off;
            // fade in/out at the ends of the path
            const edge = Math.min(u, 1 - u) * 12;
            it.c.setAttribute('transform', `translate(${(p.x + nx).toFixed(1)},${(p.y + ny).toFixed(1)}) rotate(${((ang * 180) / Math.PI).toFixed(1)})`);
            it.c.setAttribute('opacity', Math.min(edge, 1).toFixed(2));
          });
        },
      };
    },
    liquid(pts, opts = {}, parent) {
      const w = opts.width ?? 28;
      const color = opts.color ?? '#c0283c';
      const light = opts.light ?? mixHex(color, '#ffffff', 0.42);
      const soft = opts.base === false;
      const g = el('g', {}, parent ?? root);
      const d0 = spline(pts, false);
      const common = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
      const paint = opts.gradient ? kit.gradient(opts.gradient, { type: 'linear', angle: opts.gradientAngle ?? 0 }) : color;
      const paths: SVGPathElement[] = [];
      const add = (attrs: Record<string, string | number | undefined>) => {
        const p = el('path', { d: d0, ...common, ...attrs }, g);
        paths.push(p);
        return p;
      };
      // the fluid body, with a darker core so it reads as a filled, rounded volume
      if (opts.base !== false) {
        add({ stroke: paint, 'stroke-width': w });
        add({ stroke: '#000', 'stroke-width': w * 0.45, opacity: 0.18, filter: blurFilter(w * 0.2) });
      }
      // surges: long soft bands of lighter fluid travelling through it
      const surgeA = add({ stroke: light, 'stroke-width': w * (soft ? 0.85 : 0.72), 'stroke-dasharray': `${(w * 2.4).toFixed(1)} ${(w * 3.6).toFixed(1)}`, opacity: opts.base === false ? 0.42 : 0.5, filter: blurFilter(w * 0.24) });
      const surgeB = add({ stroke: light, 'stroke-width': w * 0.38, 'stroke-dasharray': `${(w * 1.3).toFixed(1)} ${(w * 5.3).toFixed(1)}`, opacity: 0.4, filter: blurFilter(w * 0.16) });
      // a gloss streak that slides along the surface
      const gloss = add({ stroke: '#fff', 'stroke-width': Math.max(w * 0.11, 1.4), 'stroke-dasharray': `${(w * 4.2).toFixed(1)} ${(w * 2.8).toFixed(1)}`, opacity: opts.base === false ? 0.12 : 0.26, filter: blurFilter(Math.max(w * 0.05, 0.6)) });

      // reveal mask for liquid arriving along the path
      const maskId = `liqmask-${uid++}`;
      const mask = el('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: -400, y: -400, width: 2400, height: 1700 }, defs);
      const maskPath = el('path', { d: d0, fill: 'none', stroke: '#fff', 'stroke-width': w * 1.6, 'stroke-linecap': 'round' }, mask);
      g.setAttribute('mask', `url(#${maskId})`);
      let len = 0;
      return {
        el: g,
        set(next) {
          const d = spline(next, false);
          paths.forEach((p) => p.setAttribute('d', d));
          maskPath.setAttribute('d', d);
          len = 0;
        },
        flow(distance, opacity = 1, fill = 1, intensity = 0.6) {
          g.setAttribute('opacity', String(opacity));
          if (opacity < 0.01) return;
          const off = -distance;
          surgeA.setAttribute('stroke-dashoffset', off.toFixed(1));
          surgeA.setAttribute('opacity', ((soft ? 0.45 : 0.32) + 0.55 * intensity).toFixed(2));
          surgeB.setAttribute('opacity', (0.25 + 0.5 * intensity).toFixed(2));
          surgeB.setAttribute('stroke-dashoffset', (off * 1.35 + w * 2).toFixed(1));
          gloss.setAttribute('stroke-dashoffset', (off * 1.1).toFixed(1));
          if (!len) len = maskPath.getTotalLength() + w * 2;
          if (fill >= 0.999) maskPath.removeAttribute('stroke-dasharray');
          else maskPath.setAttribute('stroke-dasharray', `${(len * Math.max(fill, 0)).toFixed(1)} ${(len * 2).toFixed(1)}`);
        },
      };
    },
    gas(pts, opts = {}, parent) {
      const count = opts.count ?? 14;
      const size = opts.size ?? 34;
      const spread = opts.spread ?? size * 1.2;
      const color = opts.color ?? '#7fd4ff';
      const g = el('g', { filter: blurFilter(size * 0.3) }, parent ?? root);
      const path = el('path', { d: spline(pts, false), fill: 'none', stroke: 'none' }, g);
      const puffFill = kit.gradient([[0, color, 0.65], [0.55, color, 0.28], [1, color, 0]]);
      const puffs = Array.from({ length: count }, (_, i) => {
        const r1 = fract(Math.sin(i * 12.9898) * 43758.5453);
        const r2 = fract(Math.sin(i * 78.233) * 12543.123);
        const c = el('circle', { r: (size * (0.7 + 0.6 * r1)).toFixed(1), fill: puffFill }, g);
        return { c, off: (r2 - 0.5) * spread, phase: r1 * 0.11, wob: 0.6 + r2 };
      });
      let total = 0;
      return {
        el: g,
        update(time, speed = 0.06, opacity = 1) {
          g.setAttribute('opacity', String(opacity));
          if (opacity < 0.01) return;
          if (!total) total = path.getTotalLength();
          puffs.forEach((p, i) => {
            let u = (i / count + p.phase + time * speed) % 1;
            if (u < 0) u += 1;
            const L = u * total;
            const a = path.getPointAtLength(L);
            const b = path.getPointAtLength(Math.min(L + 2, total));
            const ang = Math.atan2(b.y - a.y, b.x - a.x);
            const wob = Math.sin(time * 1.1 * p.wob + i) * size * 0.25;
            const o = p.off + wob;
            p.c.setAttribute('cx', (a.x - Math.sin(ang) * o).toFixed(1));
            p.c.setAttribute('cy', (a.y + Math.cos(ang) * o).toFixed(1));
            p.c.setAttribute('opacity', Math.min(Math.min(u, 1 - u) * 5, 1).toFixed(2));
          });
        },
      };
    },
  };

  function blurFilter(std: number) {
    const s = Math.max(Math.round(std * 2) / 2, 0.5);
    return cached(`blur-${s}`, (id) => {
      const f = el('filter', { id, ...REGION }, defs);
      el('feGaussianBlur', { stdDeviation: s }, f);
    });
  }

  return kit;
}

function mixHex(a: string, b: string, k: number) {
  const pa = parseInt(a.replace('#', ''), 16);
  const pb = parseInt(b.replace('#', ''), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const m = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * k);
  return `#${((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, '0')}`;
}

function fract(x: number) {
  return x - Math.floor(x);
}
