import { useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import {
  POPUP_SEARCHING_PROMPT,
  POPUP_SEARCH_ARIA_LABEL,
  POPUP_SEARCH_PROMPT,
  mediumLabel,
} from '@/shared/productCopy';
import { MessageType, type MediaItem } from '@/shared/types';

const TYPING_PAUSE_MS = 350;
const MAX_RESULTS = 5;
const LIST_ID = 'popup-suggestions-list';

interface TitleSearchProps {
  /** What the open tab seems to be about. */
  initialQuery: string;
  onSelect: (media: MediaItem) => void;
}

export function TitleSearch({ initialQuery, onSelect }: TitleSearchProps) {
  const [query, setQuery] = useState(initialQuery);
  /** null while there is nothing to show. */
  const [results, setResults] = useState<MediaItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);

  useEffect(() => {
    setHighlighted(-1);
    if (!query.trim()) {
      setResults(null);
      return;
    }
    let current = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await sendMessage<unknown, MediaItem[]>(MessageType.DISCOVERY_SEARCH, {
          query,
        });
        if (current) setResults((res.data ?? []).slice(0, MAX_RESULTS));
      } catch (err) {
        console.error('[Subsume] Title search failed:', err);
        if (current) setResults([]);
      } finally {
        if (current) setSearching(false);
      }
    }, TYPING_PAUSE_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const count = results?.length ?? 0;
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!results || count === 0) return;
    if (e.key === 'ArrowDown') setHighlighted((i) => (i + 1) % count);
    else if (e.key === 'ArrowUp') setHighlighted((i) => (i <= 0 ? count - 1 : i - 1));
    else if (e.key === 'Enter' && results[highlighted]) onSelect(results[highlighted]);
    else return;
    e.preventDefault();
  };

  return (
    <div className="title-search">
      <input
        type="search"
        role="combobox"
        autoFocus
        autoComplete="off"
        placeholder={POPUP_SEARCH_PROMPT}
        aria-label={POPUP_SEARCH_ARIA_LABEL}
        aria-expanded={count > 0}
        aria-controls={LIST_ID}
        aria-autocomplete="list"
        aria-activedescendant={highlighted >= 0 ? `${LIST_ID}-${highlighted}` : undefined}
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
        onKeyDown={handleKeyDown}
      />
      <p className="facts" role="status">
        {searching ? POPUP_SEARCHING_PROMPT : results && count === 0 && 'Nothing found.'}
      </p>
      <ul id={LIST_ID} className="title-search-results" role="listbox">
        {results?.map((media, index) => (
          <li
            key={media.id}
            id={`${LIST_ID}-${index}`}
            role="option"
            aria-selected={highlighted === index}
            onClick={() => onSelect(media)}
            onMouseEnter={() => setHighlighted(index)}
          >
            <span>{media.canonicalTitle}</span>
            <span className="facts">
              {[mediumLabel(media.type), media.year].filter(Boolean).join(', ')}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
