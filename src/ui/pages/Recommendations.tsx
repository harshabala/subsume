import { useEffect, useMemo, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { TRY_AGAIN_LABEL } from '@/shared/productCopy';
import { MessageType, type MediaItem, type UserPreferences } from '@/shared/types';
import { Curator } from '../components/Curator';
import { DetailModal } from '../components/DetailModal';
import { EmptyState } from '../components/EmptyState';
import { ErrorNote, Loading, PageHeader } from '../components/Page';
import { RecommendationMediaCard } from '../components/RecommendationMediaCard';
import { useAddToArchive } from '../hooks/useAddToArchive';
import {
  filterShelves,
  loadRecommendationShelves,
  withoutTitle,
  type HydratedRecommendation,
  type RecommendationShelf,
} from '../lib/recommendations';
import '../styles/recommendations.css';

type MediumFilter = 'all' | 'screen' | 'books' | 'cross_medium';

const FILTERS: { id: MediumFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'screen', label: 'Screen' },
  { id: 'books', label: 'Books' },
  { id: 'cross_medium', label: 'Page to screen' },
];

function matchesMedium(rec: HydratedRecommendation, filter: MediumFilter): boolean {
  if (filter === 'all') return true;
  const crosses = rec.discoveryMode === 'cross_medium';
  if (filter === 'cross_medium') return crosses;
  return !crosses && (rec.media.type === 'book') === (filter === 'books');
}

interface RecommendationsProps {
  onOpenCuratorSettings?: () => void;
  onNavigate?: (page: 'search') => void;
}

export function Recommendations({ onOpenCuratorSettings, onNavigate }: RecommendationsProps) {
  const [shelves, setShelves] = useState<RecommendationShelf[]>([]);
  const [status, setStatus] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [filter, setFilter] = useState<MediumFilter>('all');
  const [crossMedium, setCrossMedium] = useState(false);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const archive = useAddToArchive();

  const load = async () => {
    setStatus('loading');
    try {
      setShelves(await loadRecommendationShelves());
      setStatus('ready');
    } catch (err) {
      console.error('[Subsume] Failed to get recommendations', err);
      setStatus('failed');
    }
  };

  useEffect(() => {
    void load();
    sendMessage<unknown, UserPreferences>(MessageType.GET_PREFERENCES, {})
      .then((res) => setCrossMedium(res.data?.crossMediumRecommendationsEnabled === true))
      .catch(() => {});
  }, []);

  const dismiss = async (workId: string) => {
    try {
      await sendMessage(MessageType.SUBMIT_RECOMMENDATION_FEEDBACK, { workId, action: 'dismiss' });
      setShelves((prev) => withoutTitle(prev, workId));
      return true;
    } catch (err) {
      console.error('[Subsume] Failed to dismiss recommendation', err);
      return false;
    }
  };

  const visible = useMemo(
    () => filterShelves(shelves, (rec) => matchesMedium(rec, filter)),
    [shelves, filter],
  );

  return (
    <div className="page-container">
      <PageHeader title="Recommendations">
        Picked on this device, from what you have kept and how you rated it.
      </PageHeader>
      <ErrorNote>{archive.error}</ErrorNote>

      {status === 'loading' && <Loading>Reading your archive…</Loading>}

      {status === 'failed' && (
        <EmptyState
          title="Could not load recommendations"
          actions={[{ label: TRY_AGAIN_LABEL, onClick: () => void load() }]}
        >
          <p>Your archive could not be read just now.</p>
        </EmptyState>
      )}

      {status === 'ready' && shelves.length === 0 && (
        <EmptyState
          title="Nothing to go on yet"
          actions={
            onNavigate && [
              { label: 'Search titles', onClick: () => onNavigate('search'), primary: true },
            ]
          }
        >
          <p>Keep a few titles, or mark some as watched or read, and picks will appear here.</p>
        </EmptyState>
      )}

      {status === 'ready' && shelves.length > 0 && (
        <>
          <div className="segmented page-filter" role="group" aria-label="Recommendation medium">
            {FILTERS.filter((f) => f.id !== 'cross_medium' || crossMedium).map((f) => (
              <button
                key={f.id}
                type="button"
                className="segment"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visible.length === 0 && (
            <EmptyState
              title="Nothing here yet"
              actions={[{ label: 'Show all', onClick: () => setFilter('all') }]}
            >
              <p>
                {filter === 'cross_medium'
                  ? 'These appear when a book in your archive has a film, or the other way round.'
                  : 'Try another filter, or keep more titles.'}
              </p>
            </EmptyState>
          )}

          <div className="shelves">
            {visible.map((shelf) => (
              <section key={shelf.seedTitle}>
                {shelf.seedTitle && (
                  <h2 className="section-title shelf-title">
                    Because you kept <cite>{shelf.seedTitle}</cite>
                  </h2>
                )}
                <div className="card-grid">
                  {shelf.recommendations.map((rec, index) => (
                    <RecommendationMediaCard
                      key={rec.media.id}
                      media={rec.media}
                      explanation={rec.explanation}
                      index={index}
                      onClick={() => setSelected(rec.media)}
                      onDismiss={(id) => void dismiss(id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <Curator
        addedIds={archive.addedIds}
        onAdd={archive.add}
        onOpen={setSelected}
        onDismiss={dismiss}
        onOpenSettings={onOpenCuratorSettings}
      />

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
