import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { prefersStillness } from './spring';

interface SwapProps {
  /** Changes when the content does. */
  on: string | number;
  children: ComponentChildren;
  /** Which way the new one comes in. */
  from?: 'below' | 'above';
  className?: string;
}

const TIMING = { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' };

/**
 * Content that changes in place. The old words leave the way the new ones are heading, and the
 * box glides to its new width, so a button that says something else is still the same button.
 */
export function Swap({ on, children, from = 'below', className }: SwapProps) {
  const box = useRef<HTMLSpanElement>(null);
  const shown = useRef<{ on: string | number; children: ComponentChildren; width: number }>();
  const [leaving, setLeaving] = useState<{ on: string | number; children: ComponentChildren } | null>(null);

  useLayoutEffect(() => {
    const element = box.current!;
    const current = element.lastElementChild as HTMLElement;
    const width = current.offsetWidth;
    const previous = shown.current;
    shown.current = { on, children, width };
    if (!previous || previous.on === on || prefersStillness()) return;

    const distance = from === 'below' ? 0.7 : -0.7;
    setLeaving(previous);
    element.animate?.([{ width: `${previous.width}px` }, { width: `${width}px` }], TIMING);
    current.animate?.(
      [{ opacity: 0, transform: `translateY(${distance}em)`, filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'none' }],
      TIMING,
    );
  });

  return (
    <span ref={box} className={className ? `swap ${className}` : 'swap'}>
      {leaving && leaving.on !== on && (
        <span
          key={`leaving-${leaving.on}`}
          className="swap-leaving"
          aria-hidden="true"
          ref={(element) => {
            if (!element || element.dataset.leaving) return;
            element.dataset.leaving = 'yes';
            const distance = from === 'below' ? -0.7 : 0.7;
            const animation = element.animate?.(
              [{ opacity: 1, transform: 'none', filter: 'none' }, { opacity: 0, transform: `translateY(${distance}em)`, filter: 'blur(3px)' }],
              { ...TIMING, duration: 200, fill: 'forwards' },
            );
            if (animation) animation.onfinish = () => setLeaving(null);
            else setLeaving(null);
          }}
        >
          {leaving.children}
        </span>
      )}
      <span className="swap-now">{children}</span>
    </span>
  );
}
