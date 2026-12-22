import type { MessageHandlers } from '@/shared/contract';
import { MessageType } from '@/shared/types';
import { broadcast } from '../broadcast';
import { getMediaItem } from '../storage';
import { enrich, enrichStored, searchEverywhere } from '../lookup';
import { dismissPick, getPicks, getShelf } from '../shelf';

export const shelfHandlers = {
  [MessageType.GET_SHELF]: () => getShelf(),
  [MessageType.GET_PICKS]: ({ fresh }) => getPicks(fresh),
  [MessageType.DISMISS_PICK]: async ({ mediaId }) => {
    await dismissPick(mediaId);
    return { done: true };
  },
  [MessageType.GET_TITLE]: async ({ media }) => {
    const before = await getMediaItem(media.id);
    const kept = before && (await enrichStored(media.id));
    if (!kept) return enrich(media);
    if (kept.enrichedAt !== before.enrichedAt) broadcast({ type: 'SHELF_CHANGED' });
    return kept;
  },
  [MessageType.SEARCH]: ({ query }) => searchEverywhere(query),
} satisfies Partial<MessageHandlers>;
