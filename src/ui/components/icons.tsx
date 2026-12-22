import { type JSX } from 'preact';

/** The only icons in Subsume: one line weight, 24 grid, currentColor. */

export type IconName =
  | 'close'
  | 'menu'
  | 'settings'
  | 'search'
  | 'star'
  | 'external'
  | 'capture'
  | 'plus'
  | 'check'
  | 'trash'
  | 'book'
  | 'screen'
  | 'alert'
  | 'stats'
  | 'back';

interface IconProps extends JSX.SVGAttributes<SVGSVGElement> {
  name: IconName;
  size?: number;
  /** Decorative by default; set label for standalone controls */
  label?: string;
}

/** One pen for every icon. */
const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const PATHS: Record<IconName, JSX.Element> = {
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  settings: (
    <>
      <path d="M3 8h10M19 8h2M3 16h2M11 16h10" />
      <circle cx="16" cy="8" r="3" />
      <circle cx="8" cy="16" r="3" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4 4" />
    </>
  ),
  star: <path d="M12 3.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.8l5-.7L12 3.5z" />,
  external: <path d="M10 5H5v14h14v-5M14 5h5v5M19 5l-8 8" />,
  capture: (
    <>
      <rect x="4" y="7" width="16" height="11" rx="1.5" />
      <circle cx="12" cy="12.5" r="2.5" />
      <path d="M9 7l1-2h4l1 2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  trash: <path d="M5 7h14M9 7V5h6v2M8 7l1 12h6l1-12" />,
  book: <path d="M5 5.5c0-.8.7-1.5 1.5-1.5H12v16H6.5A1.5 1.5 0 015 18.5v-13zM19 5.5c0-.8-.7-1.5-1.5-1.5H12v16h5.5a1.5 1.5 0 001.5-1.5v-13z" />,
  screen: (
    <>
      <rect x="3" y="5" width="18" height="12" rx="1.5" />
      <path d="M8 20h8M12 17v3" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4l9 16H3L12 4z" />
      <path d="M12 10v4M12 16.5h.01" />
    </>
  ),
  stats: <path d="M5 19V10M12 19V5M19 19v-7" />,
};

export function Icon({ name, size = 20, label, className, ...rest }: IconProps) {
  const decorative = !label;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      {...STROKE}
      className={className ? `house-icon ${className}` : 'house-icon'}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={label}
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}

/** Inline star for ratings (content hover cards, etc.) */
export function RatingStar({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="12"
      height="12"
      viewBox="0 0 24 24"
      {...STROKE}
      aria-hidden="true"
      focusable="false"
    >
      {PATHS.star}
    </svg>
  );
}
