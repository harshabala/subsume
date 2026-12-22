/**
 * Runs on web pages. When the pointer rests on a film, a series or a book, a small button offers
 * to add it. Pages are never scanned: only what is under the pointer is read, on this device.
 */
import { h, render } from 'preact';
import { sendMessage } from '@/shared/messages';
import { setupShadowStyles } from '@/shared/shadowTokens';
import { MessageType } from '@/shared/types';
import { attachClosedShadow } from './closedShadow';
import { Pill } from './Pill';
import css from './pill.css?inline';
import { readAt, spotUnder, type Spot } from './spot';

const REST = 180;
const GRACE = 420;
const LEAVE = 240;
const MARGIN = 8;
const PILL = { width: 120, height: 36 };

let allowed: Promise<boolean> | null = null;
let host: HTMLElement | null = null;
let shadow: ShadowRoot;
let mount: HTMLElement;
let current: Spot | null = null;
/** The button is for some words in a longer text, so leaving those words is leaving it. */
let isInWords = false;
let isBusy = false;
let isOver = false;
let resting: number | undefined;
let still: number | undefined;
let leaving: number | undefined;
let pointer = { x: 0, y: 0 };

const mayOffer = () =>
  (allowed ??= sendMessage(MessageType.GET_CONTENT_PREFS, { hostname: location.hostname }).then(
    ({ data }) => data.hoverEnabled,
    () => {
      allowed = null; // Asked again on the next title.
      return false;
    },
  ));

function ensureHost(): HTMLElement {
  if (host?.isConnected) return host;
  host = document.createElement('subsume-pill');
  Object.assign(host.style, { all: 'initial', colorScheme: 'dark', position: 'fixed', zIndex: '2147483647', left: '0', top: '0' });
  shadow = attachClosedShadow(host);
  setupShadowStyles(shadow, css);
  mount = document.createElement('div');
  shadow.append(mount);
  host.addEventListener('pointerenter', () => {
    isOver = true;
    window.clearTimeout(leaving);
  });
  host.addEventListener('pointerleave', () => {
    isOver = false;
    hideSoon();
  });
  document.documentElement.append(host);
  return host;
}

/** On a picture it sits in the corner. On words it sits just above where the pointer is. */
function place(element: Element): { left: number; top: number; from: string } {
  const clampLeft = (left: number) => Math.min(Math.max(MARGIN, left), innerWidth - PILL.width - MARGIN);
  if (element.matches('img')) {
    const box = element.getBoundingClientRect();
    const top = Math.min(Math.max(box.top, 0) + MARGIN, innerHeight - PILL.height - MARGIN);
    return { left: clampLeft(box.left + MARGIN), top, from: '0% 0%' };
  }
  const lines = [...element.getClientRects()];
  const line = lines.find(({ top, bottom }) => pointer.y >= top - 2 && pointer.y <= bottom + 2) ?? element.getBoundingClientRect();
  const isRoomAbove = line.top > PILL.height + MARGIN * 2;
  return {
    left: clampLeft(Math.min(pointer.x, line.right) - 18),
    top: isRoomAbove ? line.top - PILL.height - 2 : line.bottom + 2,
    from: isRoomAbove ? '18px 100%' : '18px 0%',
  };
}

function show(spot: Spot): void {
  window.clearTimeout(leaving);
  current = spot;
  isInWords = false;
  const element = ensureHost();
  const { left, top, from } = place(spot.element);
  render(null, mount);
  element.removeAttribute('data-open');
  Object.assign(element.style, { left: `${left}px`, top: `${top}px`, visibility: 'visible' });
  mount.style.setProperty('--from', from);
  render(h(Pill, { title: spot.title, onBusy: (busy: boolean) => { isBusy = busy; if (!busy) hideSoon(3000); } }), mount);
  void element.offsetWidth; // Drawn small first, so there is something to spring from.
  element.setAttribute('data-open', '');
}

async function offer(spot: Spot | null): Promise<void> {
  if (spot && spot.element !== current?.element && (await mayOffer())) show(spot);
}

function hide(): void {
  if (!host || !current) return;
  current = null;
  host.removeAttribute('data-open');
  leaving = window.setTimeout(() => {
    render(null, mount);
    host!.style.visibility = 'hidden';
  }, LEAVE);
}

function hideSoon(after = GRACE): void {
  window.clearTimeout(leaving);
  leaving = window.setTimeout(() => {
    if (!isOver && !isBusy) hide();
  }, after);
}

document.addEventListener(
  'pointerover',
  (event) => {
    // The first of the path is the real element, even inside a site's own components.
    const [target] = event.composedPath();
    if (event.pointerType !== 'mouse' || !(target instanceof Element) || event.target === host) return;
    pointer = { x: event.clientX, y: event.clientY };
    window.clearTimeout(resting);
    if (current && (current.element === target || current.element.contains(target))) {
      window.clearTimeout(leaving);
      return;
    }
    if (current) hideSoon();
    resting = window.setTimeout(async () => {
      if (isBusy || isOver) return;
      await offer(spotUnder(target, new URL(location.href)));
    }, REST);
  },
  { passive: true, capture: true },
);
/** Reads the words themselves once the pointer stops, for titles that have no link or year to go by. */
async function readWords(target: Element): Promise<void> {
  if (isBusy || isOver || (current && !isInWords) || spotUnder(target, new URL(location.href))) return;
  const { x, y } = pointer;
  const { spot, hunch } = readAt(x, y, target);
  let found = spot;
  if (hunch && (await mayOffer())) {
    const { phrases, isAboutBooks, element } = hunch;
    const title = await sendMessage(MessageType.KNOWN_TITLE, { phrases, isAboutBooks }).then(({ data }) => data, () => null);
    found = title && { title, element };
  }
  if (pointer.x !== x || pointer.y !== y || isBusy || isOver) return; // It has moved on.
  if (!found) {
    if (current) hideSoon();
  } else if (found.title.title !== current?.title.title && (await mayOffer())) {
    show(found);
    isInWords = true;
  }
}

document.addEventListener(
  'pointermove',
  (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    window.clearTimeout(still);
    const [target] = event.composedPath();
    if (event.pointerType !== 'mouse' || event.buttons || !(target instanceof Element) || event.target === host) return;
    // Moving along a sentence never leaves its paragraph, so this waits for the pointer to stop.
    still = window.setTimeout(() => void readWords(target), REST);
  },
  { passive: true, capture: true },
);
document.addEventListener(
  'scroll',
  () => {
    window.clearTimeout(resting);
    window.clearTimeout(still);
    if (!isBusy) hide();
  },
  { passive: true, capture: true },
);
