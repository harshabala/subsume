import { useState } from 'preact/hooks';
import { incrementWeeklySelectionOpens } from '@/shared/activationMetrics';
import { creatorLine } from '@/shared/creator';
import { hasEmotionalData } from '@/shared/emotions';
import {
  DISCOVERY_FIRST_BANNER_BODY,
  DISCOVERY_FIRST_BANNER_TITLE,
  FIRST_GATE_PRACTICE_CTA,
  FIRST_GATE_SEARCH_CTA,
  LIVE_FEED_LABEL,
  TRY_AGAIN_LABEL,
  WEEKLY_SELECTION_LABEL,
} from '@/shared/productCopy';
import { truncateForExcerpt } from '@/shared/textTruncate';
import type { MediaItem } from '@/shared/types';
import { DetailModal } from '../components/DetailModal';
import { EmotionalWeatherChart } from '../components/EmotionalWeatherChart';
import { EmptyState } from '../components/EmptyState';
import { shouldShowDiscoveryFirstInscriptionBanner } from '../components/FirstInscriptionGate';
import { AddToArchiveButton, MediaCard, MediaFacts } from '../components/MediaCard';
import { useNotice } from '../components/NoticeProvider';
import { ErrorNote, PageHeader } from '../components/Page';
import { PlatformChips } from '../components/PlatformChips';
import { PosterImage } from '../components/PosterImage';
import { MoodBar } from '../components/archive/ArchiveCard';
import { getReflectionExcerpt } from '../components/archive/constants';
import type { JoinedItem } from '../components/archive/types';
import { useAddToArchive } from '../hooks/useAddToArchive';
import { mediaFromFeedItem, useDiscovery } from '../hooks/useDiscovery';
import { seedPracticeLibraryIfEmpty } from '../lib/ensureDemoLibrary';
import { formatUserError } from '../utils/formatUserError';
import '../styles/discovery.css';

const RECENT_COUNT = 6;
const FEED_COUNT = 8;

interface HomeProps {
  onNavigate: (page: 'recommendations' | 'search') => void;
  onOpenCapture?: (mediaId: string) => void;
}

export function Home({ onNavigate, onOpenCapture }: HomeProps) {
  const { showNotice } = useNotice();
  const discovery = useDiscovery();
  const archive = useAddToArchive();
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const { loading, library, picks, weekly, feed } = discovery;

  const byRecent = [...library].sort((a, b) => b.library.updatedAt - a.library.updatedAt);
  const reflected = byRecent.filter((item) => hasEmotionalData(item.library));
  const lead = reflected[0] ?? byRecent[0];
  const recent = reflected.filter((item) => item !== lead).slice(0, RECENT_COUNT);
  const firstRun = shouldShowDiscoveryFirstInscriptionBanner(
    discovery.prefs?.firstInscriptionComplete,
    library.length,
    loading,
  );

  const startPractice = async () => {
    try {
      const seeded = await seedPracticeLibraryIfEmpty();
      discovery.setLibrary(seeded);
      const first = seeded[0]?.library.mediaId;
      if (first && onOpenCapture) onOpenCapture(first);
      else onNavigate('search');
      // Seeding can also complete the first reflection.
      await discovery.loadPrefs();
    } catch {
      onNavigate('search');
    }
  };

  const refreshWeekly = async () => {
    try {
      await discovery.refreshWeekly();
    } catch (err) {
      showNotice(`Could not make a new selection: ${formatUserError(err)}`, 'error');
    }
  };

  const openWeekly = (media: MediaItem) => {
    void incrementWeeklySelectionOpens().catch(() => {});
    setSelected(media);
  };

  return (
    <div className="page-container">
      <PageHeader title="Discovery" />
      <ErrorNote>{archive.error}</ErrorNote>

      {loading && (
        <div className="card-grid" role="status" aria-label="Loading your archive">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton skeleton-card" />
          ))}
        </div>
      )}

      {firstRun && (
        <div data-testid="discovery-first-inscription">
          <EmptyState
            title={DISCOVERY_FIRST_BANNER_TITLE}
            actions={[
              { label: FIRST_GATE_SEARCH_CTA, onClick: () => onNavigate('search'), primary: true },
              { label: FIRST_GATE_PRACTICE_CTA, onClick: () => void startPractice() },
            ]}
          >
            <p>{DISCOVERY_FIRST_BANNER_BODY}</p>
          </EmptyState>
        </div>
      )}

      {!loading && (
        <div className="discovery">
          {lead && <Lead item={lead} onReflect={onOpenCapture} onOpen={setSelected} />}

          {recent.length > 0 && (
            <section aria-labelledby="recent-heading">
              <h2 id="recent-heading" className="section-title section-header">
                Recent reflections
              </h2>
              <div className="card-grid">
                {recent.map(({ library: entry, media }, index) => (
                  <MediaCard
                    key={media.id}
                    media={media}
                    index={index}
                    onOpen={setSelected}
                    details={<MoodBar library={entry} />}
                  />
                ))}
              </div>
            </section>
          )}

          {library.length > 0 && (
            <EmotionalWeatherChart items={library.map((item) => item.library)} />
          )}

          {picks.length > 0 && (
            <section aria-labelledby="picks-heading">
              <div className="section-header">
                <h2 id="picks-heading" className="section-title">
                  Picked for you
                </h2>
                <button
                  type="button"
                  className="btn btn--text"
                  onClick={() => onNavigate('recommendations')}
                >
                  All recommendations
                </button>
              </div>
              <div className="card-grid">
                {picks.map(({ media, explanation }, index) => (
                  <MediaCard
                    key={media.id}
                    media={media}
                    note={explanation}
                    index={index}
                    onOpen={setSelected}
                  />
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="weekly-heading" data-testid="weekly-selection-section">
            <div className="section-header">
              <div>
                <h2 id="weekly-heading" className="section-title">
                  {WEEKLY_SELECTION_LABEL}
                </h2>
                <p className="section-lead">
                  {weekly?.byModel
                    ? 'Chosen by your AI service.'
                    : 'Chosen on this device. Free, and no keys needed.'}
                </p>
              </div>
              <button
                type="button"
                className="btn"
                disabled={discovery.refreshingWeekly}
                onClick={() => void refreshWeekly()}
              >
                {discovery.refreshingWeekly
                  ? 'Choosing…'
                  : weekly
                    ? 'Choose again'
                    : 'Choose this week’s titles'}
              </button>
            </div>
            {weekly && (
              <div className="card-grid">
                {weekly.picks.map((pick, index) => (
                  <MediaCard
                    key={pick.mediaId}
                    media={{ ...pick.media, canonicalTitle: pick.title }}
                    note={noteFor(pick.media, library, pick.reason)}
                    index={index}
                    onOpen={pick.known ? openWeekly : undefined}
                    details={
                      <PlatformChips
                        availability={pick.platforms.map((platform) => ({ region: '', platform }))}
                        max={3}
                      />
                    }
                  >
                    {pick.known && (
                      <AddToArchiveButton
                        added={
                          archive.addedIds.has(pick.mediaId) ||
                          library.some((item) => item.media.id === pick.mediaId)
                        }
                        adding={archive.addingId === pick.mediaId}
                        onAdd={() => archive.add(pick.media)}
                      />
                    )}
                  </MediaCard>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="feed-heading">
            <div className="section-header">
              <div>
                <h2 id="feed-heading" className="section-title">
                  {LIVE_FEED_LABEL}
                </h2>
                <p className="section-lead">Trending on Trakt, and premieres from TVmaze.</p>
              </div>
            </div>
            {discovery.feedFailed ? (
              <EmptyState
                title="The feed is quiet"
                actions={[{ label: TRY_AGAIN_LABEL, onClick: () => void discovery.refreshFeed() }]}
              >
                <p>Trakt and TVmaze could not be reached.</p>
              </EmptyState>
            ) : (
              <div className="card-grid">
                {feed.slice(0, FEED_COUNT).map((item, index) => (
                  <MediaCard
                    key={item.id}
                    media={mediaFromFeedItem(item)}
                    note={item.reason}
                    index={index}
                    onOpen={setSelected}
                  />
                ))}
              </div>
            )}
          </section>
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

/** Your own words about a title say more than a reason to watch it. */
function noteFor(media: MediaItem, library: JoinedItem[], fallback: string): string {
  const kept = library.find((item) => item.media.id === media.id);
  const reflection = kept && getReflectionExcerpt(kept.library);
  return reflection ? truncateForExcerpt(reflection) : fallback;
}

interface LeadProps {
  item: JoinedItem;
  onOpen: (media: MediaItem) => void;
  onReflect?: (mediaId: string) => void;
}

/** The title you were last with, and what you said about it. */
function Lead({ item: { library, media }, onOpen, onReflect }: LeadProps) {
  const reflection = getReflectionExcerpt(library);
  return (
    <section className="lead" data-testid="discovery-lead" aria-label="Your latest title">
      <div className="media-card-poster">
        <PosterImage
          src={media.posterUrl}
          alt=""
          fallback={<span className="poster-placeholder">{media.canonicalTitle}</span>}
        />
      </div>
      <div className="lead-body">
        <h2 className="lead-title">{media.canonicalTitle}</h2>
        <p>{creatorLine(media)}</p>
        <MediaFacts media={media} />
        {reflection ? (
          <blockquote className="lead-quote">{truncateForExcerpt(reflection)}</blockquote>
        ) : (
          media.overview && <p className="lead-overview">{truncateForExcerpt(media.overview)}</p>
        )}
        <div className="lead-actions">
          {onReflect && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => onReflect(media.id)}
            >
              {reflection ? 'Reflect again' : 'Reflect'}
            </button>
          )}
          <button type="button" className="btn" onClick={() => onOpen(media)}>
            Details
          </button>
        </div>
      </div>
    </section>
  );
}
