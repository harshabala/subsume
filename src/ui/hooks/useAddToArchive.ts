import { useCallback, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { failedToAddToArchiveMessage } from '@/shared/productCopy';
import { MessageType, type MediaItem } from '@/shared/types';

/** Keeping a title, and knowing which ones were just kept. */
export function useAddToArchive() {
  const [addedIds, setAddedIds] = useState<ReadonlySet<string>>(new Set());
  const [addingId, setAddingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = useCallback(async (media: MediaItem) => {
    setAddingId(media.id);
    setError(null);
    try {
      await sendMessage(MessageType.ADD_TO_LIST, { mediaItem: media, type: media.type });
      setAddedIds((prev) => new Set(prev).add(media.id));
    } catch (err) {
      console.error('[Subsume] Failed to add to archive', err);
      setError(failedToAddToArchiveMessage(err instanceof Error ? err.message : undefined));
    } finally {
      setAddingId(null);
    }
  }, []);

  return { add, addedIds, addingId, error };
}
