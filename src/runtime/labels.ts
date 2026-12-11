import { Object3D, Vector3, type Camera } from 'three/webgpu';
import type { Vec3 } from './types';

// HTML labels anchored to 3D points, drawn with a leader line. HTML text
// stays razor-sharp on a projector at any zoom, unlike text rendered in 3D.

export interface LabelOptions {
  /** Show only in these steps (fades automatically). Omit = always. */
  steps?: number[];
  /** Screen-space offset of the label box from its anchor, in CSS px. Omit = auto (pushed away from the model centre). */
  offset?: [number, number];
  color?: string;
  /** Local-space offset from the target object's origin. */
  at?: Vec3;
}

export interface Label {
  text: string;
  /** Multiplied with the automatic step visibility. Set from update() to fade manually. */
  opacity: number;
  options: LabelOptions;
  readonly el: HTMLElement;
}

interface LabelImpl extends Label {
  target: Object3D | Vector3;
  line: SVGLineElement;
  dot: SVGCircleElement;
  shown: string;
}

const _v = new Vector3();
const _c = new Vector3();

export class LabelLayer {
  private root: HTMLDivElement;
  private svg: SVGSVGElement;
  private labels: LabelImpl[] = [];
  enabled = true;
  center = new Vector3();

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'cr-labels';
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.classList.add('cr-leaders');
    this.root.appendChild(this.svg);
    parent.appendChild(this.root);
  }

  add(target: Object3D | Vec3, text: string, options: LabelOptions = {}): Label {
    const el = document.createElement('div');
    el.className = 'cr-label';
    if (options.color) el.style.setProperty('--c', options.color);
    this.root.appendChild(el);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '3.5');
    this.svg.append(line, dot);
    const tgt = Array.isArray(target) ? new Vector3(...target) : target;
    const l: LabelImpl = { text, opacity: 1, options, el, target: tgt, line, dot, shown: '' };
    this.labels.push(l);
    return l;
  }

  update(camera: Camera, width: number, height: number, stepVisibility: (steps: number[]) => number) {
    _c.copy(this.center).project(camera);
    const cx = (_c.x * 0.5 + 0.5) * width;
    const cy = (-_c.y * 0.5 + 0.5) * height;
    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    // pass 1: anchor + preferred box for every visible label
    const placed: { l: LabelImpl; a: number; ax: number; ay: number; bx: number; by: number; w: number; h: number; right: boolean }[] = [];
    for (const l of this.labels) {
      if (l.shown !== l.text) {
        l.el.textContent = l.text;
        l.shown = l.text;
      }
      let a = this.enabled ? l.opacity : 0;
      if (a > 0 && l.options.steps) a *= stepVisibility(l.options.steps);

      if (l.target instanceof Object3D) {
        _v.set(...(l.options.at ?? [0, 0, 0]));
        l.target.updateWorldMatrix(true, false); // where the part is this frame, not last frame
        l.target.localToWorld(_v);
        // hide labels of invisible objects
        let o: Object3D | null = l.target;
        while (o) {
          if (!o.visible) a = 0;
          o = o.parent;
        }
      } else _v.copy(l.target);

      _v.project(camera);
      if (_v.z > 1 || a < 0.01) {
        l.el.style.opacity = '0';
        l.line.style.opacity = '0';
        l.dot.style.opacity = '0';
        continue;
      }
      const ax = (_v.x * 0.5 + 0.5) * width;
      const ay = (-_v.y * 0.5 + 0.5) * height;
      let dx: number, dy: number;
      if (l.options.offset) [dx, dy] = l.options.offset;
      else {
        let ux = ax - cx;
        let uy = ay - cy;
        const len = Math.hypot(ux, uy) || 1;
        ux /= len;
        uy /= len;
        if (len < 4) [ux, uy] = [0.7, -0.7];
        dx = ux * 120;
        dy = uy * 80 - 20;
      }
      const w = l.el.offsetWidth;
      const h = l.el.offsetHeight;
      const right = dx >= 0;
      // box sits on the side the leader comes from
      placed.push({ l, a, ax, ay, bx: right ? ax + dx : ax + dx - w, by: ay + dy - h / 2, w, h, right });
    }

    // pass 2: keep boxes on screen, then push overlapping boxes apart vertically
    const M = 8;
    for (const p of placed) {
      p.bx = Math.min(Math.max(p.bx, M), Math.max(width - p.w - M, M));
      p.by = Math.min(Math.max(p.by, M), Math.max(height - p.h - M, M));
    }
    placed.sort((a, b) => a.by - b.by);
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const p = placed[i];
          const q = placed[j];
          const overlapX = p.bx < q.bx + q.w + 6 && q.bx < p.bx + p.w + 6;
          const overlapY = q.by < p.by + p.h + 6 && p.by < q.by + q.h + 6;
          if (overlapX && overlapY) {
            q.by = p.by + p.h + 6;
            moved = true;
          }
        }
      }
      if (!moved) break;
    }

    // pass 3: write to the DOM
    for (const { l, a, ax, ay, bx, by, w, h, right } of placed) {
      const lx = right ? bx : bx + w;
      const ly = by + h / 2;
      l.el.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
      l.el.style.opacity = a.toFixed(3);
      l.line.setAttribute('x1', ax.toFixed(1));
      l.line.setAttribute('y1', ay.toFixed(1));
      l.line.setAttribute('x2', lx.toFixed(1));
      l.line.setAttribute('y2', ly.toFixed(1));
      l.line.style.opacity = a.toFixed(3);
      l.dot.setAttribute('cx', ax.toFixed(1));
      l.dot.setAttribute('cy', ay.toFixed(1));
      l.dot.style.opacity = a.toFixed(3);
      if (l.options.color) {
        l.line.style.stroke = l.options.color;
        l.dot.style.fill = l.options.color;
      }
    }
  }
}
