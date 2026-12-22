import { prefersStillness } from './spring';

/** Carries a copy of a poster from one place to another, so nothing on screen ever teleports. */
export function fly(from: DOMRect, to: DOMRect, posterUrl: string, onLanded?: () => void): void {
  if (prefersStillness() || !posterUrl || typeof document.body.animate !== 'function') {
    onLanded?.();
    return;
  }
  // Across and up run on different curves, which bends the path into a throw.
  const across = document.createElement('div');
  const poster = document.createElement('img');
  across.className = 'flying';
  poster.src = posterUrl;
  poster.alt = '';
  across.append(poster);
  Object.assign(across.style, {
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
  });
  document.body.append(across);

  const scale = Math.max(0.06, to.height / from.height);
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 2);
  const duration = 520;
  across.animate([{ transform: 'none' }, { transform: `translateX(${x}px)` }], {
    duration,
    easing: 'cubic-bezier(0.4, 0, 0.7, 0.6)',
    fill: 'forwards',
  });
  poster.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: `translateY(${y * 0.86}px) scale(${scale * 1.8})`, opacity: 1, offset: 0.75 },
      { transform: `translateY(${y}px) scale(${scale})`, opacity: 0 },
    ],
    { duration, easing: 'cubic-bezier(0.3, 0.1, 0.2, 1)', fill: 'forwards' },
  ).onfinish = () => {
    across.remove();
    onLanded?.();
  };
}
