import { useCallback, useEffect, useRef } from 'preact/hooks';
import { HOUSE_NAV, MAIN_NAV, type NavItem } from '../nav';
import { prefetchProps, type Page } from '../hooks/usePrefetch';
import { useSpringDrawer } from '../hooks/useSpringDrawer';
import { Icon } from './icons';
import '../styles/app-nav.css';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface AppNavProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  /** The page behind an open drawer must leave the tab order. */
  onDrawerChange: (open: boolean) => void;
}

/** One row of places on a wide window; the same list in a drawer on a narrow one. */
export function AppNav({ currentPage, onNavigate, onDrawerChange }: AppNavProps) {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const prefersReducedMotion = useCallback(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );
  const drawer = useSpringDrawer({
    prefersReducedMotion,
    onSettledClosed: () => requestAnimationFrame(() => toggleRef.current?.focus()),
  });
  const { isOpen, isVisible, close, drawerRef } = drawer;

  useEffect(() => onDrawerChange(isOpen), [isOpen, onDrawerChange]);

  // While open: focus moves in, Tab stays in, Escape closes.
  useEffect(() => {
    if (!isOpen) return;
    const panel = drawerRef.current as HTMLElement | null;
    const focusable = () => Array.from(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    const focusTimer = window.setTimeout(() => (focusable()[0] ?? panel)?.focus(), 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, close, drawerRef]);

  const renderLinks = (items: readonly NavItem[], tabIndex?: number) =>
    items.map((item) => (
      <button
        key={item.key}
        type="button"
        className="nav-link"
        aria-current={currentPage === item.key ? 'page' : undefined}
        tabIndex={tabIndex}
        onClick={() => {
          onNavigate(item.key);
          close();
        }}
        {...prefetchProps(item.key)}
      >
        {item.label}
      </button>
    ));
  const drawerTabIndex = isOpen ? 0 : -1;

  return (
    <>
      <header className="app-nav-shell">
        <nav className="app-nav" aria-label="Primary">
          <span className="wordmark">Subsume</span>
          <div className="nav-row">{renderLinks(MAIN_NAV)}</div>
          <div className="nav-row nav-row--house">{renderLinks(HOUSE_NAV)}</div>
          <button
            type="button"
            ref={toggleRef}
            className="btn btn--icon nav-menu-toggle"
            aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isOpen}
            aria-controls="app-side-menu"
            onClick={drawer.toggle}
          >
            <Icon name="menu" size={22} />
          </button>
        </nav>
      </header>

      {isVisible && (
        <div
          ref={drawer.backdropRef}
          className="side-nav-backdrop"
          role="presentation"
          onClick={close}
        />
      )}
      <aside
        ref={drawerRef}
        id="app-side-menu"
        className={`side-menu-drawer${isOpen ? ' is-open' : ''}`}
        aria-label="Navigation menu"
        aria-hidden={!isOpen}
        tabIndex={isOpen ? -1 : undefined}
        onPointerDown={(e) => drawer.onDrawerPointerDown(e as unknown as PointerEvent)}
      >
        <button
          type="button"
          className="btn btn--icon side-menu-close"
          aria-label="Close navigation menu"
          tabIndex={drawerTabIndex}
          onClick={close}
        >
          <Icon name="close" size={20} />
        </button>
        <div className="side-menu-group">{renderLinks(MAIN_NAV, drawerTabIndex)}</div>
        <div className="side-menu-group">{renderLinks(HOUSE_NAV, drawerTabIndex)}</div>
      </aside>
    </>
  );
}
