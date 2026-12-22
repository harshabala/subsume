import { logger } from '@/shared/logger';
import { setupShadowStyles } from '@/shared/shadowTokens';
import { isTrustedGesture } from '@/content/closedShadow';
import DOCK_STYLES from './styles/dock.css?inline';

const DOCK_ATTR = 'data-subsume-dock';
export const PAGE_REFLECTIONS_STORAGE_KEY = 'subsume_page_reflections';

/** Expand enter duration (ms). Exit is slightly shorter. Cap ≤220ms. */
const DOCK_ENTER_MS = 220;
const DOCK_EXIT_MS = 220;

export interface PageReflection {
  notes: string;
  updatedAt: number;
}

export type PageReflectionStore = Record<string, PageReflection>;

export function pageReflectionKey(hostname = window.location.hostname, pathname = window.location.pathname): string {
  return `${hostname}${pathname}`;
}

export async function loadPageReflection(key: string): Promise<string> {
  const result = await chrome.storage.local.get(PAGE_REFLECTIONS_STORAGE_KEY);
  const store = (result[PAGE_REFLECTIONS_STORAGE_KEY] as PageReflectionStore | undefined) ?? {};
  return store[key]?.notes ?? '';
}

export async function savePageReflection(key: string, notes: string): Promise<void> {
  const result = await chrome.storage.local.get(PAGE_REFLECTIONS_STORAGE_KEY);
  const store = { ...((result[PAGE_REFLECTIONS_STORAGE_KEY] as PageReflectionStore | undefined) ?? {}) };
  const trimmed = notes.trim();
  if (trimmed) {
    store[key] = { notes: trimmed, updatedAt: Date.now() };
  } else {
    delete store[key];
  }
  await chrome.storage.local.set({ [PAGE_REFLECTIONS_STORAGE_KEY]: store });
}

export class AuteurScreenplayDock {
  private container: HTMLElement | null = null;
  private shadowRoot: ShadowRoot | null = null;
  private mountPoint: HTMLElement | null = null;
  private isExpandedState: boolean = false;
  private pageKey: string = pageReflectionKey();

  private boundOnToggle: ((e: MouseEvent) => void) | null;
  private boundOnSave: ((e: MouseEvent) => void) | null;

  /** Pending rAF for enter activation (double-rAF paint). */
  private enterRaf: number | null = null;
  /** Pending timeout for exit wait or enter-class cleanup. */
  private animTimeout: ReturnType<typeof setTimeout> | null = null;
  /** Generation counter so stale timeouts/rAFs no-op after a new toggle/destroy. */
  private animGen = 0;

  private boundOnKeyDown: ((e: KeyboardEvent) => void) | null = null;
  private lastFocusBeforeExpand: HTMLElement | null = null;

  constructor() {
    this.boundOnToggle = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Wave 4: require a trusted user gesture (blocks synthetic page clicks)
      if (!isTrustedGesture(e)) return;
      this.toggle();
    };
    this.boundOnSave = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isTrustedGesture(e)) return;
      this.saveNotes();
    };
    this.boundOnKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!this.isExpandedState) return;
      e.preventDefault();
      e.stopPropagation();
      this.toggle();
    };
  }

  private prefersReducedMotion(): boolean {
    try {
      return (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    } catch {
      return false;
    }
  }

  private clearAnimTimers(): void {
    this.animGen += 1;
    if (this.enterRaf != null) {
      cancelAnimationFrame(this.enterRaf);
      this.enterRaf = null;
    }
    if (this.animTimeout != null) {
      clearTimeout(this.animTimeout);
      this.animTimeout = null;
    }
  }

  /**
   * Enter: start at .dock-enter (opacity 0, translateY 8px), then rAF →
   * .dock-enter-active and drop .dock-enter (opacity 1, translateY 0, ~200ms).
   * Reduced motion: skip classes entirely.
   */
  private runEnterAnimation(el: HTMLElement): void {
    if (this.prefersReducedMotion()) return;

    const gen = this.animGen;
    el.classList.remove('dock-exit', 'dock-enter-active');
    el.classList.add('dock-enter');

    // Double rAF ensures the browser paints the enter state before transitioning.
    this.enterRaf = requestAnimationFrame(() => {
      this.enterRaf = requestAnimationFrame(() => {
        this.enterRaf = null;
        if (gen !== this.animGen || !el.isConnected) return;
        el.classList.add('dock-enter-active');
        el.classList.remove('dock-enter');
        this.animTimeout = setTimeout(() => {
          this.animTimeout = null;
          if (gen !== this.animGen || !el.isConnected) return;
          el.classList.remove('dock-enter-active');
        }, DOCK_ENTER_MS);
      });
    });
  }

  private buildCard(): HTMLElement {
    const card = document.createElement('div');
    card.className = 'dock-card';

    const header = document.createElement('div');
    header.className = 'dock-header';
    const title = document.createElement('span');
    title.className = 'dock-title';
    title.textContent = 'Reflection dock';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dock-collapse-btn';
    closeBtn.setAttribute('aria-label', 'Collapse reflection dock');
    closeBtn.textContent = '\u2715';
    closeBtn.addEventListener('click', this.boundOnToggle!);
    header.appendChild(title);
    header.appendChild(closeBtn);

    const subtitle = document.createElement('div');
    subtitle.className = 'dock-subtitle';
    subtitle.textContent = 'Notes for this page, saved to your archive';

    const textarea = document.createElement('textarea');
    textarea.className = 'dock-textarea';
    textarea.placeholder = 'What stayed with you after this page?';
    textarea.setAttribute('aria-label', 'Reflection notes for this page');
    textarea.setAttribute('name', 'subsume-page-reflection');
    void loadPageReflection(this.pageKey).then((notes) => {
      textarea.value = notes;
      // Focus after notes load so keyboard users land in the field
      requestAnimationFrame(() => {
        if (textarea.isConnected) textarea.focus();
      });
    }).catch((err) => {
      logger.warn('[Subsume] Failed to load page reflection notes:', err);
    });

    const footer = document.createElement('div');
    footer.className = 'dock-footer';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'dock-save-btn';
    saveBtn.textContent = 'Save reflection';
    saveBtn.addEventListener('click', this.boundOnSave!);
    footer.appendChild(saveBtn);

    card.appendChild(header);
    card.appendChild(subtitle);
    card.appendChild(textarea);
    card.appendChild(footer);
    return card;
  }

  private buildPill(): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-toggle-btn';
    btn.textContent = '✦ Reflection dock';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open reflection dock');
    btn.addEventListener('click', this.boundOnToggle!);
    return btn;
  }

  public get isExpanded(): boolean {
    return this.isExpandedState;
  }

  public get shadow(): ShadowRoot | null {
    return this.shadowRoot;
  }

  public get host(): HTMLElement | null {
    return this.container;
  }

  public mount(): void {
    if (this.container) return;

    this.pageKey = pageReflectionKey();

    this.container = document.createElement('div');
    this.container.setAttribute(DOCK_ATTR, 'true');
    this.container.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:2147483647;';
    document.body.appendChild(this.container);

    this.shadowRoot = this.container.attachShadow({ mode: 'open' });
    setupShadowStyles(this.shadowRoot, DOCK_STYLES);

    this.mountPoint = document.createElement('div');
    this.mountPoint.className = 'dock-container';
    this.shadowRoot.appendChild(this.mountPoint);

    // Esc collapses expanded dock (Wave 4 keyboard model)
    if (this.boundOnKeyDown) {
      document.addEventListener('keydown', this.boundOnKeyDown, true);
    }

    // Initial mount: show collapsed pill without enter animation.
    this.render({ animate: false });
    logger.log('[Subsume] Mounted Auteur Screenplay Dock.');
  }

  public destroy(): void {
    this.clearAnimTimers();
    if (this.boundOnKeyDown) {
      document.removeEventListener('keydown', this.boundOnKeyDown, true);
    }
    if (this.mountPoint) {
      this.mountPoint.innerHTML = '';
      this.mountPoint = null;
    }
    if (this.container) {
      this.container.remove();
      this.container = null;
    }
    this.shadowRoot = null;
    this.isExpandedState = false;
    this.boundOnToggle = null;
    this.boundOnSave = null;
    this.boundOnKeyDown = null;
    logger.log('[Subsume] Destroyed Auteur Screenplay Dock.');
  }

  public toggle(): void {
    if (!this.isExpandedState) {
      this.lastFocusBeforeExpand = document.activeElement as HTMLElement | null;
    }
    this.isExpandedState = !this.isExpandedState;
    this.render({ animate: true });
    if (!this.isExpandedState && this.lastFocusBeforeExpand?.isConnected) {
      try {
        this.lastFocusBeforeExpand.focus();
      } catch {
        /* ignore */
      }
    }
  }

  /**
   * @param animate When true (toggle), run enter/exit. When false (mount), instant.
   */
  private render(options: { animate: boolean } = { animate: false }): void {
    if (!this.mountPoint) return;

    const reduced = this.prefersReducedMotion();
    const shouldAnimate = options.animate && !reduced;

    if (this.isExpandedState) {
      // Expand: replace with card + enter animation (no exit on pill per spec).
      this.clearAnimTimers();
      this.mountPoint.innerHTML = '';
      const card = this.buildCard();
      this.mountPoint.appendChild(card);
      if (shouldAnimate) {
        this.runEnterAnimation(card);
      }
      return;
    }

    // Collapse
    const existing = this.mountPoint.firstElementChild as HTMLElement | null;
    const hasCard = existing?.classList.contains('dock-card') ?? false;

    if (shouldAnimate && hasCard && existing) {
      this.clearAnimTimers();
      const gen = this.animGen;
      existing.classList.remove('dock-enter', 'dock-enter-active');
      existing.classList.add('dock-exit');
      this.animTimeout = setTimeout(() => {
        this.animTimeout = null;
        if (gen !== this.animGen || !this.mountPoint) return;
        // Still collapsed after exit wait
        if (this.isExpandedState) return;
        this.mountPoint.innerHTML = '';
        const pill = this.buildPill();
        this.mountPoint.appendChild(pill);
        this.runEnterAnimation(pill);
      }, DOCK_EXIT_MS);
      return;
    }

    // Instant swap (initial mount, reduced motion, or no card to exit)
    this.clearAnimTimers();
    this.mountPoint.innerHTML = '';
    this.mountPoint.appendChild(this.buildPill());
  }

  private saveNotes(): void {
    if (!this.shadowRoot) return;
    const textarea = this.shadowRoot.querySelector('textarea');
    if (!textarea) return;

    const notes = textarea.value;

    savePageReflection(this.pageKey, notes)
      .then(() => {
        logger.log('[Subsume] Successfully saved auteur reflection notes.');
        // Only collapse if still expanded (user may have collapsed mid-save)
        if (this.isExpandedState) {
          this.toggle();
        }
      })
      .catch((err) => {
        logger.error('[Subsume] Error saving page reflection notes:', err);
      });
  }
}
