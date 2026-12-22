import type { JSX } from 'preact';

/**
 * Two kinds of icon, one pen. The first kind is always three strokes, so any of them can turn
 * into any other: a plus into a tick, a cross into an arrow. The second kind is only itself.
 */
const DOT = 'M12 12L12 12';
const THREE_STROKES = {
  plus: `M12 5L12 19 M5 12L19 12 ${DOT}`,
  check: 'M5 12.5L9.5 17 M9.5 17L19 7 M9.5 17L9.5 17',
  close: `M6 6L18 18 M18 6L6 18 ${DOT}`,
  back: 'M5 12L19 12 M5 12L11 6 M5 12L11 18',
  next: 'M15 12L15 12 M9 6L15 12 M9 18L15 12',
  up: 'M12 5L12 19 M12 5L6 11 M12 5L18 11',
  wait: 'M6 12L6 12 M12 12L12 12 M18 12L18 12',
} as const;

const DRAWN = {
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4 4" />
    </>
  ),
  settings: (
    <>
      <path d="M3 8h10M19 8h2M3 16h2M11 16h10" />
      <circle cx="16" cy="8" r="3" />
      <circle cx="8" cy="16" r="3" />
    </>
  ),
  pen: <path d="M5 19l1-4L16.5 4.5a1.8 1.8 0 012.6 0l.4.4a1.8 1.8 0 010 2.6L9 18l-4 1zM14.5 6.5l3 3" />,
  turn: <path d="M4 12a8 8 0 0113.5-5.800L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 01-13.5 5.800L4 15.5M4 20v-4.5h4.5" />,
  external: <path d="M10 5H5v14h14v-5M14 5h5v5M19 5l-8 8" />,
};

export type IconName = keyof typeof THREE_STROKES | keyof typeof DRAWN;

interface IconProps {
  name: IconName;
  size?: number;
}

const morphs = (name: IconName): name is keyof typeof THREE_STROKES => name in THREE_STROKES;

export function Icon({ name, size = 20 }: IconProps): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="icon" aria-hidden="true" focusable="false">
      {morphs(name) ? (
        <path d={THREE_STROKES[name]} style={{ d: `path("${THREE_STROKES[name]}")` } as JSX.CSSProperties} />
      ) : (
        DRAWN[name]
      )}
    </svg>
  );
}
