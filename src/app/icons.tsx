// Minimal stroke icons (24px grid).
const P = (d: string) => (props: { size?: number }) => (
  <svg width={props.size ?? 18} height={props.size ?? 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

export const Icon = {
  prev: P('M15 6l-6 6 6 6'),
  next: P('M9 6l6 6-6 6'),
  play: P('M7 5l12 7-12 7z'),
  pause: P('M8 5v14M16 5v14'),
  labels: P('M4 7h10l4 5-4 5H4z'),
  caption: P('M4 6h16v12H4zM7 11h4M7 14h7M14 11h3'),
  reset: P('M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4'),
  present: P('M3 5h18v12H3zM8 21h8M12 17v4'),
  pen: P('M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3'),
  close: P('M6 6l12 12M18 6L6 18'),
  plus: P('M12 5v14M5 12h14'),
  upload: P('M12 16V4M7 9l5-5 5 5M4 20h16'),
  spark: P('M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'),
  send: P('M4 12l16-8-6 16-2-7z'),
  back: P('M19 12H5M11 6l-6 6 6 6'),
  cube: P('M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5'),
  diagram: P('M4 5h7v6H4zM13 13h7v6h-7zM7.5 11v4h5.5'),
  flow: P('M3 7h5v4H3zM10 7h5v4h-5zM17 13h4v4h-4zM8 9h2M15 9h2v4'),
  sim: P('M4 18l5-7 4 4 7-9M4 4v16h16'),
  slide: P('M4 5h16v12H4zM9 20h6'),
  retry: P('M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4'),
  speed: P('M12 13l4-4M5 18a8 8 0 1 1 14 0'),
  voice: P('M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'),
  story: P('M5 5l7 7-7 7M12 5l7 7-7 7'),
};

export function FormatIcon({ format, size }: { format?: string; size?: number }) {
  const C = format === '3d' ? Icon.cube : format === 'flow' ? Icon.flow : format === 'sim' ? Icon.sim : format === 'slide' ? Icon.slide : Icon.diagram;
  return <C size={size} />;
}
