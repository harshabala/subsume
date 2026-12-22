import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { Phosphor } from './phosphor';

interface IconProps {
  of: Phosphor;
  size?: number;
}

/** At this size and below the bold cut looks the same weight as regular does above it. */
const SMALL = 16;

/** A Phosphor icon. When it becomes another one, the old one shrinks away as the new one grows in. */
export function Icon({ of: icon, size = 20 }: IconProps): JSX.Element {
  const shown = useRef<{ now: Phosphor; last?: Phosphor }>({ now: icon });
  if (shown.current.now !== icon) shown.current = { now: icon, last: shown.current.now };
  const { last } = shown.current;
  const cut = size <= SMALL ? 'bold' : 'regular';

  return (
    <svg width={size} height={size} viewBox="0 0 256 256" className="icon" data-icon={icon.name} aria-hidden="true" focusable="false">
      {last && <path key={`out-${last.name}`} className="icon-out" d={last[cut]} />}
      <path key={icon.name} className={last && 'icon-in'} d={icon[cut]} />
    </svg>
  );
}
