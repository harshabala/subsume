import { useMemo, useState } from 'preact/hooks';
import { TRY_AGAIN_LABEL } from '@/shared/productCopy';
import { DetailModal } from '../components/DetailModal';
import { EmptyState } from '../components/EmptyState';
import { ErrorNote, PageHeader } from '../components/Page';
import { ArchiveCard } from '../components/archive/ArchiveCard';
import { ArchiveFilters } from '../components/archive/ArchiveFilters';
import { NO_FILTERS, isFiltered, selectItems } from '../components/archive/filters';
import type { MediumFilter, SortOrder } from '../components/archive/types';
import { useArchive } from '../hooks/useArchive';
import { restoreDemoLibrary } from '../lib/ensureDemoLibrary';
import '../styles/archive.css';

const NOTHING_KEPT: Record<MediumFilter, string> = {
  all: 'Nothing inscribed yet',
  movie: 'No films inscribed yet',
  tv: 'No series inscribed yet',
  book: 'No books inscribed yet',
};

interface LibraryProps {
  onNavigate?: (page: 'search') => void;
}

export function Library({ onNavigate }: LibraryProps) {
  const [medium, setMedium] = useState<MediumFilter>('all');
  const [query, setQuery] = useState(NO_FILTERS);
  const [sort, setSort] = useState<SortOrder>('added');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const archive = useArchive(medium);
  const { items, hasMore } = archive;

  const shown = useMemo(() => selectItems(items, query, sort), [items, query, sort]);
  const tags = useMemo(
    () => [...new Set(items.flatMap((item) => item.library.userTags ?? []))],
    [items],
  );
  const selected = items.find((item) => item.library.mediaId === selectedId);
  const filtered = isFiltered(query);

  const loadSamples = async () => {
    setDemoLoading(true);
    const loaded = await archive.attemptChange('load the sample titles', restoreDemoLibrary);
    if (loaded) archive.reload();
    setDemoLoading(false);
  };

  return (
    <div className="page-container">
      <PageHeader title="Archive">Everything you have kept, on this device only.</PageHeader>
      <ErrorNote>{archive.error}</ErrorNote>

      <ArchiveFilters
        medium={medium}
        onMedium={setMedium}
        query={query}
        onQuery={(change) => setQuery((prev) => ({ ...prev, ...change }))}
        sort={sort}
        onSort={setSort}
        tags={tags}
      />

      {archive.status === 'loading' && (
        <div className="card-grid" role="status" aria-label="Loading archive">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="skeleton skeleton-card" />
          ))}
        </div>
      )}

      {archive.status === 'failed' && (
        <EmptyState
          title="Could not open the archive"
          actions={[{ label: TRY_AGAIN_LABEL, onClick: archive.reload }]}
        >
          <p>Your titles are still on this device. Reading them failed this time.</p>
        </EmptyState>
      )}

      {archive.status === 'ready' && items.length === 0 && (
        <EmptyState
          title={NOTHING_KEPT[medium]}
          actions={[
            ...(onNavigate
              ? [{ label: 'Search titles', onClick: () => onNavigate('search'), primary: true }]
              : []),
            {
              label: demoLoading ? 'Loading samples…' : 'Load sample titles',
              onClick: () => void loadSamples(),
              disabled: demoLoading,
            },
          ]}
        >
          <p>Search for a title that stayed with you, or choose Reflect on any title page you visit.</p>
        </EmptyState>
      )}

      {archive.status === 'ready' && items.length > 0 && (
        <>
          <div className="archive-summary">
            <p aria-live="polite">
              {filtered ? `${shown.length} of ${items.length}` : items.length}
              {items.length === 1 ? ' title' : ' titles'}
              {hasMore && (filtered ? ' loaded so far' : ' so far')}
            </p>
            {filtered && shown.length > 0 && (
              <button
                type="button"
                className="btn btn--text"
                onClick={() => setQuery(NO_FILTERS)}
              >
                Clear filters
              </button>
            )}
          </div>

          {shown.length === 0 ? (
            <EmptyState
              title="No titles match"
              actions={[{ label: 'Clear filters', onClick: () => setQuery(NO_FILTERS) }]}
            >
              {hasMore && <p>Only the titles loaded so far were checked.</p>}
            </EmptyState>
          ) : (
            <div className="card-grid">
              {shown.map(({ library, media }, index) => (
                <ArchiveCard
                  key={library.mediaId}
                  library={library}
                  media={media}
                  index={index}
                  onSelect={() => setSelectedId(library.mediaId)}
                  onUpdateStatus={archive.setStatus}
                  onUpdateRating={archive.setRating}
                  onRemoveItem={archive.remove}
                />
              ))}
            </div>
          )}

          {hasMore && (
            <button type="button" className="btn archive-more" onClick={() => void archive.loadMore()}>
              Load more
            </button>
          )}
        </>
      )}

      {selected && (
        <DetailModal
          media={selected.media}
          libraryItem={selected.library}
          onClose={() => setSelectedId(null)}
          onUpdateStatus={(status) => archive.setStatus(selected.library.mediaId, status)}
          onUpdateRating={(rating) => archive.setRating(selected.library.mediaId, rating)}
          onUpdateTags={(next) => archive.setTags(selected.library.mediaId, next)}
          onUpdateNotes={(...notes) => archive.setNotes(selected.library.mediaId, ...notes)}
        />
      )}
    </div>
  );
}
