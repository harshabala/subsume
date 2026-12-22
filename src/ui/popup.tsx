import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { MessageType, type EntryChange, type MediaItem } from '@/shared/types';
import { CoverFlow, type CoverFlowHandle, type FlowCover } from './components/CoverFlow';
import { Icon } from './components/icons';
import { CaretRight } from './components/phosphor';
import { NoticeProvider } from './components/NoticeProvider';
import { Search } from './components/Search';
import { usePreferences } from './hooks/usePreferences';
import { useShelf } from './hooks/useShelf';
import { titleFromTab } from './lib/titleFromTab';
import { factsOf, verbs } from './lib/voice';
import { Spring } from './motion/spring';
import '../styles/fonts.css';
import '../shared/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/shelf.css';
import './styles/tray.css';
import './styles/popup.css';

const ON_STAGE = 12;
const ARRIVE_FROM = 3;

/** Add something fast, or turn through what to watch tonight. Everything else is on the shelf. */
function Popup() {
  const { shelf, entryOf, save } = useShelf(false);
  const [preferences] = usePreferences();
  const [guess, setGuess] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const flow = useRef<CoverFlowHandle>(null);
  const at = useMemo(() => new Spring(ARRIVE_FROM, 0.0005), []);
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }).then(
      ([tab]) => setGuess(titleFromTab(tab?.title ?? '') ?? ''),
      () => setGuess(''),
    );
  }, []);

  const next = useMemo(() => shelf?.next.slice(0, ON_STAGE) ?? [], [shelf]);
  const covers = useMemo(
    (): FlowCover[] =>
      next.length > 0
        ? next.map(({ media }) => ({ id: media.id, section: 0, media }))
        : [{ id: 'blank', section: 0, note: 'Room for one more' }],
    [next],
  );
  const front = next[Math.min(index, next.length - 1)];

  const isReady = guess !== null && Boolean(preferences) && shelf !== null;
  useEffect(() => {
    if (!isReady) return;
    at.jump(Math.min(ARRIVE_FROM, covers.length - 1));
    at.to(0, { response: 0.8 });
  }, [isReady]);

  const openShelf = async (media?: MediaItem, change?: EntryChange) => {
    if (media && (change || !entryOf(media.id)) && !(await save(media, change))) return;
    if (media) await sendMessage(MessageType.OPEN_TITLE, { mediaId: media.id });
    else await chrome.runtime.openOptionsPage();
    window.close();
  };

  // The search has the cursor, so the arrows turn the covers only while nothing is typed.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { target } = event;
      if (target instanceof HTMLInputElement ? target.value : target instanceof HTMLButtonElement && event.key === 'Enter') return;
      const go: Record<string, () => void> = {
        ArrowRight: () => flow.current?.step(1),
        ArrowLeft: () => flow.current?.step(-1),
        Enter: () => front && void openShelf(front.media),
      };
      if (!go[event.key]) return;
      event.preventDefault();
      go[event.key]();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  if (!isReady) return null;
  return (
    <>
      <header className="popup-bar">
        <p className="wordmark">Subsume</p>
        <button type="button" className="btn btn--quiet btn--small" onClick={() => void openShelf()}>
          Open the shelf
          <Icon of={CaretRight} size={16} />
        </button>
      </header>
      <Search initial={guess} entryOf={entryOf} onAdd={(media) => void save(media)} onOpen={(media) => void openShelf(media)} />
      <main className="stage">
        <CoverFlow
          covers={covers}
          at={at}
          onCentre={setIndex}
          onOpen={({ media }) => media && void openShelf(media)}
          handle={flow}
        />
        {front ? (
          <section key={front.media.id} className="caption" aria-live="polite">
            <h1>{front.media.canonicalTitle}</h1>
            <p className="facts">{factsOf(front.media)}</p>
            <p className="caption-why own-words">{front.taste.reason}</p>
            <div className="caption-do">
              <button type="button" className="btn btn--small" onClick={() => void openShelf(front.media, { status: 'watched' })}>
                {verbs(front.media.type).done}
              </button>
            </div>
          </section>
        ) : (
          <section className="caption">
            <h1>Nothing up next.</h1>
            <p className="caption-why own-words">Look something up, or rest on a title on any web page.</p>
          </section>
        )}
      </main>
    </>
  );
}

render(
  <NoticeProvider>
    <Popup />
  </NoticeProvider>,
  document.getElementById('app')!,
);
