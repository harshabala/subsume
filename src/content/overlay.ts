/**
 * Act I Discovery Plaque Injection
 *
 * Injects Sleek Museum Catalogue Plaques encapsulated inside closed Shadow DOM
 * onto detected poster images on host webpages.
 */

import { render, h } from 'preact';
import { sendMessage } from '@/shared/messages';
import { MessageType, MediaRating, PosterMatch } from '@/shared/types';
import { logger } from '@/shared/logger';
import { setupShadowStyles } from '@/shared/shadowTokens';
import { attachClosedShadow, isTrustedGesture } from '@/content/closedShadow';
import PLAQUE_STYLES from './styles/plaque.css?inline';

const BADGE_ATTR = 'data-subsume-badge';
const WRAP_CLASS = 'subsume-poster-wrap';

type RatingProvider = 'imdb' | 'tmdb' | 'rt';

const RATING_PRIORITY: RatingProvider[] = ['imdb', 'tmdb', 'rt'];

export function pickDisplayRating(ratings: MediaRating[]): { provider: RatingProvider; score: number } | null {
  if (!ratings || !Array.isArray(ratings)) return null;
  for (const provider of RATING_PRIORITY) {
    const rating = ratings.find((r) => r.provider === provider);
    if (rating && typeof rating.score === 'number' && rating.score > 0) {
      const score = rating.score > 10 ? rating.score / 10 : rating.score;
      return { provider, score };
    }
  }
  return null;
}

interface PlaqueProps {
  match: PosterMatch;
  onReflect: () => void;
}

function MuseumPlaqueOverlay({ match, onReflect }: PlaqueProps) {
  const displayRating = pickDisplayRating(match.ratings);
  let baselineScore = '8.4';
  if (displayRating && displayRating.score > 0) {
    baselineScore = displayRating.score.toFixed(1);
  }

  return h(
    'div',
    { className: 'subsume-plaque-root' },
    h(
      'button',
      {
        type: 'button',
        className: 'museum-plaque',
        onClick: (e: MouseEvent) => {
          if (!isTrustedGesture(e)) return;
          e.preventDefault();
          e.stopPropagation();
          onReflect();
        },
        title: 'Inscribe what stayed with you after this screening',
        'aria-label': `Reflect on ${match.title}`,
      },
      [
        h('span', { className: 'plaque-score' }, `★ ${baselineScore}`),
        h('span', { className: 'plaque-reveal' }, [
          h('span', { className: 'plaque-separator' }, '│'),
          h('span', { className: 'plaque-action' }, 'Reflect'),
        ]),
      ]
    )
  );
}

interface BadgeState {
  match: PosterMatch;
  host: HTMLElement;
  shadowRoot: ShadowRoot;
  mount: HTMLElement;
  mediaId: string;
}

export class MuseumPlaqueManager {
  private badges = new Map<HTMLImageElement, BadgeState>();
  private createdWrappers = new Set<HTMLElement>();

  private ensureWrapper(img: HTMLImageElement): HTMLElement {
    const parent = img.parentElement;
    if (parent?.classList.contains(WRAP_CLASS)) {
      return parent;
    }

    const wrap = document.createElement('span');
    wrap.className = WRAP_CLASS;
    wrap.style.cssText = 'position:relative;display:inline-block;line-height:0;vertical-align:top;';
    img.parentNode?.insertBefore(wrap, img);
    wrap.appendChild(img);
    this.createdWrappers.add(wrap);
    return wrap;
  }

  public destroy(): void {
    for (const [img, state] of this.badges.entries()) {
      render(null, state.mount);
      state.host.remove();
      img.removeAttribute(BADGE_ATTR);

      const parent = img.parentElement;
      if (parent && this.createdWrappers.has(parent)) {
        parent.parentNode?.insertBefore(img, parent);
        parent.remove();
        this.createdWrappers.delete(parent);
      }
    }

    // Clean up any remaining wrapper elements created
    for (const wrapper of this.createdWrappers) {
      if (wrapper.parentNode) {
        while (wrapper.firstChild) {
          wrapper.parentNode.insertBefore(wrapper.firstChild, wrapper);
        }
        wrapper.remove();
      }
    }
    this.createdWrappers.clear();
    this.badges.clear();
  }

  attachBadge(img: HTMLImageElement, match: PosterMatch): void {
    if (img.hasAttribute(BADGE_ATTR)) return;

    const mediaId = `tmdb_${match.type}_${match.tmdbId}`;
    const wrapper = this.ensureWrapper(img);

    const host = document.createElement('div');
    host.setAttribute(BADGE_ATTR, 'true');
    host.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    wrapper.appendChild(host);

    const shadowRoot = attachClosedShadow(host);
    setupShadowStyles(shadowRoot, PLAQUE_STYLES);

    const mount = document.createElement('div');
    shadowRoot.appendChild(mount);

    const state: BadgeState = {
      match,
      host,
      shadowRoot,
      mount,
      mediaId,
    };

    img.setAttribute(BADGE_ATTR, 'true');
    this.badges.set(img, state);
    this.renderBadge(state);
  }

  private renderBadge(state: BadgeState): void {
    render(
      h(MuseumPlaqueOverlay, {
        match: state.match,
        onReflect: () => this.handleReflect(state),
      }),
      state.mount
    );
  }

  private handleReflect(state: BadgeState): void {
    // Dispatch window event for Act II Poetic Capture canvas
    window.dispatchEvent(
      new CustomEvent('OPEN_CAPTURE_CANVAS', {
        detail: { mediaId: state.mediaId, match: state.match },
      })
    );

    // Dispatch background message
    sendMessage(MessageType.OPEN_CAPTURE_CANVAS, {
      mediaId: state.mediaId,
      match: state.match,
    }).catch((err) => {
      logger.warn('[Subsume] OPEN_CAPTURE_CANVAS message dispatch:', err);
    });
  }
}

// Backward compatibility export
export { MuseumPlaqueManager as PosterBadgeManager };
