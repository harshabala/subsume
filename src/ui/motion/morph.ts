import { mix, prefersStillness } from './spring';

/**
 * Carries words and numbers from one screen to the next. Anything marked with the same `data-morph`
 * in both is the same thing, so it travels from its old place to its new one.
 */
export interface Flight {
  /** 0 is where things came from, 1 is where they are going. */
  paint: (t: number) => void;
  /** The destination has changed shape under way. */
  aim: () => void;
  land: () => void;
}

interface Traveller {
  key: string;
  source: HTMLElement;
  from: DOMRect;
  size: number;
  clone: HTMLElement;
  to?: DOMRect;
  grow: number;
}

const COPIED = ['color', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'line-height', 'font-variant-numeric'];
const marked = (root: Element) => [...root.querySelectorAll<HTMLElement>('[data-morph]')];
const lineOf = (key: string) => (/-\d+$/.test(key) ? key.replace(/\d+$/, '') : key);
const sizeOf = (element: Element) => Number.parseFloat(getComputedStyle(element).fontSize) || 1;

/** Lines past the last one shown are still laid out, only cut off. They have nowhere to come from. */
function isVisible(element: HTMLElement, rect: DOMRect): boolean {
  const line = element.parentElement!.getBoundingClientRect();
  return rect.width > 0 && rect.top < line.bottom - 2 && rect.bottom > 0 && rect.top < window.innerHeight;
}

/** `settled` puts the destination in its final shape while it is measured. */
export function carry(origin: Element, destination: Element, layer: HTMLElement, settled: (measure: () => void) => void): Flight | null {
  if (prefersStillness()) return null;
  const targets = () => new Map(marked(destination).map((element) => [element.dataset.morph!, element]));
  const wanted = targets();
  const travellers = marked(origin).flatMap((source): Traveller[] => {
    const target = wanted.get(source.dataset.morph!);
    const from = source.getBoundingClientRect();
    if (!target || !isVisible(source, from)) return [];
    const clone = target.cloneNode(true) as HTMLElement;
    clone.className = 'travelling';
    delete clone.dataset.morph;
    const style = getComputedStyle(target);
    for (const property of COPIED) clone.style.setProperty(property, style.getPropertyValue(property));
    return [{ key: source.dataset.morph!, source, from, size: sizeOf(source), clone, grow: 1 }];
  });
  if (travellers.length === 0) return null;

  let last = 0;
  let hidden: HTMLElement[] = [];
  const paint = (t: number) => {
    last = t;
    for (const { clone, from, to, grow } of travellers) {
      if (!to) continue;
      const x = mix(from.left, to.left, t);
      const y = mix(from.top + from.height / 2 - (to.height * grow) / 2, to.top, t);
      clone.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${mix(grow, 1, t)})`;
    }
  };
  const aim = () => {
    for (const element of hidden) element.style.visibility = '';
    const now = targets();
    settled(() => {
      for (const traveller of travellers) {
        const target = now.get(traveller.key);
        const rect = target?.getBoundingClientRect();
        traveller.to = rect && rect.top < window.innerHeight ? rect : undefined;
        if (target) traveller.grow = traveller.size / sizeOf(target);
      }
    });
    const moving = new Set(travellers.filter(({ to }) => to).map(({ key }) => key));
    // Words that are new here wait for the rest of their line to arrive.
    const lines = new Set([...moving].map(lineOf));
    const late = [...now].filter(([key]) => !moving.has(key) && lines.has(lineOf(key)));
    hidden = [
      ...travellers.flatMap(({ key, source, to }) => (to ? [source, now.get(key)!] : [])),
      ...late.map(([, element]) => element),
    ];
    for (const element of hidden) element.style.visibility = 'hidden';
    for (const { clone, to } of travellers) clone.hidden = !to;
    paint(last);
  };

  layer.append(...travellers.map(({ clone }) => clone));
  aim();
  return {
    paint,
    aim,
    land: () => {
      for (const element of hidden) element.style.visibility = '';
      for (const { clone } of travellers) clone.remove();
    },
  };
}

/** One element that was somewhere else a moment ago glides to where it is now. */
export function glide(element: HTMLElement, from: DOMRect, fromSize: number): void {
  if (prefersStillness() || typeof element.animate !== 'function') return;
  const to = element.getBoundingClientRect();
  const scale = fromSize / sizeOf(element);
  const x = from.left - to.left;
  const y = from.top + from.height / 2 - to.top - (to.height * scale) / 2;
  element.style.transformOrigin = '0 0';
  element.animate([{ transform: `translate(${x}px, ${y}px) scale(${scale})` }, { transform: 'none' }], {
    duration: 420,
    easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
  });
}
