import { render } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { sendMessage } from '../shared/messages';
import {
  POPUP_EMPTY_PITCH,
  POPUP_LOAD_SAMPLE_CTA,
  POPUP_OPEN_JOURNAL_CTA,
  POPUP_PRIMARY_CTA,
  POPUP_RECENT_ENTRIES_LABEL,
  POPUP_SEARCH_HEADER,
  POPUP_TAGLINE,
} from '../shared/productCopy';
import { applyCinemaAtmosphere, applyThemePreference, watchSystemTheme } from '../shared/theme';
import { MessageType, type MediaItem, type UserPreferences } from '../shared/types';
import { Icon } from './components/icons';
import { ErrorNote, Loading } from './components/Page';
import { PosterImage } from './components/PosterImage';
import { statusChipLabel } from './components/archive/constants';
import type { JoinedItem } from './components/archive/types';
import { ReflectionForm } from './components/popup/ReflectionForm';
import { TitleSearch } from './components/popup/TitleSearch';
import { titleFromTab } from './lib/titleFromTab';
import { formatUserError } from './utils/formatUserError';
import '../styles/fonts.css';
import '../shared/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/moods.css';
import './styles/people.css';
import './styles/popup.css';

const RECENT_SHOWN = 4;

function openJournal(page?: string) {
  void chrome.tabs.create({
    url: chrome.runtime.getURL(`ui/index.html${page ? `?page=${page}` : ''}`),
  });
}

function Popup() {
  const [view, setView] = useState<'overview' | 'save'>('overview');
  const [items, setItems] = useState<JoinedItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tabQuery, setTabQuery] = useState('');
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [savedTitle, setSavedTitle] = useState<string | null>(null);

  const loadArchive = useCallback(async () => {
    try {
      const res = await sendMessage<unknown, JoinedItem[]>(MessageType.GET_LIBRARY, {
        sortBy: 'addedAt',
      });
      setItems(res.data ?? []);
    } catch (err) {
      setError(`Your archive could not be opened: ${formatUserError(err)}`);
    }
  }, []);

  useEffect(() => {
    void loadArchive();
    sendMessage<{ revealKeys: boolean }, UserPreferences>(MessageType.GET_FULL_PREFERENCES, {
      revealKeys: false,
    })
      .then(({ data }) => {
        applyThemePreference(data?.theme ?? 'dark');
        watchSystemTheme(data?.theme ?? 'dark');
        applyCinemaAtmosphere(data?.cinemaAtmosphere ?? 'default');
      })
      .catch(() => applyThemePreference('system'));
    chrome.tabs
      .query({ active: true, currentWindow: true })
      .then(([tab]) => {
        const title = tab?.title && titleFromTab(tab.title);
        if (!title) return;
        setTabQuery(title);
        setView('save');
      })
      .catch(() => {});
  }, [loadArchive]);

  const showOverview = () => {
    setSelected(null);
    setTabQuery('');
    setView('overview');
  };

  return (
    <div className="popup">
      <header className="popup-header">
        {view === 'overview' ? (
          <h1 className="wordmark">Subsume</h1>
        ) : (
          <>
            <button
              type="button"
              className="btn btn--icon"
              aria-label="Back to overview"
              onClick={showOverview}
            >
              <Icon name="back" size={20} />
            </button>
            <h1 className="popup-heading">{POPUP_SEARCH_HEADER}</h1>
          </>
        )}
        <button
          type="button"
          className="btn btn--icon popup-settings"
          aria-label="Open settings"
          onClick={() => openJournal('settings')}
        >
          <Icon name="settings" size={20} />
        </button>
      </header>

      <ErrorNote>{error}</ErrorNote>

      {view === 'overview' && (
        <main className="popup-body">
          <p role="status">{savedTitle ? `Saved ${savedTitle}.` : POPUP_TAGLINE}</p>
          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() => {
              setSavedTitle(null);
              setView('save');
            }}
          >
            {POPUP_PRIMARY_CTA}
          </button>
          {!items && !error && <Loading>Opening your archive…</Loading>}
          {items?.length === 0 && <EmptyArchive onLoaded={loadArchive} />}
          {items && items.length > 0 && <Recent items={items} />}
          <button type="button" className="btn btn--block" onClick={() => openJournal()}>
            {POPUP_OPEN_JOURNAL_CTA}
          </button>
        </main>
      )}

      {view === 'save' && (
        <main className="popup-body">
          {selected ? (
            <ReflectionForm
              media={selected}
              kept={items?.find((item) => item.library.mediaId === selected.id)?.library}
              onChangeTitle={() => setSelected(null)}
              onSaved={() => {
                setSavedTitle(selected.canonicalTitle);
                showOverview();
                void loadArchive();
              }}
            />
          ) : (
            <TitleSearch key={tabQuery} initialQuery={tabQuery} onSelect={setSelected} />
          )}
        </main>
      )}
    </div>
  );
}

function Recent({ items }: { items: JoinedItem[] }) {
  const finished = items.filter((item) => item.library.status === 'watched').length;
  return (
    <section>
      <div className="popup-recent-header">
        <h2 className="popup-heading">{POPUP_RECENT_ENTRIES_LABEL}</h2>
        <p className="facts">
          {items.length} kept, {finished} finished
        </p>
      </div>
      <ul className="popup-recent">
        {items.slice(0, RECENT_SHOWN).map(({ library, media }) => (
          <li key={library.mediaId}>
            <button type="button" className="popup-title" onClick={() => openJournal('library')}>
              <span className="popup-poster">
                <PosterImage src={media.posterUrl} alt="" loading="lazy" fallback={null} />
              </span>
              <span className="person-text">
                <span className="person-name">{media.canonicalTitle}</span>
                <span className="facts">
                  {[statusChipLabel(library.status, media.type), media.year]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EmptyArchive({ onLoaded }: { onLoaded: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);

  const loadSamples = async () => {
    try {
      await sendMessage(MessageType.RESTORE_DEMO_LIBRARY, {});
      await onLoaded();
    } catch (err) {
      setError(`The samples could not be added: ${formatUserError(err)}`);
    }
  };

  return (
    <div>
      <p>{POPUP_EMPTY_PITCH}</p>
      <button type="button" className="btn btn--text" onClick={() => void loadSamples()}>
        {POPUP_LOAD_SAMPLE_CTA}
      </button>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<Popup />, root);
}
