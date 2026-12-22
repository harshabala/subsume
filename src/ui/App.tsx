import type { Ref } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { placesFor } from '@/shared/places';
import { publicScores } from '@/shared/scores';
import { MessageType, type EntryChange, type LibraryItem, type MediaItem, type TasteRead } from '@/shared/types';
import { CoverFlow, type CoverFlowHandle, type FlowCover } from './components/CoverFlow';
import { Detail } from './components/Detail';
import { Icon } from './components/icons';
import { Books, MagnifyingGlass, Plus, SlidersHorizontal, TelevisionSimple } from './components/phosphor';
import { PlaceLink } from './components/PlaceLink';
import { Ruler } from './components/Ruler';
import { Search } from './components/Search';
import { Settings, syncText, type Step } from './components/Settings';
import { Tabs } from './components/Tabs';
import { Tray } from './components/Tray';
import { Words } from './components/Words';
import { usePreferences } from './hooks/usePreferences';
import { useShelf, type ShelfState } from './hooks/useShelf';
import { useSync } from './hooks/useSync';
import { findTyped, fromRuler, groupsOf, placeOf, sortBy, toRuler, type Order } from './lib/order';
import { factsOf, kindOf, roomOf, scoreText, type Room, verbs, verdict, whenOf, wordsOf } from './lib/voice';
import { fly } from './motion/fly';
import { clamp, Spring } from './motion/spring';

type View = 'seen' | 'next' | 'new';
type Kind = 'all' | 'movie' | 'tv';

const ROOMS: Room[] = ['screen', 'books'];

interface Cover extends FlowCover {
  view: View;
  library?: LibraryItem;
  taste?: TasteRead;
}

interface Opened {
  media: MediaItem;
  taste?: TasteRead;
  from: DOMRect;
  writing?: boolean;
}

/** Left to right: what is behind you, what is in front of you, what is over the horizon. */
const VIEWS: View[] = ['seen', 'next', 'new'];
const MAX_TICKS = 90;
const ARRIVE_FROM = 5;
/** After this long, another letter starts a new word. */
const TYPING_REST = 1000;

type Kept = Cover & { media: MediaItem };

const viewOf = (entry?: LibraryItem): View =>
  !entry ? 'new' : entry.status === 'watched' || entry.status === 'abandoned' ? 'seen' : 'next';

/** Everything the owner keeps, in one run. What is new is not theirs yet, so it stays out. */
function sortedShelfOf({ shelf }: ShelfState, room: Room, kind: Kind, order: Order): Cover[] {
  if (!shelf || order === 'you') return [];
  const kept = [...shelf.next, ...shelf.seen].filter(({ media }) => isIn(media, room, kind));
  return sortBy(kept, order).map((item) => ({ ...item, id: item.media.id, view: viewOf(item.library), section: 0 }));
}

const isIn = (media: MediaItem, room: Room, kind: Kind) => roomOf(media) === room && (room === 'books' || kind === 'all' || media.type === kind);

/** One shelf. The last thing you saw stands beside the first thing to see next. */
function shelfOf({ shelf, picks, picking, entryOf }: ShelfState, room: Room, kind: Kind): Cover[] {
  if (!shelf) return [];
  const sections: Record<View, { media: MediaItem; library?: LibraryItem; taste?: TasteRead }[]> = {
    seen: [...shelf.seen].reverse(),
    next: shelf.next,
    new: picks?.items.filter(({ media }) => !entryOf(media.id)) ?? [],
  };
  const notes: Record<View, string> = {
    seen: room === 'books' ? 'Nothing finished yet' : 'Nothing seen yet',
    next: 'Room for one more',
    new: picking ? 'Asking around' : 'Nothing new tonight',
  };
  return VIEWS.flatMap((view, section): Cover[] => {
    const covers = sections[view].filter(({ media }) => isIn(media, room, kind));
    if (covers.length === 0) return [{ id: `blank-${view}`, view, section, note: notes[view] }];
    return covers.map((cover) => ({ ...cover, id: cover.media.id, view, section }));
  });
}

/** Below the screen, for what is being taken off the shelf. */
const floorUnder = (rect: DOMRect) =>
  new DOMRect(rect.left + rect.width * 0.2, window.innerHeight + rect.height * 0.3, rect.width * 0.6, rect.height * 0.6);

export function App() {
  const state = useShelf();
  const sync = useSync();
  const [preferences, changePreferences] = usePreferences();
  const [kind, setKind] = useState<Kind>('all');
  const [order, setOrder] = useState<Order>('you');
  const [flag, setFlag] = useState({ text: '', on: false });
  const [room, setRoom] = useState<Room>('screen');
  const [places, setPlaces] = useState<Record<Room, number>>({ screen: 0, books: 0 });
  const [opened, setOpened] = useState<Opened | null>(null);
  const [tray, setTray] = useState<{ name: 'search' | 'settings'; open: boolean; byKey?: boolean } | null>(null);
  const [step, setStep] = useState<Step>('all');

  const flows = { screen: useRef<CoverFlowHandle>(null), books: useRef<CoverFlowHandle>(null) };
  const flow = flows[room];
  const rooms = useRef(new Map<Room, HTMLElement>());
  const caption = useRef<HTMLElement>(null);
  const app = useRef<HTMLDivElement>(null);
  const tabs = useRef(new Map<View, HTMLElement>());
  const searchButton = useRef<HTMLButtonElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const taken = useRef(false);

  const { shelf } = state;
  const shelves = useMemo(
    () => {
      const standing = (one: Room) => {
        const sorted = sortedShelfOf(state, one, kind, order);
        return sorted.length > 0 ? sorted : shelfOf(state, one, kind);
      };
      return { screen: standing('screen'), books: standing('books') };
    },
    [shelf, state.picks, state.picking, kind, order],
  );
  const covers = shelves[room];
  const index = places[room];
  const front = covers[clamp(index, 0, Math.max(0, covers.length - 1))];
  const indexOf = (id: string) => covers.findIndex((cover) => cover.id === id);

  // It arrives rolling past the last few things seen, and stops at what is next.
  const ats = useMemo(() => ({ screen: new Spring(0, 0.0005), books: new Spring(0, 0.0005) }), []);
  const at = ats[room];
  const turning = useMemo(() => new Spring(0, 0.0005), []);
  const arrived = useRef(false);
  useLayoutEffect(() => {
    if (arrived.current || covers.length === 0) return;
    arrived.current = true;
    const next = covers.findIndex(({ view }) => view === 'next');
    at.jump(Math.max(0, next - ARRIVE_FROM));
    at.to(next, { response: 1.1 });
    ats.books.jump(shelves.books.findIndex(({ view }) => view === 'next'));
  }, [covers]);

  /** The posters turn edge on and come round as books, or the other way. */
  const goToRoom = (next: Room) => {
    if (next === room) return;
    setRoom(next);
    turning.to(ROOMS.indexOf(next), { response: 0.85 });
  };

  // While a title is open the shelf turns to it, so it always has somewhere to go back to.
  useEffect(() => {
    if (!opened) return;
    const place = indexOf(opened.media.id);
    if (place >= 0 && Math.round(at.target) !== place) at.to(place, { response: 0.4 });
  }, [opened, covers]);

  const tasteOf = ({ id }: MediaItem) => [...shelves.screen, ...shelves.books].find((cover) => cover.id === id)?.taste;

  /** Goes somewhere that only makes sense once the covers stand in that order. */
  const afterSort = useRef<((sorted: Cover[]) => void) | null>(null);
  const inOrder = (wanted: Order, go: (sorted: Cover[]) => void) => {
    if (wanted === order) {
      go(covers);
      return;
    }
    afterSort.current = go;
    setOrder(wanted);
  };
  useEffect(() => {
    afterSort.current?.(covers);
    afterSort.current = null;
  }, [covers]);
  const travelTo = (target: number) => at.to(target, { response: 0.5 + Math.min(0.5, Math.abs(target - at.value) * 0.03) });

  // Seen, Next and New are places on the shelf as it was made, so they bring that order back.
  const goToView = (view: View) => inOrder('you', (standing) => travelTo(startOf(view, standing)));
  const startOf = (view: View, covers: Cover[]) => {
    const inView = covers.flatMap((cover, i) => (cover.view === view ? [i] : []));
    return view === 'seen' ? inView[inView.length - 1] : inView[0];
  };

  const flagTimer = useRef(0);
  const lowerFlag = (after: number) => {
    window.clearTimeout(flagTimer.current);
    flagTimer.current = window.setTimeout(() => setFlag((now) => ({ ...now, on: false })), after);
  };
  useEffect(() => () => window.clearTimeout(flagTimer.current), []);

  // Letters go to a title, or to a maker when sorted by maker. Digits go to a year when sorted by year.
  const typed = useRef({ text: '', at: 0 });
  const typeAhead = (key: string) => {
    const now = Date.now();
    typed.current = { text: now - typed.current.at < TYPING_REST ? typed.current.text + key : key, at: now };
    const { text } = typed.current;
    const by = /\d/.test(key) ? 'year' : order === 'maker' ? 'maker' : 'title';
    inOrder(by, (sorted) => {
      if (sorted.every(({ media }) => media)) travelTo(findTyped(sorted as Kept[], by, text));
    });
    setFlag({ text: text[0].toUpperCase() + text.slice(1), on: true });
    lowerFlag(TYPING_REST);
  };

  const open = (media: MediaItem, options: Partial<Opened> = {}) => {
    const from = options.from ?? flow.current?.rectOf(media.id);
    if (!from || opened) return;
    goToRoom(roomOf(media));
    taken.current = false;
    setTray((current) => current && { ...current, open: false });
    setOpened({ media, ...options, from });
    if (options.writing && viewOf(state.entryOf(media.id)) !== 'seen') void state.save(media, { status: 'watched' });
  };

  const bump = (tab: HTMLElement) =>
    tab.animate?.(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
      { duration: 380, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
    );
  const add = (item: MediaItem, from: DOMRect) => {
    // Something for the other room is thrown at the door to it.
    const tab = roomOf(item) === room ? tabs.current.get('next')! : rooms.current.get(roomOf(item))!;
    fly(from, tab.getBoundingClientRect(), item.posterUrl, () => bump(tab));
    void state.save(item);
  };

  // A page or the popup can ask for one title.
  const asked = useRef(new URLSearchParams(location.search).get('title'));
  useEffect(() => {
    if (!asked.current || !shelf) return;
    const id = asked.current;
    asked.current = null;
    history.replaceState(null, '', location.pathname);
    const cover = [...shelf.next, ...shelf.seen].find(({ media }) => media.id === id);
    if (cover) open(cover.media, { taste: cover.taste, from: tabs.current.get(viewOf(cover.library))!.getBoundingClientRect() });
  }, [shelf]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isTyping = target.closest('input, textarea, select');
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        if (!opened) setTray({ name: 'search', open: true, byKey: true });
        return;
      }
      if (isTyping || opened || tray?.open || event.metaKey || event.ctrlKey || event.altKey) return;
      const go: Record<string, () => void> = {
        ArrowRight: () => flow.current?.step(1),
        ArrowLeft: () => flow.current?.step(-1),
        Home: () => flow.current?.goTo(0),
        End: () => flow.current?.goTo(covers.length - 1),
        '/': () => setTray({ name: 'search', open: true, byKey: true }),
        1: () => goToView('seen'),
        2: () => goToView('next'),
        3: () => goToView('new'),
        ArrowUp: () => goToRoom('screen'),
        ArrowDown: () => goToRoom('books'),
      };
      if (/^\p{L}$/u.test(event.key) || (order === 'year' && /^\d$/.test(event.key))) go[event.key] = () => typeAhead(event.key);
      if (!go[event.key]) return;
      event.preventDefault();
      go[event.key]();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const kinds = useMemo(
    () => new Set([...(shelf?.next ?? []), ...(shelf?.seen ?? []), ...(state.picks?.items ?? [])].map(({ media }) => media.type)),
    [shelf, state.picks],
  );
  const sorted = order !== 'you' && covers.every(({ media }) => media) ? (covers as Kept[]) : null;
  const groups = useMemo(() => (sorted && order !== 'you' ? groupsOf(sorted, order) : null), [covers, order]);
  const group = groups ? Math.round(toRuler(groups, index)) : 0;
  const ticks = groups?.length ?? Math.min(MAX_TICKS, covers.length);
  const perTick = covers.length > 1 ? (covers.length - 1) / Math.max(1, ticks - 1) : 1;
  const scrub = useMemo(() => new Spring(0, 0.0005), []);
  useEffect(() => at.watch((position) => scrub.jump(groups ? toRuler(groups, position) : position / perTick)), [at, groups, perTick, scrub]);
  const isSectionStart = useMemo(() => {
    const starts = new Set(
      VIEWS.map((view) => Math.round(covers.findIndex((cover) => cover.view === view) / perTick)),
    );
    return (tick: number) => starts.has(tick);
  }, [covers, perTick]);
  const syncNeedsYou = ['off', 'sign-in', 'failed'].includes(sync.status?.state ?? '');

  const openSettings = (at: Step) => {
    setStep(at);
    setTray({ name: 'settings', open: true });
  };
  const toggle = (name: 'search' | 'settings') =>
    setTray((current) => (current?.name === name && current.open ? { name, open: false } : { name, open: true }));

  const countOf = (items?: { media: MediaItem }[]) => items?.filter(({ media }) => roomOf(media) === room).length;

  return (
    <div ref={app} className="app">
      <div className="room" inert={Boolean(opened)}>
        <header className="bar">
          <div className="bar-start">
            <p className="wordmark">Subsume</p>
            <Tabs<Room>
              label="Room"
              tabs={[
                { id: 'screen', label: 'Screen', icon: TelevisionSimple },
                { id: 'books', label: 'Books', icon: Books },
              ]}
              current={room}
              onPick={goToRoom}
              elements={rooms}
              small
            />
          </div>
          <Tabs<View>
            label="Shelf"
            tabs={[
              { id: 'seen', label: room === 'books' ? 'Finished' : 'Seen', count: countOf(shelf?.seen) },
              { id: 'next', label: 'Next', count: countOf(shelf?.next) },
              { id: 'new', label: 'New' },
            ]}
            current={front?.view ?? 'next'}
            onPick={goToView}
            elements={tabs}
          />
          <div className="tools">
            {sync.status && (
              <button type="button" className="sync" data-state={sync.status.state} data-needs-you={syncNeedsYou} onClick={() => openSettings('sync')}>
                <span className="sync-light" aria-hidden="true" />
                <span className="sync-text">{syncText(sync.status)}</span>
              </button>
            )}
            <button ref={searchButton} type="button" className="btn btn--icon" aria-label="Search and add" aria-expanded={tray?.name === 'search' && tray.open} onClick={() => toggle('search')}>
              <Icon of={MagnifyingGlass} />
            </button>
            <button
              ref={settingsButton}
              type="button"
              className="btn btn--icon"
              aria-label="Settings"
              aria-expanded={tray?.name === 'settings' && tray.open}
              onClick={() => (tray?.name === 'settings' && tray.open ? toggle('settings') : openSettings('all'))}
            >
              <Icon of={SlidersHorizontal} />
            </button>
          </div>
        </header>

        <main className="stage">
          {front && (
            <>
              <div className="flows">
                {ROOMS.map((id) => (
                  <CoverFlow
                    key={id}
                    covers={shelves[id]}
                    at={ats[id]}
                    room={turning}
                    sortedBy={order}
                    books={id === 'books'}
                    away={opened?.media.id}
                    onCentre={(place) => setPlaces((now) => ({ ...now, [id]: place }))}
                    onOpen={({ id: title, media }) => media && open(media, { taste: covers[indexOf(title)]?.taste })}
                    handle={flows[id]}
                  />
                ))}
              </div>
              <p className="flag" data-on={flag.on} aria-hidden="true">
                {flag.text}
              </p>
              {front.media ? (
                <Caption
                  key={front.id}
                  box={caption}
                  region={preferences?.region ?? 'US'}
                  cover={{ ...front, media: front.media }}
                  isTop={!sorted && front.view === 'next' && covers[index - 1]?.view !== 'next'}
                  onAdd={() => {
                    const rect = flow.current?.rectOf(front.id);
                    if (rect) add(front.media!, rect);
                  }}
                  onSeen={() => open(front.media!, { taste: front.taste, writing: true })}
                  onDismiss={() => state.dismiss(front.media!)}
                />
              ) : (
                <Blank view={front.view} room={room} kind={kind} state={state} onSearch={() => toggle('search')} />
              )}
            </>
          )}
        </main>

        <footer className="floor">
          <div className="floor-side">
            {room === 'screen' && (kinds.has('tv') || kind !== 'all') ? (
              <Tabs<Kind>
                label="Kind"
                tabs={(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'movie', label: 'Films' },
                    { id: 'tv', label: 'Series' },
                  ] as const
                ).filter(({ id }) => id === 'all' || id === kind || kinds.has(id))}
                current={kind}
                onPick={setKind}
                small
              />
            ) : null}
          </div>
          <div className="floor-way">
            {(covers.length > 3 || order !== 'you') && (
              <Tabs<Order>
                label="Order"
                tabs={[
                  { id: 'you', label: 'For you' },
                  { id: 'title', label: 'A to Z' },
                  { id: 'year', label: 'Year' },
                  { id: 'maker', label: room === 'books' ? 'Author' : 'Director' },
                  { id: 'score', label: 'Score' },
                ]}
                current={order}
                onPick={setOrder}
                small
              />
            )}
            {sorted && groups && order !== 'you' ? (
              <Ruler
                key={order}
                ticks={ticks}
                names={groups.map(({ name }) => name)}
                at={scrub}
                value={group + 1}
                min={1}
                max={groups.length}
                step={1}
                label="Jump to"
                valueText={`${groups[group]?.name}, ${front?.media?.canonicalTitle}`}
                onScrub={(tick, phase) => {
                  const position = fromRuler(groups, tick);
                  const target = phase === 'press' ? groups[Math.round(tick)].start : phase === 'end' ? Math.round(position) : position;
                  at.to(target, { response: phase === 'move' ? 0.16 : 0.35 });
                  setFlag({ text: placeOf(sorted[Math.round(target)], order), on: true });
                  lowerFlag(phase === 'move' ? 4000 : 500);
                }}
                onStep={(value) => flow.current?.goTo(groups[value - 1].start)}
                className="ruler--shelf"
              />
            ) : (
              covers.length > 3 && (
                <Ruler
                  ticks={ticks}
                  at={scrub}
                  isMajor={isSectionStart}
                  value={index + 1}
                  min={1}
                  max={covers.length}
                  step={1}
                  label="Place on the shelf"
                  valueText={front && `${front.media?.canonicalTitle ?? front.note}, ${index + 1} of ${covers.length}`}
                  onScrub={(tick, phase) => {
                    const position = tick * perTick;
                    at.to(phase === 'move' ? position : Math.round(position), { response: phase === 'move' ? 0.16 : 0.35 });
                  }}
                  onStep={(value) => flow.current?.goTo(value - 1)}
                  className="ruler--shelf"
                />
              )
            )}
          </div>
          <p className="floor-side floor-note facts">
            {front?.view === 'new' && state.picks ? (
              <>
                {state.picks.problem ?? (state.picks.from === 'ai' ? 'Picked by your AI' : 'Picked from your scores')}
                <button type="button" className="btn btn--quiet" disabled={state.picking} onClick={state.refreshPicks}>
                  {state.picking ? 'Looking' : 'Look again'}
                </button>
              </>
            ) : (
              shelf !== null &&
              shelf.samples > 0 && (
                <>
                  {shelf.samples} of these are samples
                  <button type="button" className="btn btn--quiet" onClick={() => void sendMessage(MessageType.CLEAR_SAMPLES, {})}>
                    Clear them
                  </button>
                </>
              )
            )}
          </p>
        </footer>

        {tray && (tray.name === 'search' || preferences) && (
          <Tray
            name={tray.name}
            wide={tray.name === 'search'}
            open={tray.open}
            atOnce={tray.byKey}
            label={tray.name === 'search' ? 'Search and add' : 'Settings'}
            source={() => (tray.name === 'search' ? searchButton : settingsButton).current}
            onClose={() => setTray({ name: tray.name, open: false })}
            onGone={() => setTray(null)}
          >
            {tray.name === 'search' ? (
              <Search
                entryOf={state.entryOf}
                onAdd={add}
                onOpen={(item, from) => open(item, { from, taste: tasteOf(item) })}
              />
            ) : (
              <Settings step={step} onStep={setStep} preferences={preferences!} onChange={changePreferences} sync={sync} samples={shelf?.samples ?? 0} />
            )}
          </Tray>
        )}
      </div>

      {opened && (
        <Detail
          key={opened.media.id}
          media={opened.media}
          entry={state.entryOf(opened.media.id)}
          region={preferences?.region ?? 'US'}
          caption={() => (caption.current?.dataset.title === opened.media.id ? caption.current : null)}
          taste={opened.taste}
          writing={opened.writing}
          home={() =>
            taken.current
              ? floorUnder(opened.from)
              : ((app.current?.dataset.opened === opened.media.id && flow.current?.rectOf(opened.media.id)) || opened.from)
          }
          onProgress={(t) => {
            app.current!.style.setProperty('--open', t.toFixed(4));
            // Once it has left where it was picked up, home is its place on the shelf.
            if (t > 0.5) app.current!.dataset.opened = opened.media.id;
          }}
          onSave={(change?: EntryChange) => state.save(opened.media, change)}
          onRemove={() => {
            taken.current = true;
            void state.remove(opened.media);
          }}
          onClosed={() => {
            delete app.current!.dataset.opened;
            setOpened(null);
          }}
        />
      )}
    </div>
  );
}

interface CaptionProps {
  cover: Cover & { media: MediaItem };
  /** The first of what is next. */
  isTop: boolean;
  onAdd: () => void;
  onSeen: () => void;
  onDismiss: () => void;
  box: Ref<HTMLElement>;
  region: string;
}

/** What is in front: its name, why it is there, and the one thing to do about it. */
function Caption({ cover, isTop, onAdd, onSeen, onDismiss, box, region }: CaptionProps) {
  const { media, library, taste, view } = cover;
  const words = wordsOf(library);
  const lead =
    view === 'seen'
      ? library?.contemplatedAt && `${library.status === 'abandoned' ? 'Given up on' : 'Finished'} ${whenOf(library.contemplatedAt)}`
      : library?.status === 'watching'
        ? 'You started this one. Pick up from there.'
        : isTop && `Top of your shelf, and you have not ${media.type === 'book' ? 'read' : 'seen'} it.`;
  const { has, isSure } = placesFor(media, region);
  const [place] = has;

  const numbers: [string, string, string?][] = [
    ...(library?.userRating
      ? [['You', scoreText(library.userRating)] as [string, string]]
      : taste?.personal
        ? [['You, probably', scoreText(taste.score)] as [string, string]]
        : []),
    ...publicScores(media).slice(0, 3).map(({ name, shown, provider }): [string, string, string] => [name, shown, provider]),
  ];

  return (
    <section ref={box} className="caption" data-title={media.id} aria-live="polite">
      <h1>
        <Words of={media.canonicalTitle} name="title" />
      </h1>
      <p className="facts">
        <Words of={factsOf(media)} name="facts" />
      </p>
      <dl className="numbers">
        {numbers.map(([name, value, provider]) => (
          <div key={name}>
            <dd>
              <span data-morph={provider && `score-${provider}`}>{value}</span>
            </dd>
            <dt>
              <span data-morph={provider && `name-${provider}`}>{name}</span>
            </dt>
          </div>
        ))}
      </dl>
      <p className="caption-why own-words">
        {view === 'seen'
          ? words || (library?.userRating ? verdict(library.userRating, media) : `You have not said what you thought of this ${kindOf(media).toLowerCase()}.`)
          : taste?.reason}
      </p>
      <div className="caption-do">
        {view === 'new' && (
          <>
            <button type="button" className="btn btn--primary" onClick={onAdd}>
              <Icon of={Plus} size={18} />
              Put it on the shelf
            </button>
            <button type="button" className="btn btn--quiet" onClick={onDismiss}>
              Not for me
            </button>
          </>
        )}
        {view === 'next' && (
          <button type="button" className="btn" onClick={onSeen}>
            {verbs(media.type).done}
          </button>
        )}
        {view === 'next' && place && (
          <PlaceLink place={place} quiet>
            {place.how === 'watch' ? `${isSure ? 'Watch on' : 'Try'} ${place.name}` : FREE[place.how]}
          </PlaceLink>
        )}
        {lead && <span className="facts">{lead}</span>}
      </div>
    </section>
  );
}

const FREE = { read: 'Read it free', listen: 'Listen free', borrow: 'Borrow it', buy: 'Buy it', ask: 'Ask' };

const BLANKS: Record<View, { title: string; text: string }> = {
  seen: { title: 'You have not seen anything yet.', text: 'Not that you have told me, anyway.' },
  next: {
    title: 'Nothing up next.',
    text: 'Look something up, or rest on a title on any web page and add it from there.',
  },
  new: { title: 'Nothing new tonight.', text: 'Score a few things and look again.' },
};

const NO_BOOKS = { title: 'You have not finished a book yet.', text: 'Not that you have told me, anyway.' };

/** What is said under a blank card. */
function Blank({ view, room, kind, state, onSearch }: { view: View; room: Room; kind: Kind; state: ShelfState; onSearch: () => void }) {
  if (view === 'new' && state.picking) {
    return (
      <section className="caption" role="status">
        <h1>Asking around</h1>
        <p className="caption-why own-words">Looking for something good that you have not seen.</p>
        <span className="working" aria-hidden="true" />
      </section>
    );
  }
  const { title, text } = room === 'books' && view === 'seen' ? NO_BOOKS : BLANKS[view];
  return (
    <section className="caption">
      <h1>{kind === 'all' || room === 'books' ? title : 'None of those here.'}</h1>
      <p className="caption-why own-words">{(view === 'new' && state.picks?.problem) || text}</p>
      <div className="caption-do">
        <button type="button" className="btn btn--primary" onClick={view === 'new' ? state.refreshPicks : onSearch}>
          {view === 'new' ? 'Look again' : 'Find something'}
        </button>
      </div>
    </section>
  );
}
