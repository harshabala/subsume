import { createContext, type ComponentChildren } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from './icons';
import '../styles/notice.css';

export type NoticeTone = 'info' | 'success' | 'error';

interface NoticeContextValue {
  showNotice: (message: string, tone?: NoticeTone) => void;
}

const AUTO_DISMISS_MS = 7000;

const NoticeContext = createContext<NoticeContextValue>({ showNotice: () => {} });

/** One message at a time. The element stays in the page so that CSS can fade it both ways. */
export function NoticeProvider({ children }: { children: ComponentChildren }) {
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [open, setOpen] = useState(false);
  const timer = useRef<number>();

  const showNotice = useCallback((message: string, tone: NoticeTone = 'info') => {
    window.clearTimeout(timer.current);
    setNotice({ message, tone });
    setOpen(true);
    timer.current = window.setTimeout(() => setOpen(false), AUTO_DISMISS_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const value = useMemo(() => ({ showNotice }), [showNotice]);
  return (
    <NoticeContext.Provider value={value}>
      {children}
      <div
        className="notice"
        data-open={open}
        data-tone={notice?.tone}
        role={notice?.tone === 'error' ? 'alert' : 'status'}
      >
        <p>{notice?.message}</p>
        <button
          type="button"
          className="btn btn--icon"
          aria-label="Dismiss"
          onClick={() => setOpen(false)}
        >
          <Icon name="close" size={16} />
        </button>
      </div>
    </NoticeContext.Provider>
  );
}

export function useNotice(): NoticeContextValue {
  return useContext(NoticeContext);
}
