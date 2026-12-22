import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useRef, useState } from 'preact/hooks';

export interface Notice {
  message: string;
  isError?: boolean;
  action?: { label: string; run: () => void };
}

const SHOWN_FOR = 6000;
const NoticeContext = createContext<(notice: Notice) => void>(() => {});

/** Says a thing at the bottom of the screen: tell(notice). */
export const useNotice = () => useContext(NoticeContext);

/** One message at a time. The element stays in the page so that CSS can move it both ways. */
export function NoticeProvider({ children }: { children: ComponentChildren }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [open, setOpen] = useState(false);
  const timer = useRef<number>();

  const hideLater = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), SHOWN_FOR);
  };
  const tell = useCallback((next: Notice) => {
    setNotice(next);
    setOpen(true);
    hideLater();
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <NoticeContext.Provider value={tell}>
      {children}
      <div
        className="notice"
        data-open={open}
        role={notice?.isError ? 'alert' : 'status'}
        inert={!open}
        onPointerEnter={() => window.clearTimeout(timer.current)}
        onPointerLeave={hideLater}
      >
        <p>{notice?.message}</p>
        {notice?.action && (
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => {
              notice.action!.run();
              setOpen(false);
            }}
          >
            {notice.action.label}
          </button>
        )}
      </div>
    </NoticeContext.Provider>
  );
}
