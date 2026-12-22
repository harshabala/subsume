import { useCallback, useEffect, useRef } from 'preact/hooks';

/**
 * Holds the latest edit until it is worth saving: after `delay` ms of quiet, when `flush` is
 * called, or when the field goes away. Without a delay, only the last two.
 */
export function usePendingSave<T>(save: (value: T) => void, delay?: number) {
  const saveRef = useRef(save);
  saveRef.current = save;
  const pending = useRef<{ value: T } | null>(null);
  const timer = useRef<number>();

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const edit = pending.current;
    pending.current = null;
    if (edit) saveRef.current(edit.value);
  }, []);

  const schedule = useCallback(
    (value: T) => {
      window.clearTimeout(timer.current);
      pending.current = { value };
      if (delay !== undefined) timer.current = window.setTimeout(flush, delay);
    },
    [delay, flush],
  );

  useEffect(() => flush, [flush]);

  return { schedule, flush };
}
