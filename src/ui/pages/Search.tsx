import { useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { MessageType, type MediaItem, type MediaType } from '@/shared/types';
import { DetailModal } from '../components/DetailModal';
import { EmptyState } from '../components/EmptyState';
import { AddToArchiveButton, MediaCard } from '../components/MediaCard';
import { ErrorNote, PageHeader } from '../components/Page';
import { useAddToArchive } from '../hooks/useAddToArchive';

const FORMATS: { value: MediaType | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'movie', label: 'Films' },
  { value: 'tv', label: 'Series' },
  { value: 'book', label: 'Books' },
];

const BOOK_LIMIT = 20;
/** Beside films and series, books are a second course. */
const BOOK_LIMIT_IN_ALL = 8;

async function searchBooks(query: string, limit: number): Promise<MediaItem[]> {
  const res = await sendMessage<unknown, { works: MediaItem[] }>(MessageType.SEARCH_WORKS, {
    query,
    medium: 'book',
    limit,
  });
  return res.data?.works ?? [];
}

async function searchScreen(query: string, type?: MediaType): Promise<MediaItem[]> {
  const res = await sendMessage<unknown, MediaItem[]>(MessageType.DISCOVERY_SEARCH, {
    query,
    type,
  });
  return res.data ?? [];
}

async function search(query: string, format: MediaType | ''): Promise<MediaItem[]> {
  if (format === 'book') return searchBooks(query, BOOK_LIMIT);
  if (format) return searchScreen(query, format);
  const [screen, books] = await Promise.all([
    searchScreen(query),
    // Films and series are still worth showing when Open Library is down.
    searchBooks(query, BOOK_LIMIT_IN_ALL).catch(() => []),
  ]);
  const seen = new Set(screen.map((m) => m.id));
  return [...screen, ...books.filter((b) => !seen.has(b.id))];
}

export function Search() {
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState<MediaType | ''>('');
  /** null until the first search finishes. */
  const [results, setResults] = useState<MediaItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const archive = useAddToArchive();

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setLoading(true);
    setSearchError(null);
    try {
      setResults(await search(trimmed, format));
    } catch (err) {
      console.error('[Subsume] Search failed:', err);
      setResults(null);
      setSearchError(err instanceof Error ? err.message : 'Search failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader title="Search">Find a film, series, or book to keep.</PageHeader>
      <ErrorNote>{searchError ?? archive.error}</ErrorNote>

      <form className="search-form" role="search" onSubmit={handleSubmit}>
        <input
          type="search"
          aria-label="Search films, series, and books"
          placeholder="Title, author, director, or cast"
          value={query}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <button type="submit" className="btn btn--primary" disabled={loading || !query.trim()}>
          {loading ? 'Searching…' : 'Search'}
        </button>
        <div className="segmented" role="group" aria-label="Format">
          {FORMATS.map((option) => (
            <button
              key={option.value}
              type="button"
              className="segment"
              aria-pressed={format === option.value}
              onClick={() => setFormat(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </form>

      {results?.length === 0 && !loading && (
        <EmptyState title="No titles found">
          <p>Try another spelling, a director’s name, or a different format.</p>
        </EmptyState>
      )}

      {results && results.length > 0 && (
        <div className="card-grid" aria-busy={loading}>
          {results.map((item, index) => (
            <MediaCard
              key={item.id}
              media={item}
              note={item.overview}
              index={index}
              onOpen={setSelected}
            >
              <AddToArchiveButton
                added={archive.addedIds.has(item.id)}
                adding={archive.addingId === item.id}
                onAdd={() => archive.add(item)}
              />
            </MediaCard>
          ))}
        </div>
      )}

      {selected && (
        <DetailModal
          media={selected}
          onClose={() => setSelected(null)}
          onAddToLibrary={() => archive.add(selected)}
        />
      )}
    </div>
  );
}
