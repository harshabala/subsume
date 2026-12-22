import { useEffect, useRef, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { MessageType, type LibraryItem, type MediaItem } from '@/shared/types';
import { factsOf, scoreText } from '../lib/voice';
import { Swap } from '../motion/Swap';
import { Icon } from './icons';
import { Check, MagnifyingGlass, Plus } from './phosphor';
import { Poster } from './Poster';

interface SearchProps {
  entryOf: (mediaId: string) => LibraryItem | undefined;
  onOpen: (media: MediaItem, from: DOMRect) => void;
  onAdd: (media: MediaItem, from: DOMRect) => void;
  /** What to look for before anything is typed. */
  initial?: string;
}

const PAUSE = 260;

const stateOf = (entry: LibraryItem | undefined, { type }: MediaItem): string => {
  if (!entry) return 'Add';
  if (entry.userRating) return scoreText(entry.userRating);
  return { 'to-watch': 'On the shelf', watching: 'Started', watched: type === 'book' ? 'Read' : 'Seen', abandoned: 'Gave up' }[entry.status];
};

export function Search({ entryOf, onOpen, onAdd, initial = '' }: SearchProps) {
  const [query, setQuery] = useState(initial);
  const [found, setFound] = useState<{ query: string; items: MediaItem[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const wanted = query.trim();

  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (wanted.length < 2) {
      setFound(null);
      return;
    }
    let here = true;
    const timer = window.setTimeout(() => {
      sendMessage(MessageType.SEARCH, { query: wanted }).then(
        ({ data }) => {
          if (!here) return;
          setFailed(false);
          setFound({ query: wanted, items: data });
        },
        () => here && setFailed(true),
      );
    }, PAUSE);
    return () => {
      here = false;
      window.clearTimeout(timer);
    };
  }, [wanted]);

  const posterRect = (row: Element) => row.querySelector('.poster')!.getBoundingClientRect();
  const isLooking = wanted.length >= 2 && found?.query !== wanted && !failed;

  return (
    <search className="search">
      <form
        className="search-field"
        onSubmit={(event) => {
          event.preventDefault();
          const row = list.current?.firstElementChild;
          if (row && found?.items[0]) onOpen(found.items[0], posterRect(row));
        }}
      >
        <Icon of={MagnifyingGlass} size={18} />
        <input
          ref={input}
          type="text"
          value={query}
          placeholder="A film, a series, a book"
          aria-label="Search for a film, a series or a book"
          spellcheck={false}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
        {isLooking && <span className="working" role="status" aria-label="Looking" />}
      </form>
      {failed && <p className="search-note">That search did not go through. Check your connection.</p>}
      {found && found.items.length === 0 && !isLooking && (
        <p className="search-note">Nobody here has heard of “{found.query}”. Try the original title.</p>
      )}
      {found && found.items.length > 0 && (
        <ul ref={list} className="results">
          {found.items.map((media, i) => {
            const entry = entryOf(media.id);
            return (
              <li key={media.id} className="result" style={{ '--i': i }}>
                <button type="button" className="result-main" onClick={(event) => onOpen(media, posterRect(event.currentTarget))}>
                  <Poster media={media} eager />
                  <span className="result-text">
                    <span className="result-title">{media.canonicalTitle}</span>
                    <span className="facts">{factsOf(media)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn--small"
                  disabled={Boolean(entry)}
                  aria-label={entry ? `${media.canonicalTitle}: ${stateOf(entry, media)}` : `Add ${media.canonicalTitle}`}
                  onClick={(event) => onAdd(media, posterRect(event.currentTarget.parentElement!))}
                >
                  <Icon of={entry ? Check : Plus} size={16} />
                  <Swap on={stateOf(entry, media)}>{stateOf(entry, media)}</Swap>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </search>
  );
}
