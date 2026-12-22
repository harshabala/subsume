import { useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import {
  FILMS_TAB_LABEL,
  NOW_SHOWING_TITLE,
  SERIES_TAB_LABEL,
  TRY_AGAIN_LABEL,
  isTmdbKeyMissingError,
} from '@/shared/productCopy';
import { MessageType, type MediaItem } from '@/shared/types';
import { DetailModal } from '../components/DetailModal';
import { EmptyState } from '../components/EmptyState';
import { AddToArchiveButton, MediaCard } from '../components/MediaCard';
import { ErrorNote, Loading, PageHeader } from '../components/Page';
import { PlatformChips } from '../components/PlatformChips';
import { useAddToArchive } from '../hooks/useAddToArchive';

type ReleaseType = 'movie' | 'tv';

const TABS: { type: ReleaseType; label: string }[] = [
  { type: 'movie', label: FILMS_TAB_LABEL },
  { type: 'tv', label: SERIES_TAB_LABEL },
];

type Releases =
  | { status: 'loading' }
  | { status: 'needs-key' }
  | { status: 'failed' }
  | { status: 'ready'; items: MediaItem[] };

interface NewReleasesProps {
  onOpenSettings?: () => void;
}

export function NewReleases({ onOpenSettings }: NewReleasesProps) {
  const [type, setType] = useState<ReleaseType>('movie');
  const [releases, setReleases] = useState<Releases>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const archive = useAddToArchive();

  useEffect(() => {
    sendMessage(MessageType.CLEAR_NOTIFICATION_BADGE, {}).catch(() => {});
  }, []);

  useEffect(() => {
    let current = true;
    setReleases({ status: 'loading' });
    sendMessage<unknown, MediaItem[]>(MessageType.GET_LATEST_RELEASES, { type })
      .then((res): Releases => ({ status: 'ready', items: res.data ?? [] }))
      .catch((err): Releases => {
        if (isTmdbKeyMissingError(err)) return { status: 'needs-key' };
        console.error('[Subsume] Failed to load new releases', err);
        return { status: 'failed' };
      })
      .then((next) => {
        if (current) setReleases(next);
      });
    return () => {
      current = false;
    };
  }, [type, attempt]);

  return (
    <div className="page-container">
      <PageHeader title={NOW_SHOWING_TITLE}>New films and series, from TMDb.</PageHeader>
      <ErrorNote>{archive.error}</ErrorNote>

      <div className="segmented page-filter" role="group" aria-label="Release type">
        {TABS.map((tab) => (
          <button
            key={tab.type}
            type="button"
            className="segment"
            aria-pressed={type === tab.type}
            onClick={() => setType(tab.type)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {releases.status === 'loading' && <Loading>Loading releases…</Loading>}

      {releases.status === 'needs-key' && (
        <EmptyState
          title="Now Showing needs a TMDb key"
          actions={
            onOpenSettings && [{ label: 'Open Settings', onClick: onOpenSettings, primary: true }]
          }
        >
          <p>
            New releases come from TMDb. The key is free, and your journal works without one.
          </p>
        </EmptyState>
      )}

      {releases.status === 'failed' && (
        <EmptyState
          title="Could not load releases"
          actions={[{ label: TRY_AGAIN_LABEL, onClick: () => setAttempt((n) => n + 1) }]}
        >
          <p>Check your connection, or your TMDb key in Settings.</p>
        </EmptyState>
      )}

      {releases.status === 'ready' && releases.items.length === 0 && (
        <EmptyState title="Nothing new right now">
          <p>Check back in a day or two.</p>
        </EmptyState>
      )}

      {releases.status === 'ready' && releases.items.length > 0 && (
        <div className="card-grid">
          {releases.items.map((media, index) => (
            <MediaCard
              key={media.id}
              media={media}
              index={index}
              onOpen={setSelected}
              details={<PlatformChips availability={media.streamingAvailability} max={3} />}
            >
              <AddToArchiveButton
                added={archive.addedIds.has(media.id)}
                adding={archive.addingId === media.id}
                onAdd={() => archive.add(media)}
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
