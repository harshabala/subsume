import { useEffect, useRef } from 'preact/hooks';
import { clamp, mix, type Spring } from '../motion/spring';

interface RulerProps {
  /** How many ticks, evenly spaced. */
  ticks: number;
  /** Where it is, in ticks. The ruler follows it frame by frame. */
  at: Spring;
  /** The value as the owner counts it, for the keyboard and for screen readers. */
  value: number | null;
  min: number;
  max: number;
  step: number;
  label: string;
  valueText?: string;
  /** Called with a position in ticks while dragging, and once more when let go. */
  onScrub: (tick: number, phase: 'move' | 'end' | 'press') => void;
  onStep: (value: number) => void;
  /** Which ticks stand taller. */
  isMajor?: (tick: number) => boolean;
  /** Words in place of ticks, one each. */
  names?: string[];
  className?: string;
}

const REACH = 2.8;
/** Names are wider apart than ticks, so fewer rise at once. */
const NAMES_REACH = 1.7;
/** Further than this and a press was a drag. */
const STILL = 4;

/**
 * A row of ticks that rise towards wherever you are. It scrubs through the shelf and it takes
 * your score, so learning one is learning both.
 */
export function Ruler(props: RulerProps) {
  const { ticks, at, value, min, max, step, label, valueText, onScrub, onStep, isMajor, names, className } = props;
  const box = useRef<HTMLDivElement>(null);
  const pressed = useRef<number | null>(null);

  useEffect(() => {
    const drawn: number[] = [];
    return at.watch((position) => {
      const rows = box.current?.children;
      if (!rows) return;
      for (let i = 0; i < rows.length; i++) {
        const near = Math.max(0, 1 - Math.abs(i - position) / (names ? NAMES_REACH : REACH));
        const swell = near * near * (3 - 2 * near);
        if (swell === 0 && drawn[i] === 0) continue;
        drawn[i] = swell;
        const tick = rows[i] as HTMLElement;
        tick.style.transform = names ? `translateY(${-6 * swell}px) scale(${mix(1, 1.4, swell)})` : `scaleY(${mix(isMajor?.(i) ? 0.44 : 0.22, 1, swell)})`;
        tick.style.setProperty('--near', swell.toFixed(3));
      }
    });
  }, [at, ticks, isMajor, Boolean(names)]);

  const tickUnder = (event: PointerEvent) => {
    const { left, width } = box.current!.getBoundingClientRect();
    const gap = width / ticks;
    return clamp((event.clientX - left) / gap - 0.5, 0, ticks - 1);
  };

  return (
    <div
      ref={box}
      className={['ruler', names && 'ruler--names', className].filter(Boolean).join(' ')}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value ?? undefined}
      aria-valuetext={valueText}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        pressed.current = event.clientX;
        onScrub(tickUnder(event), 'move');
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) onScrub(tickUnder(event), 'move');
      }}
      onPointerUp={(event) => {
        const isStill = pressed.current !== null && Math.abs(event.clientX - pressed.current) < STILL;
        pressed.current = null;
        onScrub(tickUnder(event), isStill ? 'press' : 'end');
      }}
      onKeyDown={(event) => {
        const current = value ?? (min + max) / 2;
        const next = {
          ArrowRight: current + step,
          ArrowUp: current + step,
          ArrowLeft: current - step,
          ArrowDown: current - step,
          Home: min,
          End: max,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        onStep(clamp(next, min, max));
      }}
    >
      {Array.from({ length: ticks }, (_, i) => (
        <i key={i}>{names?.[i]}</i>
      ))}
    </div>
  );
}
