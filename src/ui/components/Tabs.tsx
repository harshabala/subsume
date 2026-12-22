import type { RefObject } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { Spring } from '../motion/spring';
import { Swap } from '../motion/Swap';
import { Icon } from './icons';
import type { Phosphor } from './phosphor';

interface TabsProps<T extends string> {
  label: string;
  tabs: { id: T; label: string; count?: number; icon?: Phosphor }[];
  current: T;
  onPick: (id: T) => void;
  /** So that a poster can be thrown at a tab. */
  elements?: RefObject<Map<T, HTMLElement>>;
  small?: boolean;
}

/** One choice of a few. The marker slides to the new one and stretches to fit it. */
export function Tabs<T extends string>({ label, tabs, current, onPick, elements, small }: TabsProps<T>) {
  const box = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const left = useMemo(() => new Spring(0, 0.1), []);
  const right = useMemo(() => new Spring(0, 0.1), []);

  useLayoutEffect(() => {
    const paint = () => {
      const width = box.current!.offsetWidth;
      marker.current!.style.clipPath = `inset(0 ${width - right.value}px 0 ${left.value}px round 999px)`;
    };
    const stops = [left.watch(paint), right.watch(paint)];
    return () => stops.forEach((stop) => stop());
  }, []);

  const place = (isFirst: boolean) => {
    const tab = box.current!.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!tab) return;
    const [from, to] = [tab.offsetLeft, tab.offsetLeft + tab.offsetWidth];
    if (isFirst) {
      left.jump(from);
      right.jump(to);
      return;
    }
    // The leading edge goes first, so the marker reaches before it lets go.
    const isForward = from > left.target;
    left.to(from, { response: isForward ? 0.42 : 0.28, damping: 0.82 });
    right.to(to, { response: isForward ? 0.28 : 0.42, damping: 0.82 });
  };
  const first = useRef(true);
  useLayoutEffect(() => {
    place(first.current);
    first.current = false;
  }, [current, tabs.map(({ label: name, count }) => `${name}${count}`).join()]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => place(false));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={box} className={small ? 'tabs tabs--small' : 'tabs'} role="group" aria-label={label}>
      <span ref={marker} className="tabs-marker" aria-hidden="true" />
      {tabs.map(({ id, label: name, count, icon }) => (
        <button
          key={id}
          type="button"
          className="tab"
          aria-pressed={id === current}
          ref={(element) => {
            if (element) elements?.current?.set(id, element);
          }}
          onClick={() => onPick(id)}
        >
          {icon && <Icon of={icon} size={18} />}
          <span className="tab-name">
            <Swap on={name}>{name}</Swap>
          </span>
          {count !== undefined && (
            <span className="tab-count">
              <Swap on={count}>{count}</Swap>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
