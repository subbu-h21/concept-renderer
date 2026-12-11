import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

// Annotation layer over the stage: the teacher circles things while talking.

export interface PenHandle {
  clear(): void;
}

const COLORS = ['#ffb547', '#ff5d5d', '#4fc3ff', '#5ee39b', '#ffffff'];

export const Pen = forwardRef<PenHandle, { active: boolean }>(function Pen({ active }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState(COLORS[0]);
  const drawing = useRef<{ x: number; y: number } | null>(null);

  useImperativeHandle(ref, () => ({
    clear() {
      const c = canvas.current;
      c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    },
  }));

  useEffect(() => {
    const c = canvas.current!;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      // keep existing strokes when resizing
      const prev = document.createElement('canvas');
      prev.width = c.width;
      prev.height = c.height;
      prev.getContext('2d')?.drawImage(c, 0, 0);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      c.getContext('2d')?.drawImage(prev, 0, 0, c.width, c.height);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr };
  };

  return (
    <>
      <canvas
        ref={canvas}
        className={`pen ${active ? 'on' : ''}`}
        onPointerDown={(e) => {
          if (!active) return;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          drawing.current = pos(e);
        }}
        onPointerMove={(e) => {
          if (!active || !drawing.current) return;
          const ctx = canvas.current!.getContext('2d')!;
          const p = pos(e);
          ctx.strokeStyle = color;
          ctx.lineWidth = 5 * (window.devicePixelRatio || 1);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.shadowColor = color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.moveTo(drawing.current.x, drawing.current.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          drawing.current = p;
        }}
        onPointerUp={() => (drawing.current = null)}
      />
      {active && (
        <div className="pen-colors">
          {COLORS.map((c) => (
            <button key={c} className={c === color ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} />
          ))}
        </div>
      )}
    </>
  );
});
