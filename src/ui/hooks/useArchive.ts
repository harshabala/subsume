import { useCallback, useEffect, useState } from 'preact/hooks';
import type { EmotionalSpectrum } from '@/shared/emotions';
import { logger } from '@/shared/logger';
import { sendMessage } from '@/shared/messages';
import { MessageType, type LibraryItem, type LibraryStatus } from '@/shared/types';
import type { JoinedItem } from '@/shared/contract';
import type { MediumFilter } from '../components/archive/types';

const PAGE_SIZE = 40;

async function fetchPage(medium: MediumFilter, offset: number): Promise<JoinedItem[]> {
  const res = await sendMessage(MessageType.GET_LIBRARY_PAGE, {
    limit: PAGE_SIZE,
    offset,
    type: medium === 'all' ? undefined : medium,
  });
  return res.data ?? [];
}

const orUndefined = (text: string | undefined) => text?.trim() || undefined;

/** The archive, a page at a time, and every change that can be made to a title in it. */
export function useArchive(medium: MediumFilter) {
  const [items, setItems] = useState<JoinedItem[]>([]);
  const [status, setStatus] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setStatus('loading');
    fetchPage(medium, 0)
      .then((page) => {
        if (!current) return;
        setItems(page);
        setHasMore(page.length === PAGE_SIZE);
        setStatus('ready');
      })
      .catch((err) => {
        logger.error('Failed to load library page', err);
        if (current) setStatus('failed');
      });
    return () => {
      current = false;
    };
  }, [medium, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  /** Runs a change, and shows its reason if it fails. Resolves false on failure. */
  const attemptChange = async (what: string, change: () => Promise<unknown>): Promise<boolean> => {
    setError(null);
    try {
      await change();
      return true;
    } catch (err) {
      logger.error(`Failed to ${what}`, err);
      setError(err instanceof Error ? err.message : `Could not ${what}. Try again.`);
      return false;
    }
  };

  /** Stores a change, then mirrors it here so the list never waits on a reload. */
  const update = async (
    what: string,
    type: MessageType,
    payload: { mediaId: string } & Record<string, unknown>,
    patch: Partial<LibraryItem>,
  ) => {
    const saved = await attemptChange(what, () => sendMessage(type, payload));
    if (!saved) return;
    setItems((prev) =>
      prev.map((item) =>
        item.library.mediaId === payload.mediaId
          ? { ...item, library: { ...item.library, ...patch } }
          : item,
      ),
    );
  };

  return {
    items,
    status,
    hasMore,
    error,
    reload,
    attemptChange,

    loadMore: () =>
      attemptChange('load more titles', async () => {
        const page = await fetchPage(medium, items.length);
        setItems((prev) => [...prev, ...page]);
        setHasMore(page.length === PAGE_SIZE);
      }),

    setStatus: (mediaId: string, next: LibraryStatus) =>
      update('update status', MessageType.UPDATE_STATUS, { mediaId, status: next }, {
        status: next,
      }),

    setRating: (mediaId: string, rating: number) =>
      update('update rating', MessageType.SET_USER_RATING, { mediaId, rating }, {
        userRating: rating,
      }),

    setTags: (mediaId: string, tags: string[]) =>
      update('update tags', MessageType.SET_USER_TAGS, { mediaId, tags }, {
        userTags: tags,
      }),

    setNotes: (
      mediaId: string,
      notes: string,
      atmosphere?: string,
      lingeringThought?: string,
      emotions?: EmotionalSpectrum,
    ) => {
      const moods = {
        awe: emotions?.awe,
        melancholy: emotions?.melancholy,
        tension: emotions?.tension,
        warmth: emotions?.warmth,
      };
      return update(
        'update notes',
        MessageType.SET_USER_NOTES,
        {
          mediaId,
          notes,
          atmosphere: atmosphere || undefined,
          lingeringThought: lingeringThought || undefined,
          ...moods,
        },
        {
          notes: orUndefined(notes),
          atmosphere: orUndefined(atmosphere),
          lingeringThought: orUndefined(lingeringThought),
          ...moods,
        },
      );
    },

    remove: async (mediaId: string) => {
      const removed = await attemptChange('remove this title', () =>
        sendMessage(MessageType.REMOVE_FROM_LIBRARY, { mediaId }),
      );
      if (removed) setItems((prev) => prev.filter((i) => i.library.mediaId !== mediaId));
    },
  };
}
