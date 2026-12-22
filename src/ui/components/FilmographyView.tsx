import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import {
  CREATORS_LABEL,
  FILMS_TAB_LABEL,
  IN_ARCHIVE_LABEL,
  SERIES_TAB_LABEL,
} from '@/shared/productCopy';
import {
  MessageType,
  type LibraryItem,
  type LibraryStatus,
  type MediaItem,
  type PersonItem,
} from '@/shared/types';
import { roleLabel } from '../lib/people';
import { ConfirmButton } from './ConfirmButton';
import { DetailModal } from './DetailModal';
import { EmptyState } from './EmptyState';
import { ExpandableText } from './ExpandableText';
import { FilterTabs, type FilterOption } from './FilterTabs';
import { MediaCard } from './MediaCard';
import { Loading } from './Page';
import { Portrait } from './Portrait';
import { statusChipLabel } from './archive/constants';

type Filter = 'all' | 'movie' | 'tv' | 'library' | 'unwatched';
type Sort = 'year-desc' | 'year-asc' | 'rating' | 'title';

const FILTERS: FilterOption<Filter>[] = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: FILMS_TAB_LABEL },
  { id: 'tv', label: SERIES_TAB_LABEL },
  { id: 'library', label: IN_ARCHIVE_LABEL },
  { id: 'unwatched', label: 'Not finished' },
];

const SORTS: Record<Sort, string> = {
  'year-desc': 'Newest first',
  'year-asc': 'Oldest first',
  rating: 'Rating',
  title: 'Title',
};

const DAY_MS = 1000 * 60 * 60 * 24;
const RESYNC_AFTER_MS = 7 * DAY_MS;

const tmdbScore = (item: MediaItem) => item.ratings.find((r) => r.provider === 'tmdb')?.score ?? 0;

const ORDER: Record<Sort, (a: MediaItem, b: MediaItem) => number> = {
  'year-desc': (a, b) => (b.year ?? 0) - (a.year ?? 0),
  'year-asc': (a, b) => (a.year ?? 0) - (b.year ?? 0),
  rating: (a, b) => tmdbScore(b) - tmdbScore(a),
  title: (a, b) =>
    a.canonicalTitle.localeCompare(b.canonicalTitle, undefined, { sensitivity: 'base' }),
};

function syncedLabel(lastSyncedAt: number): string {
  if (lastSyncedAt === 0) return 'Updating…';
  const days = Math.floor((Date.now() - lastSyncedAt) / DAY_MS);
  if (days === 0) return 'Updated today';
  return days === 1 ? 'Updated yesterday' : `Updated ${days} days ago`;
}

export interface FilmographyProps {
  person: PersonItem;
  onBack: () => void;
  onUnfollow: () => void;
}

export function FilmographyView({ person: initialPerson, onBack, onUnfollow }: FilmographyProps) {
  const [filmography, setFilmography] = useState<MediaItem[]>([]);
  const [person, setPerson] = useState<PersonItem>(initialPerson);
  const [loading, setLoading] = useState(false);
  const [libraryMap, setLibraryMap] = useState<Record<string, LibraryItem>>({});
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);

  const [addingAll, setAddingAll] = useState(false);
  const [addedAll, setAddedAll] = useState(false);

  const [filter, setFilter] = useState<Filter>('all');
  const [sortBy, setSortBy] = useState<Sort>('year-desc');

  const loadFilmography = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sendMessage<{ personId: string }, { items: MediaItem[]; person: PersonItem }>(
        MessageType.GET_FILMOGRAPHY,
        { personId: initialPerson.id }
      );
      const libRes = await sendMessage<Record<string, unknown>, { library: LibraryItem; media: MediaItem }[]>(
        MessageType.GET_LIBRARY,
        {}
      );

      if (res.success && res.data) {
        setFilmography(res.data.items);
        setPerson(res.data.person || initialPerson);
      }
      if (libRes.success && libRes.data) {
        const map: Record<string, LibraryItem> = {};
        for (const item of libRes.data) {
          map[item.library.mediaId] = item.library;
        }
        setLibraryMap(map);
      }
    } catch (err) {
      console.error('[Subsume] Failed to load filmography details:', err);
    } finally {
      setLoading(false);
    }
  }, [initialPerson]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const handleMessage = (message: unknown) => {
      if (message && typeof message === 'object' && 'type' in message && (message as Record<string, unknown>).type === 'FILMMAKERS_UPDATED' && (message as Record<string, unknown>).personId === person.id) {
        loadFilmography();
      }
    };
    chrome.runtime.onMessage.addListener(handleMessage);
    return () => chrome.runtime.onMessage.removeListener(handleMessage);
  }, [person.id, loadFilmography]);

  useEffect(() => {
    loadFilmography();

    if (Date.now() - initialPerson.lastSyncedAt > RESYNC_AFTER_MS) {
      sendMessage<{ personId: string }, { synced: number }>(MessageType.SYNC_FILMOGRAPHY, {
        personId: initialPerson.id,
      }).then((res) => {
        if (res.success) {
          loadFilmography();
        }
      }).catch(() => {});
    }
  }, [initialPerson, loadFilmography]);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const syncRes = await sendMessage<{ personId: string }, { synced: number }>(
        MessageType.SYNC_FILMOGRAPHY,
        { personId: person.id }
      );
      if (syncRes.success) {
        await loadFilmography();
      }
    } catch (err) {
      console.error('[Subsume] Sync failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const notInLibraryCount = useMemo(() => {
    return filmography.filter((item) => !libraryMap[item.id]).length;
  }, [filmography, libraryMap]);

  const handleAddAll = async () => {
    const unadded = filmography.filter((item) => !libraryMap[item.id]);
    if (unadded.length === 0) return;
    setAddingAll(true);
    try {
      // Process sequentially to protect IndexedDB and Chrome message ports from flooding
      for (const item of unadded) {
        await sendMessage(MessageType.ADD_TO_LIST, {
          mediaItem: item,
          type: item.type,
        });
      }
      setAddedAll(true);
      await loadFilmography();
    } catch (err) {
      console.error('[Subsume] Failed to add all to watchlist:', err);
    } finally {
      setAddingAll(false);
    }
  };

  const shown = useMemo(() => {
    const keep = (item: MediaItem) => {
      if (filter === 'all') return true;
      if (filter === 'library') return Boolean(libraryMap[item.id]);
      if (filter === 'unwatched') return libraryMap[item.id]?.status !== 'watched';
      return item.type === filter;
    };
    return filmography.filter(keep).sort(ORDER[sortBy]);
  }, [filmography, filter, libraryMap, sortBy]);

  const handleUpdateStatus = async (mediaId: string, status: LibraryStatus) => {
    const res = await sendMessage(MessageType.UPDATE_STATUS, { mediaId, status });
    if (res.success) {
      setLibraryMap((prev) => ({
        ...prev,
        [mediaId]: { ...prev[mediaId], mediaId, status, updatedAt: Date.now(), addedAt: prev[mediaId]?.addedAt || Date.now() },
      }));
    }
  };

  const handleUpdateRating = async (mediaId: string, rating: number) => {
    const res = await sendMessage(MessageType.SET_USER_RATING, { mediaId, rating });
    if (res.success) {
      setLibraryMap((prev) => ({
        ...prev,
        [mediaId]: { ...prev[mediaId], userRating: rating },
      }));
    }
  };

  const handleUpdateTags = async (mediaId: string, tags: string[]) => {
    const res = await sendMessage(MessageType.SET_USER_TAGS, { mediaId, tags });
    if (res.success) {
      setLibraryMap((prev) => ({
        ...prev,
        [mediaId]: { ...prev[mediaId], userTags: tags },
      }));
    }
  };

  return (
    <div className="page-container">
      <div className="filmography-topbar">
        <button type="button" className="btn btn--text" onClick={onBack}>
          Back to {CREATORS_LABEL.toLowerCase()}
        </button>
        <ConfirmButton
          className="btn btn--text"
          label={`Unfollow ${person.name}`}
          onConfirm={() => {
            onUnfollow();
            onBack();
          }}
        >
          Unfollow
        </ConfirmButton>
      </div>

      <header className="filmography-header">
        <Portrait name={person.name} path={person.profileImageUrl} />
        <div>
          <h1 className="page-title">{person.name}</h1>
          <p className="facts">
            {roleLabel(person)}. {syncedLabel(person.lastSyncedAt)}.{' '}
            <button
              type="button"
              className="btn btn--text"
              disabled={loading}
              onClick={() => void handleRefresh()}
            >
              Update now
            </button>
          </p>
          {person.biography && <ExpandableText text={person.biography} />}
          {notInLibraryCount > 0 && (
            <button
              type="button"
              className="btn"
              disabled={addingAll || addedAll}
              onClick={() => void handleAddAll()}
            >
              {addingAll
                ? 'Adding…'
                : addedAll
                  ? 'All in archive'
                  : `Add all ${notInLibraryCount} to archive`}
            </button>
          )}
        </div>
      </header>

      <div className="filmography-filters">
        <FilterTabs
          look="chips"
          label="Filter titles"
          options={FILTERS}
          value={filter}
          onChange={setFilter}
        />
        <select
          aria-label="Sort titles"
          value={sortBy}
          onChange={(e) => setSortBy(e.currentTarget.value as Sort)}
        >
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {loading && shown.length === 0 && <Loading>Loading titles…</Loading>}

      {!loading && shown.length === 0 && (
        <EmptyState
          title="No titles here"
          actions={
            filter === 'all'
              ? []
              : [{ label: 'Show all', onClick: () => setFilter('all') }]
          }
        />
      )}

      <div className="card-grid">
        {shown.map((item, index) => {
          const kept = libraryMap[item.id];
          return (
            <MediaCard
              key={item.id}
              media={item}
              index={index}
              onOpen={setSelectedMedia}
              details={
                kept && (
                  <p className="media-card-creator">
                    {statusChipLabel(kept.status, item.type)}
                    {kept.status === 'watched' &&
                      kept.userRating &&
                      `, you gave it ${kept.userRating} / 10`}
                  </p>
                )
              }
            />
          );
        })}
      </div>

      {selectedMedia && (
        <DetailModal
          media={selectedMedia}
          libraryItem={libraryMap[selectedMedia.id]}
          onClose={() => setSelectedMedia(null)}
          onUpdateStatus={(status) => handleUpdateStatus(selectedMedia.id, status)}
          onUpdateRating={(rating) => handleUpdateRating(selectedMedia.id, rating)}
          onUpdateTags={(tags) => handleUpdateTags(selectedMedia.id, tags)}
          onAddToLibrary={async () => {
            await sendMessage(MessageType.ADD_TO_LIST, {
              mediaItem: selectedMedia,
              type: selectedMedia.type,
            });
            await loadFilmography();
          }}
        />
      )}
    </div>
  );
}
