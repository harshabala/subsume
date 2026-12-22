import { render } from 'preact';
import { sendMessage } from '@/shared/messages';
import {
  MessageType,
  MediaItem,
  MediaType,
  LibraryItem,
  CheckLibraryStatusResponse,
} from '@/shared/types';
import { formatPlatformName } from '@/shared/platforms';
import { setupShadowStyles } from '@/shared/shadowTokens';
import { legacyStatusLabel } from '@/shared/statusLabels';
import {
  mediumLabel,
  ADD_TO_ARCHIVE_LABEL,
  REMOVE_FROM_ARCHIVE_LABEL,
  ARCHIVE_UPDATE_ERROR,
} from '@/shared/productCopy';
import { attachClosedShadow, isTrustedGesture } from '@/content/closedShadow';
import HOVER_CARD_STYLES from './styles/hover-card.css?inline';

// ─── Positioning ─────────────────────────────────────────────────────

interface CardPosition {
  top: number;
  left: number;
}

function computePosition(target: HTMLElement): CardPosition {
  const rect = target.getBoundingClientRect();
  const cardW = 340;
  const cardH = 380;
  const gap = 12;

  let top = rect.bottom + gap + window.scrollY;
  let left = rect.left + window.scrollX;

  // Keep within viewport
  if (left + cardW > window.innerWidth) {
    left = window.innerWidth - cardW - 16;
  }
  if (left < 8) left = 8;

  // If card would go below viewport, show above
  if (rect.bottom + gap + cardH > window.innerHeight) {
    top = rect.top - cardH - gap + window.scrollY;
  }

  return { top, left };
}

// ─── Hover Card Component ────────────────────────────────────────────

interface HoverCardProps {
  mediaItem: MediaItem | null;
  loading: boolean;
  position: CardPosition;
  visible: boolean;
  exiting?: boolean;
  inLibrary: boolean;
  libraryItem: LibraryItem | null;
  onAdd: (type: MediaType) => void;
  onRemove: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

function HoverCard({
  mediaItem,
  loading,
  position,
  visible,
  exiting = false,
  inLibrary,
  libraryItem,
  onAdd,
  onRemove,
  onMouseEnter,
  onMouseLeave,
}: HoverCardProps) {
  if (!visible && !exiting) return null;

  const imdbRating = mediaItem?.ratings.find((r) => r.provider === 'imdb');
  const rtRating = mediaItem?.ratings.find((r) => r.provider === 'rt');

  return (
    <div
      className={`subsume-hover-card ${visible && !exiting ? 'subsume-visible' : ''} ${exiting ? 'subsume-exiting' : ''}`}
      style={{ top: `${position.top}px`, left: `${position.left}px` }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {loading ? (
        <div className="subsume-skeleton">
          <div className="subsume-skeleton-header">
            <div className="subsume-skeleton-poster" />
            <div className="subsume-skeleton-info">
              <div className="subsume-skeleton-line subsume-skeleton-title" />
              <div className="subsume-skeleton-line subsume-skeleton-meta" />
            </div>
          </div>
          <div className="subsume-skeleton-line subsume-skeleton-ratings" />
          <div className="subsume-skeleton-line subsume-skeleton-overview" />
          <div className="subsume-skeleton-line subsume-skeleton-overview short" />
        </div>
      ) : mediaItem ? (
        <>
          {/* Header */}
          <div className="subsume-card-header">
            <div className="subsume-poster">
              {mediaItem.posterUrl ? (
                <img src={mediaItem.posterUrl} alt={mediaItem.canonicalTitle} />
              ) : (
                <div className="subsume-poster-placeholder">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <rect x="2" y="3" width="20" height="18" rx="2" />
                    <path d="M7 3v18M17 3v18M2 9h5M17 9h5M2 15h5M17 15h5" />
                  </svg>
                </div>
              )}
            </div>
            <div className="subsume-card-info">
              <h3 className="subsume-title">{mediaItem.canonicalTitle}</h3>
              <div className="subsume-meta">
                <span className="subsume-year">{mediaItem.year}</span>
                {mediaItem.runtimeMinutes && (
                  <span className="subsume-runtime">{mediaItem.runtimeMinutes} min</span>
                )}
                <span className="subsume-type-badge">
                  {mediumLabel(mediaItem.type)}
                </span>
              </div>
            </div>
          </div>

          {/* Ratings — monoline star (no emoji; Wave 3 optical system) */}
          <div className="subsume-ratings">
            {imdbRating && (
              <div className="subsume-rating-chip subsume-imdb">
                <span className="subsume-rating-icon" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 24 24" focusable="false">
                    <path
                      d="M12 3.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.8l5-.7L12 3.5z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="subsume-rating-label">IMDb</span>
                <span className="subsume-rating-value">{imdbRating.score}/10</span>
              </div>
            )}
            {rtRating && (
              <div className="subsume-rating-chip subsume-rt">
                <span className="subsume-rating-icon" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 24 24" focusable="false">
                    <path
                      d="M12 3.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.8l5-.7L12 3.5z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="subsume-rating-label">RT</span>
                <span className="subsume-rating-value">{rtRating.score}%</span>
              </div>
            )}
          </div>

          {/* Streaming availability */}
          {mediaItem.streamingAvailability && mediaItem.streamingAvailability.length > 0 && (
            <div className="subsume-platforms">
              {mediaItem.streamingAvailability.slice(0, 3).map((info, index) => (
                <span key={`${info.platform}-${index}`} className="subsume-platform-tag">
                  {formatPlatformName(info.platform)}
                </span>
              ))}
            </div>
          )}

          {/* Genres */}
          <div className="subsume-genres">
            {mediaItem.genres.map((genre) => (
              <span key={genre} className="subsume-genre-tag">
                {genre}
              </span>
            ))}
          </div>

          {/* Overview */}
          {mediaItem.overview && (
            <p className="subsume-overview">{mediaItem.overview}</p>
          )}

          {/* Library Status Bar (Statistical Overlay) */}
          {inLibrary && libraryItem && (
            <div className="subsume-library-status-bar">
              <div className="subsume-library-status-left">
                <span className="subsume-library-label">Status</span>
                <span className={`subsume-status-badge status-${libraryItem.status}`}>
                  {legacyStatusLabel(libraryItem.status, mediaItem.type)}
                </span>
              </div>
              {libraryItem.userRating !== undefined && (
                <div className="subsume-library-status-right">
                  <span className="subsume-library-label">My Rating</span>
                  <span className="subsume-user-rating-badge">
                    <span className="subsume-star">★</span> {libraryItem.userRating}/10
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Actions — only real user gestures (ignore synthetic page clicks) */}
          <div className="subsume-actions">
            {inLibrary ? (
              <button
                type="button"
                className="subsume-btn subsume-btn-danger"
                onClick={(e) => {
                  if (!isTrustedGesture(e)) return;
                  onRemove();
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
                {REMOVE_FROM_ARCHIVE_LABEL}
              </button>
            ) : (
              <button
                type="button"
                className="subsume-btn subsume-btn-primary"
                onClick={(e) => {
                  if (!isTrustedGesture(e)) return;
                  onAdd(mediaItem.type);
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                {ADD_TO_ARCHIVE_LABEL}
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="subsume-error">Could not load details</div>
      )}
    </div>
  );
}

// ─── Hover Card Manager ──────────────────────────────────────────────

type PrefetchEntry = {
  promise: Promise<{ success: boolean; data?: MediaItem }>;
};

export class HoverCardManager {
  private container: HTMLDivElement;
  private shadowRoot: ShadowRoot;
  private currentTarget: HTMLElement | null = null;
  private showTimeout: ReturnType<typeof setTimeout> | null = null;
  private hideTimeout: ReturnType<typeof setTimeout> | null = null;
  private prefetchDebounce: ReturnType<typeof setTimeout> | null = null;
  private isCardHovered = false;
  private isExiting = false;
  private libraryItems: Map<string, LibraryItem> = new Map();
  private prefetchCache = new Map<string, PrefetchEntry>();
  private abortController = new AbortController();
  private static readonly SHOW_DELAY_MS = 150;
  private static readonly PREFETCH_DEBOUNCE_MS = 50;
  private syncListener: ((message: unknown, sender: chrome.runtime.MessageSender) => void) | null = null;

  constructor() {
    // Create closed shadow DOM container (page cannot reach privileged buttons)
    this.container = document.createElement('div');
    this.container.id = 'subsume-hover-root';
    this.shadowRoot = attachClosedShadow(this.container);

    setupShadowStyles(this.shadowRoot, HOVER_CARD_STYLES);

    // Render mount point
    const mount = document.createElement('div');
    mount.id = 'subsume-mount';
    this.shadowRoot.appendChild(mount);

    document.body.appendChild(this.container);
    this.setupSyncListener();
  }

  private setupSyncListener() {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;

    this.syncListener = (message: unknown, sender) => {
      // Only accept messages originating from our own extension service worker.
      // This prevents a compromised page from spoofing LIBRARY_UPDATED events.
      if (sender.id !== chrome.runtime.id) return;

      if (!message || typeof message !== 'object') return;
      const msg = message as {
        type?: string;
        libraryItem?: LibraryItem;
        mediaId?: string;
        action?: string;
      };

      if (msg.type === 'LIBRARY_UPDATED') {
        const libItem = msg.libraryItem;
        const mediaId = msg.mediaId || libItem?.mediaId;
        if (!mediaId) return;

        if (msg.action === 'add' && libItem) {
          this.libraryItems.set(mediaId, libItem);
        } else if (msg.action === 'update' && libItem) {
          this.libraryItems.set(mediaId, libItem);
        } else if (msg.action === 'remove') {
          this.libraryItems.delete(mediaId);
        }
      }
    };
    chrome.runtime.onMessage.addListener(this.syncListener);
  }

  private async fetchLibraryStatus(mediaId: string): Promise<LibraryItem | null> {
    const cached = this.libraryItems.get(mediaId);
    if (cached) return cached;

    try {
      const response = await sendMessage<{ mediaId: string }, CheckLibraryStatusResponse>(
        MessageType.CHECK_LIBRARY_STATUS,
        { mediaId }
      );
      if (!response.success || !response.data?.inLibrary) {
        return null;
      }

      const libraryItem: LibraryItem = {
        mediaId,
        status: response.data.status ?? 'to-watch',
        addedAt: Date.now(),
        updatedAt: Date.now(),
        userRating: response.data.userRating,
      };
      this.libraryItems.set(mediaId, libraryItem);
      return libraryItem;
    } catch (err) {
      console.error('[Subsume] Failed to check library status:', err);
      return null;
    }
  }

  public destroy(): void {
    if (this.syncListener && typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
      chrome.runtime.onMessage.removeListener(this.syncListener);
      this.syncListener = null;
    }

    this.cancelShow();
    this.cancelHide();
    this.currentTarget = null;
    this.isCardHovered = false;
    this.libraryItems.clear();

    const mount = this.shadowRoot.getElementById('subsume-mount');
    if (mount) {
      render(null, mount);
    }

    this.abortController.abort();
    this.container.remove();
  }

  attachToElement(element: HTMLElement, title: string, yearGuess?: number): void {
    element.addEventListener(
      'mouseenter',
      () => {
        this.schedulePrefetch(title, yearGuess);
        this.scheduleShow(element, title, yearGuess);
      },
      { signal: this.abortController.signal }
    );
    element.addEventListener(
      'mouseleave',
      () => {
        this.scheduleHide();
      },
      { signal: this.abortController.signal }
    );
  }

  private prefetchKey(title: string, yearGuess?: number): string {
    return `${title}:${yearGuess ?? ''}`;
  }

  private schedulePrefetch(title: string, yearGuess?: number): void {
    if (this.prefetchDebounce) {
      clearTimeout(this.prefetchDebounce);
    }
    this.prefetchDebounce = setTimeout(() => {
      this.prefetchDebounce = null;
      this.startPrefetch(title, yearGuess);
    }, HoverCardManager.PREFETCH_DEBOUNCE_MS);
  }

  private startPrefetch(title: string, yearGuess?: number): PrefetchEntry {
    const key = this.prefetchKey(title, yearGuess);
    const existing = this.prefetchCache.get(key);
    if (existing) return existing;

    const promise = sendMessage<
      { title: string; yearGuess?: number },
      MediaItem
    >(MessageType.GET_TITLE_DETAILS, { title, yearGuess }).then((response) => ({
      success: response.success,
      data: response.data,
    }));

    const entry = { promise };
    this.prefetchCache.set(key, entry);
    return entry;
  }

  private scheduleShow(target: HTMLElement, title: string, yearGuess?: number): void {
    this.cancelHide();
    this.cancelShow();
    this.showTimeout = setTimeout(() => {
      this.currentTarget = target;
      this.isExiting = false;
      this.showCard(target, title, yearGuess);
    }, HoverCardManager.SHOW_DELAY_MS);
  }

  private scheduleHide(): void {
    this.cancelShow();
    this.hideTimeout = setTimeout(() => {
      if (!this.isCardHovered) {
        this.hideCard();
      }
    }, 200);
  }

  private cancelShow(): void {
    if (this.showTimeout) {
      clearTimeout(this.showTimeout);
      this.showTimeout = null;
    }
  }

  private cancelHide(): void {
    if (this.hideTimeout) {
      clearTimeout(this.hideTimeout);
      this.hideTimeout = null;
    }
  }

  private async showCard(target: HTMLElement, title: string, yearGuess?: number): Promise<void> {
    const mount = this.shadowRoot.getElementById('subsume-mount');
    if (!mount) return;

    const position = computePosition(target);

    // Immediately show loading state
    render(
      <HoverCard
        mediaItem={null}
        loading={true}
        position={position}
        visible={true}
        inLibrary={false}
        libraryItem={null}
        onAdd={() => {}}
        onRemove={() => {}}
        onMouseEnter={() => {
          this.isCardHovered = true;
          this.cancelHide();
        }}
        onMouseLeave={() => {
          this.isCardHovered = false;
          this.scheduleHide();
        }}
      />,
      mount
    );

    // Fetch metadata (use prefetched result when available)
    try {
      const prefetch = this.startPrefetch(title, yearGuess);
      const response = await prefetch.promise;

      if (this.currentTarget !== target) return; // User moved on

      const mediaItem = response.success ? response.data ?? null : null;

      const libraryItem = mediaItem ? await this.fetchLibraryStatus(mediaItem.id) : null;
      if (this.currentTarget !== target) return;

      const inLibrary = libraryItem !== null;

      render(
        <HoverCard
          mediaItem={mediaItem}
          loading={false}
          position={position}
          visible={true}
          inLibrary={inLibrary}
          libraryItem={libraryItem}
          onAdd={(type) => this.handleAdd(mediaItem!, type)}
          onRemove={() => this.handleRemove(mediaItem!)}
          onMouseEnter={() => {
            this.isCardHovered = true;
            this.cancelHide();
          }}
          onMouseLeave={() => {
            this.isCardHovered = false;
            this.scheduleHide();
          }}
        />,
        mount
      );
    } catch (err) {
      console.error('[Subsume] Failed to fetch title details:', err);
      render(
        <HoverCard
          mediaItem={null}
          loading={false}
          position={computePosition(target)}
          visible={true}
          inLibrary={false}
          libraryItem={null}
          onAdd={() => {}}
          onRemove={() => {}}
          onMouseEnter={() => {
            this.isCardHovered = true;
            this.cancelHide();
          }}
          onMouseLeave={() => {
            this.isCardHovered = false;
            this.scheduleHide();
          }}
        />,
        mount
      );
    }
  }

  private clearMount(): void {
    const mount = this.shadowRoot.getElementById('subsume-mount');
    if (mount) {
      render(null, mount);
    }
    this.currentTarget = null;
    this.isExiting = false;
  }

  private hideCard(): void {
    const mount = this.shadowRoot.getElementById('subsume-mount');
    if (!mount || !this.currentTarget) {
      this.clearMount();
      return;
    }

    const cardEl = mount.querySelector('.subsume-hover-card') as HTMLElement | null;
    if (!cardEl || this.isExiting) {
      this.clearMount();
      return;
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      this.clearMount();
      return;
    }

    this.isExiting = true;
    cardEl.classList.remove('subsume-visible');
    cardEl.classList.add('subsume-exiting');

    let finished = false;
    const finishExit = () => {
      if (finished) return;
      finished = true;
      cardEl.removeEventListener('transitionend', onTransitionEnd);
      this.clearMount();
    };

    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.propertyName === 'opacity') {
        finishExit();
      }
    };

    cardEl.addEventListener('transitionend', onTransitionEnd);
    setTimeout(finishExit, 300);
  }

  private async handleAdd(mediaItem: MediaItem, type: MediaType): Promise<void> {
    try {
      await sendMessage(MessageType.ADD_TO_LIST, {
        mediaItem: { ...mediaItem, type },
        type,
      });

      // Brief confirmation feedback
      const mount = this.shadowRoot.getElementById('subsume-mount');
      if (mount) {
        render(
          <div className="subsume-hover-card subsume-visible subsume-added">
            <div className="subsume-added-msg">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 6L9 17l-5-5" />
              </svg>
              <span>Added to archive!</span>
            </div>
          </div>,
          mount
        );

        setTimeout(() => this.hideCard(), 1200);
      }
    } catch (err) {
      console.error('[Subsume] Failed to add to list:', err);
      this.showArchiveError();
    }
  }

  private async handleRemove(mediaItem: MediaItem): Promise<void> {
    try {
      await sendMessage(MessageType.REMOVE_FROM_LIBRARY, {
        mediaId: mediaItem.id,
      });

      const mount = this.shadowRoot.getElementById('subsume-mount');
      if (mount) {
        render(
          <div className="subsume-hover-card subsume-visible subsume-added">
            <div className="subsume-added-msg">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 6L9 17l-5-5" />
              </svg>
              <span>Removed from archive!</span>
            </div>
          </div>,
          mount
        );

        setTimeout(() => this.hideCard(), 1200);
      }
    } catch (err) {
      console.error('[Subsume] Failed to remove from archive:', err);
      this.showArchiveError();
    }
  }

  /** Visible failure for add/remove — role=alert for ≥3s (not console-only). */
  private showArchiveError(): void {
    const mount = this.shadowRoot.getElementById('subsume-mount');
    if (!mount) return;
    render(
      <div className="subsume-hover-card subsume-visible subsume-added">
        <div className="subsume-error-alert" role="alert">
          {ARCHIVE_UPDATE_ERROR}
        </div>
      </div>,
      mount
    );
    setTimeout(() => this.hideCard(), 3000);
  }
}

