import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { MessageType, type MediaItem } from '@/shared/types';
import { Icon } from './components/icons';
import { NoticeProvider } from './components/NoticeProvider';
import { Poster } from './components/Poster';
import { Search } from './components/Search';
import { usePreferences } from './hooks/usePreferences';
import { useShelf } from './hooks/useShelf';
import { titleFromTab } from './lib/titleFromTab';
import { factsOf } from './lib/voice';
import '../styles/fonts.css';
import '../shared/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/shelf.css';
import './styles/tray.css';
import './styles/popup.css';

/** Add something fast, or be told what to watch tonight. Everything else is on the shelf. */
function Popup() {
  const { shelf, entryOf, save } = useShelf(false);
  const [preferences] = usePreferences();
  const [guess, setGuess] = useState<string | null>(null);
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }).then(
      ([tab]) => setGuess(titleFromTab(tab?.title ?? '') ?? ''),
      () => setGuess(''),
    );
  }, []);

  const openShelf = async (media?: MediaItem) => {
    if (media && !entryOf(media.id)) await save(media);
    if (media) await sendMessage(MessageType.OPEN_TITLE, { mediaId: media.id });
    else await chrome.runtime.openOptionsPage();
    window.close();
  };
  const [next] = shelf?.next ?? [];

  if (guess === null || !preferences) return null;
  return (
    <>
      <header className="popup-bar">
        <p className="wordmark">Subsume</p>
        <button type="button" className="btn btn--small" onClick={() => void openShelf()}>
          Open the shelf
          <Icon name="next" size={16} />
        </button>
      </header>
      <Search initial={guess} entryOf={entryOf} onAdd={(media) => void save(media)} onOpen={(media) => void openShelf(media)} />
      {next && (
        <button type="button" className="tonight" onClick={() => void openShelf(next.media)}>
          <Poster media={next.media} eager />
          <span className="result-text">
            <span className="facts">Next on your shelf</span>
            <span className="tonight-title">{next.media.canonicalTitle}</span>
            <span className="facts">{factsOf(next.media)}</span>
            <span className="own-words">{next.taste.reason}</span>
          </span>
        </button>
      )}
    </>
  );
}

render(
  <NoticeProvider>
    <Popup />
  </NoticeProvider>,
  document.getElementById('app')!,
);
