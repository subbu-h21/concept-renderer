import ELK from 'elkjs/lib/elk.bundled.js';
import type { ElkNode } from 'elkjs/lib/elk-api';
import { createHud, type Hud } from './hud';
import { createOrganic, type OrganicKit } from './organic2d';
import { theme, palette } from './theme';
import type { Frame, SceneDef } from './types';

// 2D scenes draw into an SVG with a fixed 1600×900 coordinate system, so
// generated code never deals with screen sizes. Everything scales to fit.

const NS = 'http://www.w3.org/2000/svg';
export const W = 1600;
export const H = 900;

type Attrs = Record<string, string | number | undefined | null>;
type Parent = SVGElement;

export interface Style {
  fill?: string;
  stroke?: string;
  width?: number;
  opacity?: number;
  dash?: string;
  round?: boolean;
  [attr: string]: string | number | boolean | undefined;
}

function applyStyle(el: SVGElement, s: Style = {}) {
  const { fill, stroke, width, opacity, dash, round, ...rest } = s;
  if (fill !== undefined) el.setAttribute('fill', fill);
  if (stroke !== undefined) el.setAttribute('stroke', stroke);
  if (width !== undefined) el.setAttribute('stroke-width', String(width));
  if (opacity !== undefined) el.setAttribute('opacity', String(opacity));
  if (dash !== undefined) el.setAttribute('stroke-dasharray', dash);
  if (round) {
    el.setAttribute('stroke-linecap', 'round');
    el.setAttribute('stroke-linejoin', 'round');
  }
  for (const [k, v] of Object.entries(rest)) if (v !== undefined) el.setAttribute(k, String(v));
}

export interface Arrow2D {
  el: SVGGElement;
  set(x1: number, y1: number, x2: number, y2: number): Arrow2D;
  opacity: number;
}

export interface Dots2D {
  el: SVGGElement;
  /** time from f.time; speed in path-lengths per second (negative = reverse). */
  update(time: number, speed?: number, opacity?: number): void;
}

export interface Callout {
  el: SVGGElement;
  text: string;
  opacity: number;
  /** Move the anchor point (label follows with the same offset). */
  moveTo(x: number, y: number): void;
}

export interface PlotSeries {
  /** The curve's path (e.g. to fade it: el.setAttribute('opacity', v)). */
  el: SVGPathElement;
  set(points: [number, number][]): void;
  fn(f: (x: number) => number, samples?: number): void;
}

export interface Plot {
  el: SVGGElement;
  series(color?: string, width?: number): PlotSeries;
  marker(color?: string): { set(x: number, y: number, label?: string): void; opacity: number };
  toX(v: number): number;
  toY(v: number): number;
}

export interface FlowNode {
  id: string;
  label: string;
  sub?: string;
  color?: string;
}
export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

export interface FlowHandle {
  el: SVGGElement;
  /** 0..1 emphasis for a node (glow + full colour). Unset nodes are dimmed while any node is active. */
  node(id: string, active: number): void;
  /** 0..1 activity for edge index or "from>to": animates particles along it. */
  edge(key: number | string, active: number): void;
  /** Call once per frame after setting node/edge activity. */
  update(f: Frame): void;
  /** Centre of a node in scene coordinates. */
  center(id: string): [number, number];
  /** Middle of a node's top / bottom edge in scene coordinates (anchor callouts here, not on the text). */
  top(id: string): [number, number];
  bottom(id: string): [number, number];
}

export interface Ctx2D extends OrganicKit {
  W: number;
  H: number;
  svg: SVGSVGElement;
  /** Root group all drawing goes into by default. */
  root: SVGGElement;
  theme: typeof theme;
  palette: string[];
  hud: Hud;
  el<K extends keyof SVGElementTagNameMap>(tag: K, attrs?: Attrs, parent?: Parent): SVGElementTagNameMap[K];
  g(parent?: Parent): SVGGElement;
  rect(x: number, y: number, w: number, h: number, style?: Style & { r?: number }, parent?: Parent): SVGRectElement;
  circle(cx: number, cy: number, r: number, style?: Style, parent?: Parent): SVGCircleElement;
  line(x1: number, y1: number, x2: number, y2: number, style?: Style, parent?: Parent): SVGLineElement;
  path(d: string, style?: Style, parent?: Parent): SVGPathElement;
  poly(points: [number, number][], style?: Style, parent?: Parent): SVGPolygonElement;
  text(x: number, y: number, str: string, style?: Style & { size?: number; anchor?: 'start' | 'middle' | 'end'; weight?: number; mono?: boolean }, parent?: Parent): SVGTextElement;
  /** Fill URL for a CAD-style hatched section (cut material). */
  hatch(color?: string, bg?: string): string;
  /** Fill URL for a linear gradient (metal look). */
  metal(light?: string, dark?: string, vertical?: boolean): string;
  arrow(x1: number, y1: number, x2: number, y2: number, style?: { color?: string; width?: number; label?: string }, parent?: Parent): Arrow2D;
  dots(path: SVGPathElement | string, style?: { count?: number; r?: number; color?: string }, parent?: Parent): Dots2D;
  callout(x: number, y: number, text: string, opts?: { dx?: number; dy?: number; steps?: number[]; color?: string }, parent?: Parent): Callout;
  spring(x1: number, y1: number, x2: number, y2: number, opts?: { coils?: number; amplitude?: number; color?: string; width?: number }, parent?: Parent): { el: SVGPathElement; set(x1: number, y1: number, x2: number, y2: number): void };
  plot(opts: { x: number; y: number; w: number; h: number; xDomain: [number, number]; yDomain: [number, number]; xLabel?: string; yLabel?: string; ticks?: number }, parent?: Parent): Plot;
  flowchart(opts: { nodes: FlowNode[]; edges: FlowEdge[]; direction?: 'RIGHT' | 'DOWN'; x?: number; y?: number; w?: number; h?: number }, parent?: Parent): Promise<FlowHandle>;
  /**
   * A button the teacher (or a pupil at the board) clicks: "Roll 100 times", "Play again". Drawn in the scene at
   * (x, y) = its top-left corner. `onClick` runs on a click; keep what it changes in the scene's state and draw from
   * that state in update. Set `visible` / `enabled` from update (e.g. only in the steps that use it).
   */
  button(x: number, y: number, label: string, onClick: () => void, opts?: { w?: number; color?: string }, parent?: Parent): Button2D;
  /**
   * Make an element draggable with the mouse or a finger. The callbacks get the pointer in scene coordinates
   * (0..1600, 0..900). Keep what they change in the scene's state and draw from it in update.
   */
  drag(el: SVGElement, cb: { start?(x: number, y: number): void; move(x: number, y: number): void; end?(x: number, y: number): void }): void;
}

export interface Button2D {
  el: SVGGElement;
  label: string;
  visible: boolean;
  enabled: boolean;
}

let uid = 0;

export class Engine2D {
  svg: SVGSVGElement;
  root: SVGGElement;
  defs: SVGDefsElement;
  hud: Hud;
  ctx!: Ctx2D;
  state: unknown;
  private callouts: { c: Callout; steps?: number[] }[] = [];
  labelsOn = true;

  constructor(private container: HTMLElement, private def: SceneDef<Ctx2D>) {
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    this.svg.classList.add('cr-svg');
    this.defs = document.createElementNS(NS, 'defs');
    this.svg.appendChild(this.defs);
    this.root = document.createElementNS(NS, 'g');
    this.svg.appendChild(this.root);
    container.appendChild(this.svg);
    this.hud = createHud(container);
  }

  async init() {
    this.ctx = this.makeCtx();
    this.state = await this.def.setup(this.ctx);
  }

  render(f: Frame) {
    this.def.update(this.ctx, this.state, f);
    for (const { c, steps } of this.callouts) {
      const base = steps ? f.visible(steps) : 1;
      c.el.setAttribute('opacity', String((this.labelsOn ? 1 : 0) * base * c.opacity));
    }
  }

  setLabels(on: boolean) {
    this.labelsOn = on;
  }

  private makeCtx(): Ctx2D {
    const self = this;
    const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, parent: Parent = self.root) => {
      const e = document.createElementNS(NS, tag) as SVGElementTagNameMap[K];
      for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, String(v));
      parent.appendChild(e);
      return e;
    };
    const ensureMarker = (color: string) => {
      const id = 'arrow-' + color.replace(/[^a-z0-9]/gi, '');
      if (!self.defs.querySelector('#' + id)) {
        const m = el('marker', { id, viewBox: '0 0 10 10', refX: 8.5, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, self.defs);
        el('path', { d: 'M0,0 L10,5 L0,10 z', fill: color }, m);
      }
      return `url(#${id})`;
    };

    const ctx: Ctx2D = {
      W,
      H,
      svg: self.svg,
      root: self.root,
      theme,
      palette,
      hud: self.hud,
      el,
      g: (parent) => el('g', {}, parent),
      rect(x, y, w, h, style = {}, parent) {
        const { r, ...s } = style;
        const e = el('rect', { x, y, width: w, height: h, rx: r ?? 0 }, parent);
        applyStyle(e, { fill: 'none', ...s });
        return e;
      },
      circle(cx, cy, r, style = {}, parent) {
        const e = el('circle', { cx, cy, r }, parent);
        applyStyle(e, { fill: 'none', ...style });
        return e;
      },
      line(x1, y1, x2, y2, style = {}, parent) {
        const e = el('line', { x1, y1, x2, y2 }, parent);
        applyStyle(e, { stroke: theme.inkDim, width: 2, round: true, ...style });
        return e;
      },
      path(d, style = {}, parent) {
        const e = el('path', { d }, parent);
        applyStyle(e, { fill: 'none', ...style });
        return e;
      },
      poly(points, style = {}, parent) {
        const e = el('polygon', { points: points.map((p) => p.join(',')).join(' ') }, parent);
        applyStyle(e, { fill: 'none', ...style });
        return e;
      },
      text(x, y, str, style = {}, parent) {
        const { size, anchor, weight, mono, ...s } = style;
        const e = el('text', { x, y, 'font-size': size ?? 26, 'text-anchor': anchor ?? 'start', 'font-weight': weight ?? 500, 'font-family': mono ? theme.mono : theme.font, 'dominant-baseline': 'middle' }, parent);
        applyStyle(e, { fill: theme.ink, ...s });
        e.textContent = str;
        return e;
      },
      hatch(color = theme.section, bg = '#2a1d1a') {
        const id = `hatch-${uid++}`;
        const p = el('pattern', { id, patternUnits: 'userSpaceOnUse', width: 14, height: 14, patternTransform: 'rotate(45)' }, self.defs);
        el('rect', { width: 14, height: 14, fill: bg }, p);
        el('line', { x1: 0, y1: 0, x2: 0, y2: 14, stroke: color, 'stroke-width': 4 }, p);
        return `url(#${id})`;
      },
      metal(light = '#c9d0d8', dark = '#6d7680', vertical = true) {
        const id = `metal-${uid++}`;
        const gr = el('linearGradient', { id, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0 }, self.defs);
        el('stop', { offset: '0%', 'stop-color': light }, gr);
        el('stop', { offset: '45%', 'stop-color': dark }, gr);
        el('stop', { offset: '100%', 'stop-color': light }, gr);
        return `url(#${id})`;
      },
      arrow(x1, y1, x2, y2, style = {}, parent) {
        const color = style.color ?? theme.force;
        const g = el('g', {}, parent);
        const ln = el('line', { stroke: color, 'stroke-width': style.width ?? 5, 'stroke-linecap': 'round', 'marker-end': ensureMarker(color) }, g);
        const lbl = style.label ? ctx.text(0, 0, style.label, { fill: color, size: 24, weight: 600 }, g) : null;
        let op = 1;
        const a: Arrow2D = {
          el: g,
          set(ax, ay, bx, by) {
            ln.setAttribute('x1', String(ax));
            ln.setAttribute('y1', String(ay));
            ln.setAttribute('x2', String(bx));
            ln.setAttribute('y2', String(by));
            if (lbl) {
              const nx = -(by - ay);
              const ny = bx - ax;
              const L = Math.hypot(nx, ny) || 1;
              lbl.setAttribute('x', String((ax + bx) / 2 + (nx / L) * 22));
              lbl.setAttribute('y', String((ay + by) / 2 + (ny / L) * 22));
            }
            return a;
          },
          get opacity() {
            return op;
          },
          set opacity(v: number) {
            op = v;
            g.setAttribute('opacity', String(v));
          },
        };
        return a.set(x1, y1, x2, y2);
      },
      dots(p, style = {}, parent) {
        const pathEl = typeof p === 'string' ? ctx.path(p, { stroke: 'none' }, parent) : p;
        const g = el('g', {}, parent);
        const count = style.count ?? 24;
        const color = style.color ?? theme.flow;
        const circles = Array.from({ length: count }, () => el('circle', { r: style.r ?? 6, fill: color }, g));
        let total = 0;
        let lastD = '';
        return {
          el: g,
          update(time, speed = 0.2, opacity = 1) {
            g.setAttribute('opacity', String(opacity));
            if (opacity < 0.01) return;
            const d = pathEl.getAttribute('d') ?? '';
            if (d !== lastD) {
              lastD = d;
              total = pathEl.getTotalLength();
            }
            circles.forEach((c, i) => {
              let u = (i / count + time * speed) % 1;
              if (u < 0) u += 1;
              const pt = pathEl.getPointAtLength(u * total);
              c.setAttribute('cx', pt.x.toFixed(1));
              c.setAttribute('cy', pt.y.toFixed(1));
            });
          },
        };
      },
      callout(x, y, text, opts = {}, parent) {
        const g = el('g', { class: 'cr-callout' }, parent);
        const color = opts.color ?? theme.ink;
        const dx = opts.dx ?? 90;
        const dy = opts.dy ?? -60;
        const ln = el('line', { stroke: color, 'stroke-width': 1.6, opacity: 0.7 }, g);
        const dot = el('circle', { r: 5, fill: color }, g);
        const t = ctx.text(0, 0, text, { size: 24, weight: 600, fill: color, anchor: dx >= 0 ? 'start' : 'end' }, g);
        let op = 1;
        const c: Callout = {
          el: g,
          get text() {
            return t.textContent ?? '';
          },
          set text(v: string) {
            t.textContent = v;
          },
          get opacity() {
            return op;
          },
          set opacity(v: number) {
            op = v;
          },
          moveTo(ax, ay) {
            dot.setAttribute('cx', String(ax));
            dot.setAttribute('cy', String(ay));
            ln.setAttribute('x1', String(ax));
            ln.setAttribute('y1', String(ay));
            ln.setAttribute('x2', String(ax + dx));
            ln.setAttribute('y2', String(ay + dy));
            t.setAttribute('x', String(ax + dx + (dx >= 0 ? 8 : -8)));
            t.setAttribute('y', String(ay + dy));
          },
        };
        c.moveTo(x, y);
        self.callouts.push({ c, steps: opts.steps });
        return c;
      },
      button(x, y, label, onClick, opts = {}, parent) {
        const color = opts.color ?? theme.accent;
        const w = opts.w ?? Math.max(160, label.length * 14 + 48);
        const g = el('g', { transform: `translate(${x},${y})`, style: 'cursor:pointer' }, parent);
        const bg = el('rect', { width: w, height: 58, rx: 14, fill: color, 'fill-opacity': 0.16, stroke: color, 'stroke-width': 2.5 }, g);
        const t = ctx.text(w / 2, 30, label, { size: 24, weight: 700, fill: color, anchor: 'middle' }, g);
        t.style.pointerEvents = 'none';
        let enabled = true;
        let visible = true;
        g.addEventListener('pointerenter', () => enabled && bg.setAttribute('fill-opacity', '0.32'));
        g.addEventListener('pointerleave', () => bg.setAttribute('fill-opacity', '0.16'));
        g.addEventListener('pointerdown', (ev) => ev.stopPropagation());
        g.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (enabled && visible) onClick();
        });
        return {
          el: g,
          get label() {
            return t.textContent ?? '';
          },
          set label(v: string) {
            t.textContent = v;
          },
          get visible() {
            return visible;
          },
          set visible(v: boolean) {
            visible = v;
            g.style.display = v ? '' : 'none';
          },
          get enabled() {
            return enabled;
          },
          set enabled(v: boolean) {
            enabled = v;
            g.setAttribute('opacity', v ? '1' : '0.4');
            g.style.cursor = v ? 'pointer' : 'default';
          },
        };
      },
      drag(target, cb) {
        const toScene = (ev: PointerEvent) => {
          const m = self.svg.getScreenCTM();
          if (!m) return [0, 0] as const;
          const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
          return [p.x, p.y] as const;
        };
        let id = -1;
        target.style.cursor = 'grab';
        target.style.touchAction = 'none';
        target.addEventListener('pointerdown', (ev) => {
          if (ev.button !== 0) return;
          ev.stopPropagation();
          ev.preventDefault();
          id = ev.pointerId;
          target.setPointerCapture(id);
          target.style.cursor = 'grabbing';
          cb.start?.(...toScene(ev));
        });
        target.addEventListener('pointermove', (ev) => {
          if (ev.pointerId === id) cb.move(...toScene(ev));
        });
        const end = (ev: PointerEvent) => {
          if (ev.pointerId !== id) return;
          id = -1;
          target.style.cursor = 'grab';
          cb.end?.(...toScene(ev));
        };
        target.addEventListener('pointerup', end);
        target.addEventListener('pointercancel', end);
      },
      spring(x1, y1, x2, y2, opts = {}, parent) {
        const coils = opts.coils ?? 8;
        const amp = opts.amplitude ?? 18;
        const e = ctx.path('', { stroke: opts.color ?? '#aab4bf', width: opts.width ?? 4, round: true }, parent);
        const set = (ax: number, ay: number, bx: number, by: number) => {
          const L = Math.hypot(bx - ax, by - ay) || 1;
          const ux = (bx - ax) / L;
          const uy = (by - ay) / L;
          const nx = -uy;
          const ny = ux;
          const lead = Math.min(L * 0.08, 20);
          let d = `M${ax},${ay} L${ax + ux * lead},${ay + uy * lead}`;
          const n = coils * 2;
          for (let i = 1; i <= n; i++) {
            const s = lead + ((L - 2 * lead) * (i - 0.5)) / n;
            const side = i % 2 ? 1 : -1;
            d += ` L${ax + ux * s + nx * amp * side},${ay + uy * s + ny * amp * side}`;
          }
          d += ` L${bx - ux * lead},${by - uy * lead} L${bx},${by}`;
          e.setAttribute('d', d);
        };
        set(x1, y1, x2, y2);
        return { el: e, set };
      },
      plot(o, parent) {
        const g = el('g', {}, parent);
        const [x0, x1] = o.xDomain;
        const [y0, y1] = o.yDomain;
        const toX = (v: number) => o.x + ((v - x0) / (x1 - x0)) * o.w;
        const toY = (v: number) => o.y + o.h - ((v - y0) / (y1 - y0)) * o.h;
        const ticks = o.ticks ?? 5;
        for (let i = 0; i <= ticks; i++) {
          const gx = o.x + (o.w * i) / ticks;
          const gy = o.y + (o.h * i) / ticks;
          ctx.line(gx, o.y, gx, o.y + o.h, { stroke: theme.line, width: 1, opacity: 0.5 }, g);
          ctx.line(o.x, gy, o.x + o.w, gy, { stroke: theme.line, width: 1, opacity: 0.5 }, g);
          const xv = x0 + ((x1 - x0) * i) / ticks;
          const yv = y1 - ((y1 - y0) * i) / ticks;
          ctx.text(gx, o.y + o.h + 22, fmt(xv), { size: 18, anchor: 'middle', fill: theme.inkDim, mono: true }, g);
          ctx.text(o.x - 10, gy, fmt(yv), { size: 18, anchor: 'end', fill: theme.inkDim, mono: true }, g);
        }
        ctx.line(o.x, o.y + o.h, o.x + o.w, o.y + o.h, { stroke: theme.inkDim, width: 2 }, g);
        ctx.line(o.x, o.y, o.x, o.y + o.h, { stroke: theme.inkDim, width: 2 }, g);
        if (o.xLabel) ctx.text(o.x + o.w / 2, o.y + o.h + 54, o.xLabel, { size: 22, anchor: 'middle', fill: theme.inkDim }, g);
        if (o.yLabel) {
          const t = ctx.text(0, 0, o.yLabel, { size: 22, anchor: 'middle', fill: theme.inkDim }, g);
          t.setAttribute('transform', `translate(${o.x - 62},${o.y + o.h / 2}) rotate(-90)`);
        }
        const plotG = el('g', {}, g);
        return {
          el: g,
          toX,
          toY,
          series(color = theme.flow, width = 4) {
            const p = ctx.path('', { stroke: color, width, round: true }, plotG);
            const api: PlotSeries = {
              el: p,
              set(points) {
                p.setAttribute('d', points.map(([x, y], i) => `${i ? 'L' : 'M'}${toX(x).toFixed(1)},${toY(Math.min(Math.max(y, y0 - (y1 - y0)), y1 + (y1 - y0))).toFixed(1)}`).join(' '));
              },
              fn(f, samples = 120) {
                api.set(Array.from({ length: samples + 1 }, (_, i) => {
                  const x = x0 + ((x1 - x0) * i) / samples;
                  return [x, f(x)] as [number, number];
                }));
              },
            };
            return api;
          },
          marker(color = theme.accent) {
            const mg = el('g', {}, plotG);
            const guideX = ctx.line(0, 0, 0, 0, { stroke: color, width: 1.5, dash: '6 6', opacity: 0.6 }, mg);
            const guideY = ctx.line(0, 0, 0, 0, { stroke: color, width: 1.5, dash: '6 6', opacity: 0.6 }, mg);
            const c = ctx.circle(0, 0, 9, { fill: color, stroke: '#0b0e12', width: 3 }, mg);
            const t = ctx.text(0, 0, '', { size: 20, fill: color, weight: 600, mono: true }, mg);
            let op = 1;
            return {
              set(x, y, label) {
                const px = toX(x);
                const py = toY(y);
                c.setAttribute('cx', String(px));
                c.setAttribute('cy', String(py));
                guideX.setAttribute('x1', String(px));
                guideX.setAttribute('x2', String(px));
                guideX.setAttribute('y1', String(py));
                guideX.setAttribute('y2', String(o.y + o.h));
                guideY.setAttribute('x1', String(o.x));
                guideY.setAttribute('x2', String(px));
                guideY.setAttribute('y1', String(py));
                guideY.setAttribute('y2', String(py));
                t.setAttribute('x', String(px + 14));
                t.setAttribute('y', String(py - 18));
                t.textContent = label ?? '';
              },
              get opacity() {
                return op;
              },
              set opacity(v: number) {
                op = v;
                mg.setAttribute('opacity', String(v));
              },
            };
          },
        };
      },
      async flowchart(o, parent) {
        return buildFlowchart(ctx, o, parent ?? self.root);
      },
      ...createOrganic(self.svg, self.defs, self.root),
    };
    return ctx;
  }
}

function fmt(v: number) {
  if (Math.abs(v) >= 1000) return v.toFixed(0);
  if (Math.abs(v) >= 10) return v.toFixed(0);
  return Number(v.toFixed(2)).toString();
}

const elk = new ELK();

async function buildFlowchart(
  ctx: Ctx2D,
  o: { nodes: FlowNode[]; edges: FlowEdge[]; direction?: 'RIGHT' | 'DOWN'; x?: number; y?: number; w?: number; h?: number },
  parent: SVGElement,
): Promise<FlowHandle> {
  const nodeW = 250;
  const nodeH = (n: FlowNode) => (n.sub ? 96 : 70);
  const graph: ElkNode = await elk.layout({
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': o.direction ?? 'RIGHT',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.spacing.nodeNode': '50',
      'elk.layered.spacing.nodeNodeBetweenLayers': '90',
      'elk.layered.spacing.edgeNodeBetweenLayers': '30',
      'elk.edgeLabels.placement': 'CENTER',
    },
    children: o.nodes.map((n) => ({ id: n.id, width: nodeW, height: nodeH(n) })),
    edges: o.edges.map((e, i) => ({
      id: `e${i}`,
      sources: [e.from],
      targets: [e.to],
      labels: e.label ? [{ text: e.label, width: e.label.length * 10 + 16, height: 26 }] : [],
    })),
  });

  // fit the laid-out graph into the target box
  const bx = o.x ?? 80;
  const by = o.y ?? 120;
  const bw = o.w ?? W - 160;
  const bh = o.h ?? H - 220;
  const gw = graph.width ?? 1;
  const gh = graph.height ?? 1;
  const s = Math.min(bw / gw, bh / gh, 1.4);
  const ox = bx + (bw - gw * s) / 2;
  const oy = by + (bh - gh * s) / 2;

  const g = ctx.g(parent);
  g.setAttribute('transform', `translate(${ox},${oy}) scale(${s})`);
  const edgeLayer = ctx.g(g);
  const nodeLayer = ctx.g(g);

  const nodeEls = new Map<string, { box: SVGRectElement; group: SVGGElement; color: string; cx: number; cy: number; hh: number }>();
  for (const child of graph.children ?? []) {
    const n = o.nodes.find((x) => x.id === child.id)!;
    const color = n.color ?? ctx.theme.flow;
    const ng = ctx.g(nodeLayer);
    const x = child.x ?? 0;
    const y = child.y ?? 0;
    const box = ctx.rect(x, y, nodeW, child.height ?? 70, { r: 14, fill: '#161c23', stroke: color, width: 2.5 }, ng);
    ctx.text(x + nodeW / 2, y + (n.sub ? 34 : (child.height ?? 70) / 2), n.label, { size: 24, weight: 600, anchor: 'middle' }, ng);
    if (n.sub) ctx.text(x + nodeW / 2, y + 66, n.sub, { size: 18, anchor: 'middle', fill: ctx.theme.inkDim }, ng);
    nodeEls.set(n.id, { box, group: ng, color, cx: ox + (x + nodeW / 2) * s, cy: oy + (y + (child.height ?? 70) / 2) * s, hh: ((child.height ?? 70) / 2) * s });
  }

  const edgeEls: { path: SVGPathElement; dots: Dots2D; key: string; label?: SVGTextElement }[] = [];
  (graph.edges ?? []).forEach((e: any, i: number) => {
    const sec = e.sections?.[0];
    if (!sec) return;
    const pts = [sec.startPoint, ...(sec.bendPoints ?? []), sec.endPoint];
    const d = pts.map((p: any, j: number) => `${j ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
    const markerColor = '#5b6875';
    const id = 'arrow-flow';
    if (!ctx.svg.querySelector('#' + id)) {
      const defs = ctx.svg.querySelector('defs')!;
      const m = ctx.el('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
      ctx.el('path', { d: 'M0,0 L10,5 L0,10 z', fill: markerColor }, m);
    }
    const path = ctx.path(d, { stroke: markerColor, width: 3, 'marker-end': `url(#${id})` }, edgeLayer);
    let len = 0;
    for (let j = 1; j < pts.length; j++) len += Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
    const count = Math.min(Math.max(Math.round(len / 38), 2), 16);
    const dots = ctx.dots(path, { count, r: 6, color: o.nodes.find((n) => n.id === o.edges[i].from)?.color ?? ctx.theme.flow }, edgeLayer);
    let label: SVGTextElement | undefined;
    const lab = e.labels?.[0];
    if (o.edges[i].label && lab) {
      label = ctx.text(lab.x + lab.width / 2, lab.y + lab.height / 2, o.edges[i].label!, { size: 18, fill: ctx.theme.inkDim, anchor: 'middle' }, edgeLayer);
    }
    edgeEls.push({ path, dots, key: `${o.edges[i].from}>${o.edges[i].to}`, label });
  });

  const nodeActive = new Map<string, number>();
  const edgeActive = new Map<number, number>();

  return {
    el: g,
    node(id, a) {
      nodeActive.set(id, a);
    },
    edge(key, a) {
      const idx = typeof key === 'number' ? key : edgeEls.findIndex((e) => e.key === key);
      if (idx >= 0) edgeActive.set(idx, a);
    },
    center(id) {
      const n = nodeEls.get(id);
      return n ? [n.cx, n.cy] : [0, 0];
    },
    top(id) {
      const n = nodeEls.get(id);
      return n ? [n.cx, n.cy - n.hh] : [0, 0];
    },
    bottom(id) {
      const n = nodeEls.get(id);
      return n ? [n.cx, n.cy + n.hh] : [0, 0];
    },
    update(f) {
      const anyActive = [...nodeActive.values()].some((v) => v > 0.01);
      for (const [id, n] of nodeEls) {
        const a = nodeActive.get(id) ?? 0;
        const dim = anyActive ? 0.35 + 0.65 * a : 1;
        n.group.setAttribute('opacity', dim.toFixed(3));
        n.box.setAttribute('fill', a > 0.01 ? mixHex('#161c23', n.color, 0.22 * a) : '#161c23');
        n.box.setAttribute('stroke-width', String(2.5 + 2 * a));
        n.box.style.filter = a > 0.01 ? `drop-shadow(0 0 ${(14 * a).toFixed(1)}px ${n.color})` : '';
      }
      edgeEls.forEach((e, i) => {
        const a = edgeActive.get(i) ?? 0;
        e.path.setAttribute('opacity', (anyActive ? 0.35 + 0.65 * a : 1).toFixed(3));
        e.dots.update(f.time, 0.35, a);
      });
      nodeActive.clear();
      edgeActive.clear();
    },
  };
}

function mixHex(a: string, b: string, k: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (p: number, s: number) => (p >> s) & 255;
  const m = (s: number) => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * k);
  return `#${((m(16) << 16) | (m(8) << 8) | m(0)).toString(16).padStart(6, '0')}`;
}
