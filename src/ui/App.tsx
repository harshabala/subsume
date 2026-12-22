import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { publicScores } from '@/shared/scores';
import { MessageType, type EntryChange, type LibraryItem, type MediaItem, type TasteRead } from '@/shared/types';
import { CoverFlow, type CoverFlowHandle, type FlowCover } from './components/CoverFlow';
import { Detail } from './components/Detail';
import { Icon } from './components/icons';
import { MagnifyingGlass, Plus, SlidersHorizontal } from './components/phosphor';
import { Ruler } from './components/Ruler';
import { Search } from './components/Search';
import { Settings, syncText, type Step } from './components/Settings';
import { Tabs } from './components/Tabs';
import { Tray } from './components/Tray';
import { usePreferences } from './hooks/usePreferences';
import { useShelf, type ShelfState } from './hooks/useShelf';
import { useSync } from './hooks/useSync';
import { factsOf, kindOf, scoreText, verbs, verdict, whenOf, wordsOf } from './lib/voice';
import { fly } from './motion/fly';
import { clamp, Spring } from './motion/spring';

type View = 'seen' | 'next' | 'new';
type Kind = 'all' | 'movie' | 'tv' | 'book';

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

const viewOf = (entry?: LibraryItem): View =>
  !entry ? 'new' : entry.status === 'watched' || entry.status === 'abandoned' ? 'seen' : 'next';

/** One shelf. The last thing you saw stands beside the first thing to see next. */
function shelfOf({ shelf, picks, picking, entryOf }: ShelfState, kind: Kind): Cover[] {
  if (!shelf) return [];
  const sections: Record<View, { media: MediaItem; library?: LibraryItem; taste?: TasteRead }[]> = {
    seen: [...shelf.seen].reverse(),
    next: shelf.next,
    new: picks?.items.filter(({ media }) => !entryOf(media.id)) ?? [],
  };
  const notes: Record<View, string> = {
    seen: 'Nothing seen yet',
    next: 'Room for one more',
    new: picking ? 'Asking around' : 'Nothing new tonight',
  };
  return VIEWS.flatMap((view, section): Cover[] => {
    const covers = sections[view].filter(({ media }) => kind === 'all' || media.type === kind);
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
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [tray, setTray] = useState<{ name: 'search' | 'settings'; open: boolean; byKey?: boolean } | null>(null);
  const [step, setStep] = useState<Step>('all');

  const flow = useRef<CoverFlowHandle>(null);
  const app = useRef<HTMLDivElement>(null);
  const tabs = useRef(new Map<View, HTMLElement>());
  const searchButton = useRef<HTMLButtonElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const taken = useRef(false);

  const { shelf } = state;
  const covers = useMemo(() => shelfOf(state, kind), [shelf, state.picks, state.picking, kind]);
  const front = covers[clamp(index, 0, Math.max(0, covers.length - 1))];
  const indexOf = (id: string) => covers.findIndex((cover) => cover.id === id);

  // It arrives rolling past the last few things seen, and stops at what is next.
  const at = useMemo(() => new Spring(0, 0.0005), []);
  const arrived = useRef(false);
  useLayoutEffect(() => {
    if (arrived.current || covers.length === 0) return;
    arrived.current = true;
    const next = covers.findIndex(({ view }) => view === 'next');
    at.jump(Math.max(0, next - ARRIVE_FROM));
    at.to(next, { response: 1.1 });
  }, [covers]);

  // While a title is open the shelf turns to it, so it always has somewhere to go back to.
  useEffect(() => {
    if (!opened) return;
    const place = indexOf(opened.media.id);
    if (place >= 0 && Math.round(at.target) !== place) at.to(place, { response: 0.4 });
  }, [opened, covers]);

  const goToView = (view: View) => {
    const inView = covers.flatMap((cover, i) => (cover.view === view ? [i] : []));
    const target = view === 'seen' ? inView[inView.length - 1] : inView[0];
    at.to(target, { response: 0.5 + Math.min(0.5, Math.abs(target - at.value) * 0.03) });
  };

  const open = (media: MediaItem, options: Partial<Opened> = {}) => {
    const from = options.from ?? flow.current?.rectOf(media.id);
    if (!from || opened) return;
    taken.current = false;
    setTray((current) => current && { ...current, open: false });
    setOpened({ media, ...options, from });
    if (options.writing && viewOf(state.entryOf(media.id)) !== 'seen') void state.save(media, { status: 'watched' });
  };

  const bump = (view: View) =>
    tabs.current.get(view)?.animate?.(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
      { duration: 380, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
    );
  const add = (item: MediaItem, from: DOMRect) => {
    fly(from, tabs.current.get('next')!.getBoundingClientRect(), item.posterUrl, () => bump('next'));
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
      const isTyping = target.closest('input, textarea, select, [role="slider"]');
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
      };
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
  const ticks = Math.min(MAX_TICKS, covers.length);
  const perTick = covers.length > 1 ? (covers.length - 1) / Math.max(1, ticks - 1) : 1;
  const scrub = useMemo(() => new Spring(0, 0.0005), []);
  useEffect(() => at.watch((position) => scrub.jump(position / perTick)), [at, perTick, scrub]);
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

  return (
    <div ref={app} className="app">
      <div className="room" inert={Boolean(opened)}>
        <header className="bar">
          <p className="wordmark">Subsume</p>
          <Tabs<View>
            label="Shelf"
            tabs={[
              { id: 'seen', label: 'Seen', count: shelf?.seen.length },
              { id: 'next', label: 'Next', count: shelf?.next.length },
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
              <CoverFlow
                covers={covers}
                at={at}
                away={opened?.media.id}
                onCentre={setIndex}
                onOpen={({ id, media }) => media && open(media, { taste: covers[indexOf(id)].taste })}
                handle={flow}
              />
              {front.media ? (
                <Caption
                  key={front.id}
                  cover={{ ...front, media: front.media }}
                  isTop={front.view === 'next' && covers[index - 1]?.view !== 'next'}
                  onAdd={() => {
                    const rect = flow.current?.rectOf(front.id);
                    if (rect) add(front.media!, rect);
                  }}
                  onSeen={() => open(front.media!, { taste: front.taste, writing: true })}
                  onDismiss={() => state.dismiss(front.media!)}
                />
              ) : (
                <Blank view={front.view} kind={kind} state={state} onSearch={() => toggle('search')} />
              )}
            </>
          )}
        </main>

        <footer className="floor">
          <div className="floor-side">
            {kinds.size > 1 || kind !== 'all' ? (
              <Tabs<Kind>
                label="Kind"
                tabs={(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'movie', label: 'Films' },
                    { id: 'tv', label: 'Series' },
                    { id: 'book', label: 'Books' },
                  ] as const
                ).filter(({ id }) => id === 'all' || id === kind || kinds.has(id))}
                current={kind}
                onPick={setKind}
                small
              />
            ) : null}
          </div>
          {covers.length > 3 && (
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
                at.to(phase === 'end' ? Math.round(position) : position, { response: phase === 'end' ? 0.35 : 0.16 });
              }}
              onStep={(value) => flow.current?.goTo(value - 1)}
              className="ruler--shelf"
            />
          )}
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

        {tray?.name === 'search' && (
          <Tray wide open={tray.open} atOnce={tray.byKey} label="Search and add" source={() => searchButton.current} onClose={() => setTray({ name: 'search', open: false })} onGone={() => setTray(null)}>
            <Search
              entryOf={state.entryOf}
              onAdd={add}
              onOpen={(item, from) => open(item, { from, taste: covers[indexOf(item.id)]?.taste })}
            />
          </Tray>
        )}
        {tray?.name === 'settings' && preferences && (
          <Tray open={tray.open} label="Settings" source={() => settingsButton.current} onClose={() => setTray({ name: 'settings', open: false })} onGone={() => setTray(null)}>
            <Settings step={step} onStep={setStep} preferences={preferences} onChange={changePreferences} sync={sync} samples={shelf?.samples ?? 0} />
          </Tray>
        )}
      </div>

      {opened && (
        <Detail
          key={opened.media.id}
          media={opened.media}
          entry={state.entryOf(opened.media.id)}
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
}

/** What is in front: its name, why it is there, and the one thing to do about it. */
function Caption({ cover, isTop, onAdd, onSeen, onDismiss }: CaptionProps) {
  const { media, library, taste, view } = cover;
  const words = wordsOf(library);
  const lead =
    view === 'seen'
      ? library?.contemplatedAt && `${library.status === 'abandoned' ? 'Given up on' : 'Finished'} ${whenOf(library.contemplatedAt)}`
      : library?.status === 'watching'
        ? 'You started this one. Pick up from there.'
        : isTop && 'Top of your shelf, and you have not seen it.';

  const numbers: [string, string][] = [
    ...(library?.userRating
      ? [['You', scoreText(library.userRating)] as [string, string]]
      : taste?.personal
        ? [['You, probably', scoreText(taste.score)] as [string, string]]
        : []),
    ...publicScores(media).slice(0, 3).map(({ name, shown }): [string, string] => [name, shown]),
  ];

  return (
    <section className="caption" aria-live="polite">
      <h1>{media.canonicalTitle}</h1>
      <p className="facts">{factsOf(media)}</p>
      <dl className="numbers">
        {numbers.map(([name, value]) => (
          <div key={name}>
            <dd>{value}</dd>
            <dt>{name}</dt>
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
        {lead && <span className="facts">{lead}</span>}
      </div>
    </section>
  );
}

const BLANKS: Record<View, { title: string; text: string }> = {
  seen: { title: 'You have not seen anything yet.', text: 'Not that you have told me, anyway.' },
  next: {
    title: 'Nothing up next.',
    text: 'Look something up, or rest on a title on any web page and add it from there.',
  },
  new: { title: 'Nothing new tonight.', text: 'Score a few things and look again.' },
};

/** What is said under a blank card. */
function Blank({ view, kind, state, onSearch }: { view: View; kind: Kind; state: ShelfState; onSearch: () => void }) {
  if (view === 'new' && state.picking) {
    return (
      <section className="caption" role="status">
        <h1>Asking around</h1>
        <p className="caption-why own-words">Looking for something good that you have not seen.</p>
        <span className="working" aria-hidden="true" />
      </section>
    );
  }
  const { title, text } = BLANKS[view];
  return (
    <section className="caption">
      <h1>{kind === 'all' ? title : 'None of those here.'}</h1>
      <p className="caption-why own-words">{(view === 'new' && state.picks?.problem) || text}</p>
      <div className="caption-do">
        <button type="button" className="btn btn--primary" onClick={view === 'new' ? state.refreshPicks : onSearch}>
          {view === 'new' ? 'Look again' : 'Find something'}
        </button>
      </div>
    </section>
  );
}
