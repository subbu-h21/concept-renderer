import katex from 'katex';
import 'katex/dist/katex.min.css';

// Heads-up panel shared by 2D and 3D scenes: live formulas and readouts.
// Scenes call these from update(); the HUD only touches the DOM when a
// value actually changes, so calling every frame is cheap.

export interface Hud {
  /** A KaTeX formula row. Re-renders only when `tex` changes. */
  math(id: string, tex: string): void;
  /** A labelled numeric readout, e.g. value('rf', 'R_F', 5.21, 'kN'). Label may be TeX if wrapped in $…$. */
  value(id: string, label: string, value: number | string, unit?: string, digits?: number): void;
  /** Free text note. */
  note(id: string, text: string): void;
  remove(id: string): void;
  clear(): void;
}

export function createHud(parent: HTMLElement): Hud {
  const panel = document.createElement('div');
  panel.className = 'cr-hud';
  parent.appendChild(panel);
  const rows = new Map<string, { el: HTMLElement; key: string }>();

  function row(id: string, cls: string) {
    let r = rows.get(id);
    if (!r) {
      const el = document.createElement('div');
      el.className = `cr-hud-row ${cls}`;
      panel.appendChild(el);
      r = { el, key: '' };
      rows.set(id, r);
    }
    return r;
  }

  /** Plain text with optional inline TeX segments: 'Force on each side $F$'. */
  function renderLabel(el: HTMLElement, label: string) {
    el.textContent = '';
    label.split(/(\$[^$]+\$)/g).forEach((part) => {
      if (!part) return;
      const span = document.createElement('span');
      if (/^\$[^$]+\$$/.test(part)) katex.render(part.slice(1, -1), span, { throwOnError: false });
      else span.textContent = part;
      el.appendChild(span);
    });
  }

  const sync = () => panel.classList.toggle('empty', rows.size === 0);
  sync();

  return {
    math(id, tex) {
      const r = row(id, 'math');
      if (r.key === tex) return;
      r.key = tex;
      katex.render(tex, r.el, { throwOnError: false, displayMode: true });
      sync();
    },
    value(id, label, value, unit = '', digits = 2) {
      const r = row(id, 'value');
      const v = typeof value === 'number' ? value.toFixed(digits) : value;
      const key = `${label}|${v}|${unit}`;
      if (r.key === key) return;
      if (!r.el.firstChild) {
        r.el.innerHTML = '<span class="k"></span><span class="v"></span><span class="u"></span>';
      }
      const [k, vv, u] = Array.from(r.el.children) as HTMLElement[];
      if (!r.key.startsWith(label + '|')) renderLabel(k, label);
      vv.textContent = v;
      u.textContent = unit;
      r.key = key;
      sync();
    },
    note(id, text) {
      const r = row(id, 'note');
      if (r.key === text) return;
      r.key = text;
      r.el.textContent = text;
      sync();
    },
    remove(id) {
      rows.get(id)?.el.remove();
      rows.delete(id);
      sync();
    },
    clear() {
      rows.forEach((r) => r.el.remove());
      rows.clear();
      sync();
    },
  };
}
