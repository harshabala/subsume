import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { Spring } from '../motion/spring';

interface TrayProps {
  open: boolean;
  label: string;
  /** The button it grows out of. */
  source: () => HTMLElement | null;
  onClose: () => void;
  /** After it has gone. */
  onGone: () => void;
  children: ComponentChildren;
  wide?: boolean;
  /** Opened from the keyboard: it is simply there. */
  atOnce?: boolean;
}

/**
 * A panel that grows out of the button that opened it and goes back into it. Its height follows
 * what is inside, so moving between steps stretches one tray instead of swapping two.
 */
export function Tray({ open, label, source, onClose, onGone, children, wide, atOnce }: TrayProps) {
  const tray = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => new Spring(0), []);
  const height = useMemo(() => new Spring(0, 0.2), []);
  const gone = useRef(onGone);
  gone.current = onGone;

  useLayoutEffect(() => {
    const element = tray.current!;
    const button = source()?.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    if (button) element.style.transformOrigin = `${button.left + button.width / 2 - box.left}px -12px`;
    const stops = [
      shown.watch((t) => {
        element.style.transform = `translateY(${(1 - t) * -10}px) scale(${0.86 + t * 0.14})`;
        element.style.opacity = String(Math.min(1, Math.max(0, t * 1.4)));
      }),
      height.watch((value) => {
        if (value > 0) element.style.height = `${value}px`;
      }),
    ];
    const observer = new ResizeObserver(() => {
      const wanted = content.current!.offsetHeight;
      if (height.value === 0) height.jump(wanted);
      else height.to(wanted, { response: 0.36 });
    });
    observer.observe(content.current!);
    return () => {
      observer.disconnect();
      stops.forEach((stop) => stop());
    };
  }, []);

  useEffect(() => {
    if (open) {
      if (atOnce) shown.jump(1);
      else shown.to(1, { response: 0.34, damping: 0.78 });
      const first = content.current?.querySelector<HTMLElement>('[autofocus], button, input');
      first?.focus({ preventScroll: true });
      return;
    }
    if (tray.current?.contains(document.activeElement)) source()?.focus({ preventScroll: true });
    shown.to(0, { response: 0.24 }, () => gone.current());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!tray.current?.contains(target) && !source()?.contains(target)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open, onClose]);

  return (
    <div ref={tray} className={wide ? 'tray tray--wide' : 'tray'} role="dialog" aria-label={label} inert={!open}>
      <div ref={content} className="tray-content">
        {children}
      </div>
    </div>
  );
}
