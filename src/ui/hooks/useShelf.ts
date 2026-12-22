import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { MessageType, type EntryChange, type LibraryItem, type MediaItem, type Picks, type Shelf } from '@/shared/types';
import { useBroadcast } from './useBroadcast';
import { useNotice } from '../components/NoticeProvider';

export interface ShelfActions {
  /** Puts a title on the shelf, or changes what is written about one that is there. */
  save: (media: MediaItem, change?: EntryChange) => Promise<boolean>;
  remove: (media: MediaItem) => Promise<void>;
  dismiss: (media: MediaItem) => void;
  refreshPicks: () => void;
}

export interface ShelfState extends ShelfActions {
  shelf: Shelf | null;
  picks: Picks | null;
  picking: boolean;
  entryOf: (mediaId: string) => LibraryItem | undefined;
}

const SETTLE = 120;

export function useShelf(withPicks = true): ShelfState {
  const tell = useNotice();
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [picks, setPicks] = useState<Picks | null>(null);
  const [picking, setPicking] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data } = await sendMessage(MessageType.GET_SHELF, {});
      setShelf(data);
    } catch {
      tell({ message: 'The shelf did not load. Reload this page to try again.', isError: true });
    }
  }, [tell]);

  const loadPicks = useCallback(async (fresh = false) => {
    setPicking(true);
    try {
      const { data } = await sendMessage(MessageType.GET_PICKS, { fresh }, 90_000);
      setPicks(data);
    } catch {
      setPicks((old) => old ?? { items: [], from: 'taste', problem: 'New titles could not be reached.' });
    } finally {
      setPicking(false);
    }
  }, []);

  useEffect(() => {
    void load().then(() => (withPicks ? loadPicks() : undefined));
  }, [load, loadPicks, withPicks]);

  const timer = useRef<number>();
  useBroadcast('SHELF_CHANGED', () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(load, SETTLE);
  });

  const entries = useMemo(
    () => new Map([...(shelf?.next ?? []), ...(shelf?.seen ?? [])].map(({ library }) => [library.mediaId, library])),
    [shelf],
  );
  const known = useRef(entries);
  known.current = entries;

  const save = useCallback(
    async (media: MediaItem, change?: EntryChange) => {
      try {
        if (known.current.has(media.id)) {
          await sendMessage(MessageType.SAVE_ENTRY, { mediaId: media.id, change: change ?? {} });
        } else {
          await sendMessage(MessageType.KEEP, { media, change });
        }
        await load();
        return true;
      } catch {
        tell({ message: `${media.canonicalTitle} was not saved. Try again.`, isError: true });
        return false;
      }
    },
    [load, tell],
  );

  const remove = useCallback(
    async (media: MediaItem) => {
      const { data: removed } = await sendMessage(MessageType.REMOVE, { mediaId: media.id });
      await load();
      if (!removed) return;
      tell({
        message: `${media.canonicalTitle} is off the shelf.`,
        action: { label: 'Undo', run: () => void sendMessage(MessageType.PUT_BACK, removed).then(load) },
      });
    },
    [load, tell],
  );

  const dismiss = useCallback((media: MediaItem) => {
    setPicks((old) => old && { ...old, items: old.items.filter((pick) => pick.media.id !== media.id) });
    void sendMessage(MessageType.DISMISS_PICK, { mediaId: media.id });
  }, []);

  return {
    shelf,
    picks,
    picking,
    save,
    remove,
    dismiss,
    refreshPicks: useCallback(() => void loadPicks(true), [loadPicks]),
    entryOf: useCallback((mediaId) => entries.get(mediaId), [entries]),
  };
}
