import type { Ref } from 'preact';
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { makerOf } from '@/shared/journal';
import type { MediaItem } from '@/shared/types';
import { clamp, mix, project, rubberBand, Spring, Tracker } from '../motion/spring';
import { factsOf } from '../lib/voice';
import { Poster } from './Poster';

/** A title on the shelf, or a blank card where a section has none. */
export interface FlowCover {
  id: string;
  section: number;
  media?: MediaItem;
  /** What a blank card says. */
  note?: string;
}

export interface CoverFlowHandle {
  /** Where a cover is on screen, if it is on stage. */
  rectOf(id: string): DOMRect | null;
  goTo(index: number): void;
  step(by: number): void;
}

interface CoverFlowProps {
  covers: FlowCover[];
  /** Position in covers. Shared, so the scrubber moves with the flow. */
  at: Spring;
  /** The cover that has left the stage because its details are open. */
  away?: string;
  onCentre: (index: number) => void;
  onOpen: (cover: FlowCover) => void;
  handle: Ref<CoverFlowHandle>;
  /** Stands them on a shelf with their spines out, instead of leaning them back. */
  books?: boolean;
  /** 0 shows the posters, 1 shows the books. In between, each cover turns edge on and comes round as the other. */
  room?: Spring;
  /** What the covers are sorted by. When it changes, the front cover stays and the rest move round it. */
  sortedBy?: string;
}

/** Covers kept in the page on each side of the middle. */
const REACH = 9;
const BOOKS_REACH = 24;
const TURN = 62;
const DRAG_THRESHOLD = 6;
/** Wheel distance that moves the shelf by one. */
const WHEEL_STEP = 90;
const WHEEL_REST = 110;
const TILT = 7;
/** Air between what was seen, what is next and what is new, in covers. */
const GAP = 0.9;

/** How much of the way there a shelf is, while the room changes. The two overlap in the middle. */
const presenceOf = (room: number, books: boolean) => clamp(((books ? room : 1 - room) - 0.4) / 0.6, 0, 1);
/** Covers in the middle turn first and the rest follow. */
const inTurn = (presence: number, d: number) => clamp(presence * 1.4 - Math.min(9, Math.abs(d)) * 0.044, 0, 1);

/** A book's own size, as parts of a cover. The same book is always the same height. */
function sizeOf({ id, media }: FlowCover): { thick: number; tall: number } {
  let sum = 0;
  for (const letter of id) sum = (sum * 31 + letter.charCodeAt(0)) % 997;
  return { thick: mix(0.12, 0.26, clamp(((media?.pageCount ?? 280) - 120) / 600, 0, 1)), tall: 0.88 + (sum % 12) / 100 };
}
const RADIANS = Math.PI / 180;

export function CoverFlow({ covers, at, away, onCentre, onOpen, handle, books = false, room, sortedBy }: CoverFlowProps) {
  const stage = useRef<HTMLDivElement>(null);
  const elements = useRef(new Map<string, HTMLButtonElement>());
  const [middle, setMiddle] = useState(() => Math.round(at.value));
  const centre = clamp(middle, 0, Math.max(0, covers.length - 1));
  const last = covers.length - 1;

  // When the list changes, each cover slides from its old place to its new one.
  const settle = useMemo(() => new Spring(0), []);
  const offsets = useRef(new Map<string, number>());
  const places = useRef(new Map<string, { i: number; section: number }>());

  const order = useRef(covers);
  order.current = covers;

  /** The gaps passed so far, eased across each boundary. */
  const gapsBefore = (position: number) => {
    const list = order.current;
    const low = list[clamp(Math.floor(position), 0, list.length - 1)]?.section ?? 0;
    const high = list[clamp(Math.ceil(position), 0, list.length - 1)]?.section ?? low;
    return GAP * (low + (high - low) * (position - Math.floor(position)));
  };

  const sizes = useMemo(() => covers.map(sizeOf), [covers]);
  /** Books side by side: each takes up what it shows, and the one in front shows its cover. */
  const layOutBooks = (presence: number, width: number) => {
    const position = at.value;
    const list = order.current;
    const poses = list.map(({ id, section }, i) => {
      const d = i - position + (offsets.current.get(id) ?? 0) * settle.value;
      const open = (1 - clamp(Math.abs(i - position), 0, 1)) * inTurn(presence, 0);
      const { thick, tall } = sizes[i];
      const size = mix(tall, 1, open);
      const angle = 90 * (1 - open) * RADIANS;
      const air = mix(2, width * 0.12, open) + (section !== list[i + 1]?.section ? width * 0.3 : 0);
      return { d, open, size, angle, wide: (width * Math.cos(angle) + width * thick * Math.sin(angle)) * size, air };
    });
    let edge = 0;
    const middles = poses.map(({ wide, air }) => {
      const middle = edge + wide / 2;
      edge += wide + air;
      return middle;
    });
    const low = clamp(Math.floor(position), 0, list.length - 1);
    const high = clamp(low + 1, 0, list.length - 1);
    const focus = mix(middles[low], middles[high], clamp(position - low, 0, 1)) + Math.min(0, position) * width * 0.4;
    const past = Math.max(0, position - (list.length - 1)) * width * 0.4;
    list.forEach(({ id }, i) => {
      const element = elements.current.get(id);
      if (!element) return;
      const { d, open, size, angle } = poses[i];
      const slide = (offsets.current.get(id) ?? 0) * settle.value * width * 0.2;
      // Turned about its spine, so that the spines stand level with the cover in front.
      element.style.transform = `translate3d(${middles[i] - focus - past + slide}px, 0, ${(-width / 2) * Math.sin(angle) * size}px) rotateY(${angle / RADIANS}deg) scale(${size})`;
      element.style.zIndex = String(200 - Math.round(Math.abs(d) * 4));
      element.style.setProperty('--shown', String(clamp(presence * 5, 0, 1) * clamp(BOOKS_REACH - 0.5 - Math.abs(d), 0, 1)));
      element.style.setProperty('--shade', (1 - 0.18 * (1 - open)).toFixed(3));
    });
  };

  const layout = useRef(() => {});
  layout.current = () => {
    const position = at.value;
    const width = stage.current?.querySelector('.cover')?.clientWidth ?? 0;
    const presence = room ? presenceOf(room.value, books) : 1;
    stage.current!.style.visibility = presence > 0 ? '' : 'hidden';
    stage.current!.style.setProperty('--here', presence.toFixed(3));
    if (presence === 0) return;
    if (books) {
      layOutBooks(presence, width);
      return;
    }
    const passed = gapsBefore(position);
    order.current.forEach(({ id, section }, i) => {
      const element = elements.current.get(id);
      if (!element) return;
      const d = i - position + GAP * section - passed + (offsets.current.get(id) ?? 0) * settle.value;
      const turn = clamp(d, -1, 1);
      const beyond = d - turn;
      // On the way to being a book, it closes up to where the spines stand and turns edge on.
      const here = inTurn(presence, d);
      const x = mix(d * width * 0.2, turn * width * 0.74 + beyond * width * 0.3, here);
      const z = (-Math.abs(turn) * width * 0.42 - Math.abs(beyond) * 6) * here;
      const angle = mix(d > 0 ? -90 : 90, -turn * TURN, here);
      element.style.transform = `translate3d(${x}px, 0, ${z}px) rotateY(${angle}deg)`;
      element.style.zIndex = String(200 - Math.round(Math.abs(d) * 10));
      element.style.opacity = String(clamp(REACH - 0.5 - Math.abs(d), 0, 1));
      // Covers further back sit further from the light. Only the pictures dim, so the floor stays the floor.
      const light = 1 - Math.min(0.62, Math.abs(turn) * 0.34 + Math.abs(beyond) * 0.05);
      const filter = light > 0.995 ? '' : `brightness(${light.toFixed(3)})`;
      for (const picture of element.getElementsByClassName('poster')) (picture as HTMLElement).style.filter = filter;
    });
  };

  const told = useRef(-1);
  const centred = useRef(onCentre);
  centred.current = onCentre;
  useEffect(() => {
    const stopAt = at.watch((position) => {
      layout.current();
      const now = clamp(Math.round(position), 0, Math.max(0, order.current.length - 1));
      if (now === told.current) return;
      told.current = now;
      setMiddle(now);
      centred.current(now);
    });
    const stopSettle = settle.watch(() => layout.current());
    const stopRoom = room?.watch(() => layout.current());
    const observer = new ResizeObserver(() => layout.current());
    if (stage.current) observer.observe(stage.current);
    return () => {
      stopAt();
      stopSettle();
      stopRoom?.();
      observer.disconnect();
    };
  }, [at, settle, room]);

  const wasSortedBy = useRef(sortedBy);
  useLayoutEffect(() => {
    const isNewOrder = wasSortedBy.current !== sortedBy;
    wasSortedBy.current = sortedBy;
    const before = places.current;
    const now = new Map(covers.map(({ id, section }, i) => [id, { i, section }]));
    places.current = now;
    const changed = before.size > 0 && (before.size !== now.size || covers.some(({ id }, i) => before.get(id)?.i !== i));
    if (changed) {
      // Whatever is in front stays in front; the rest close up or make room around it.
      const ids = [...before.keys()];
      const was = clamp(Math.round(at.value), 0, ids.length - 1);
      const section = before.get(ids[was])!.section;
      const stays = (id: string) => (isNewOrder ? now.has(id) : now.get(id)?.section === section);
      const front =
        [0, 1, -1, 2, -2, 3, -3].map((step) => ids[was + step]).find((id) => id && stays(id)) ??
        covers.find((cover) => cover.section === section)?.id ??
        ids[was];
      const shift = now.has(front) ? now.get(front)!.i - was : 0;
      offsets.current = new Map(
        covers.map(({ id }, i) => [id, before.has(id) ? clamp(before.get(id)!.i + shift - i, -3, 3) : 0]),
      );
      if (shift !== 0) at.jump(at.value + shift);
      settle.jump(1);
      settle.to(0, { response: isNewOrder ? 0.6 : 0.45 });
      if (at.value > last) at.to(Math.max(0, last));
    }
    layout.current();
  });

  const go = (index: number, feel = {}) => at.to(clamp(index, 0, last), { response: 0.42, ...feel });
  useImperativeHandle(handle, () => ({
    rectOf: (id) => elements.current.get(id)?.getBoundingClientRect() ?? null,
    goTo: go,
    // Only keys step, and a key held down should not have to wait for the last cover.
    step: (by) => go(Math.round(at.target) + by, { response: 0.26 }),
  }));

  // ── Drag and throw ──
  const drag = useRef<{ x: number; start: number; tracker: Tracker; active: boolean } | null>(null);
  const justDragged = useRef(false);
  const perCover = () => (stage.current?.querySelector('.cover')?.clientWidth ?? 300) * 0.42;

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    justDragged.current = false;
    drag.current = { x: event.clientX, start: at.value, tracker: new Tracker(), active: false };
    drag.current.tracker.add(at.value);
  };
  const onPointerMove = (event: PointerEvent) => {
    tilt(event);
    const held = drag.current;
    if (!held) return;
    const moved = event.clientX - held.x;
    if (!held.active) {
      if (Math.abs(moved) < DRAG_THRESHOLD) return;
      held.active = true;
      held.x = event.clientX; // No jump when the drag begins.
      held.start = at.value;
      stage.current?.setPointerCapture(event.pointerId);
      return;
    }
    const wanted = held.start - (event.clientX - held.x) / perCover();
    const kept = clamp(wanted, 0, last);
    at.jump(kept + rubberBand(wanted - kept, 2));
    held.tracker.add(at.value);
  };
  const onPointerUp = () => {
    const held = drag.current;
    drag.current = null;
    if (!held?.active) return;
    justDragged.current = true;
    const velocity = held.tracker.velocity();
    const target = Math.round(at.value + clamp(project(velocity) * 0.55, -12, 12));
    const thrown = Math.abs(velocity) > 1.5;
    go(target, { velocity, damping: thrown ? 0.82 : 1, response: thrown ? 0.55 : 0.4 });
  };

  // ── Wheel and trackpad ──
  const wheelRest = useRef(0);
  useEffect(() => {
    const element = stage.current!;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return; // Pinch to zoom.
      event.preventDefault();
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const pixels = event.deltaMode === 1 ? delta * 32 : delta;
      const target = clamp(at.target + pixels / WHEEL_STEP, 0, order.current.length - 1);
      at.to(target, { response: 0.22 });
      window.clearTimeout(wheelRest.current);
      wheelRest.current = window.setTimeout(
        () => at.to(Math.round(at.target), { response: 0.45 }),
        WHEEL_REST,
      );
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', onWheel);
      window.clearTimeout(wheelRest.current);
    };
  }, [at]);

  // ── The front cover leans towards the pointer ──
  const leanX = useMemo(() => new Spring(0, 0.01), []);
  const leanY = useMemo(() => new Spring(0, 0.01), []);
  useEffect(() => {
    const paint = () => {
      stage.current?.style.setProperty('--lean-x', `${leanX.value}deg`);
      stage.current?.style.setProperty('--lean-y', `${leanY.value}deg`);
      stage.current?.style.setProperty('--glint', `${50 + leanY.value * 5}%`);
    };
    const stops = [leanX.watch(paint), leanY.watch(paint)];
    return () => stops.forEach((stop) => stop());
  }, [leanX, leanY]);
  const tilt = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || drag.current?.active) return;
    const front = elements.current.get(order.current[centre]?.id);
    const box = front?.getBoundingClientRect();
    const over = box && event.clientX > box.left && event.clientX < box.right && event.clientY > box.top && event.clientY < box.bottom;
    leanY.to(over ? ((event.clientX - box.left) / box.width - 0.5) * 2 * TILT : 0, { response: 0.5 });
    leanX.to(over ? -((event.clientY - box.top) / box.height - 0.5) * 2 * TILT : 0, { response: 0.5 });
  };
  const straighten = () => {
    leanX.to(0, { response: 0.6, damping: 0.7 });
    leanY.to(0, { response: 0.6, damping: 0.7 });
  };

  const reach = books ? BOOKS_REACH : REACH;
  const from = Math.max(0, centre - reach);
  return (
    <div
      ref={stage}
      className={books ? 'flow flow--books' : 'flow'}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={straighten}
    >
      {covers.slice(from, centre + reach + 1).map((cover, i) => {
        const index = from + i;
        const { id, media, note } = cover;
        const isFront = index === centre;
        return (
          <button
            key={id}
            type="button"
            ref={(element) => {
              if (element) elements.current.set(id, element);
              else elements.current.delete(id);
            }}
            className="cover"
            data-front={isFront}
            data-away={id === away}
            tabIndex={isFront ? 0 : -1}
            aria-label={media ? `${media.canonicalTitle}. ${factsOf(media)}. ${isFront ? 'Open' : 'Bring to the front'}` : note}
            onClick={() => {
              if (justDragged.current) return;
              if (index === Math.round(at.target)) onOpen(cover);
              else go(index);
            }}
          >
            <span className="cover-face">
              {media && !books && (
                <span className="reflection" aria-hidden="true">
                  <Poster media={media} eager={Math.abs(index - centre) < 5} />
                </span>
              )}
              {media ? <Poster media={media} eager={Math.abs(index - centre) < 5} /> : <span className="poster poster--blank own-words">{note}</span>}
              {books && <Spine media={media} note={note} thick={sizes[index]?.thick ?? 0} />}
            </span>
          </button>
        );
      })}
      {books && <span className="board" aria-hidden="true" />}
    </div>
  );
}

/** The rest of a book: its spine, wrapped round from the edge of the cover, and its back. */
function Spine({ media, note, thick }: { media?: MediaItem; note?: string; thick: number }) {
  return (
    <>
      <span className="book-back" style={{ '--thick': thick }} aria-hidden="true" />
      <span className="spine" data-plain={!media?.posterUrl} style={{ '--thick': thick }} aria-hidden="true">
        {media?.posterUrl && <img src={media.posterUrl} alt="" draggable={false} />}
        <span className="spine-words">
          <span className="spine-title">{media?.canonicalTitle ?? note}</span>
          {media && <span>{makerOf(media)?.split(' ').pop()}</span>}
        </span>
      </span>
    </>
  );
}
