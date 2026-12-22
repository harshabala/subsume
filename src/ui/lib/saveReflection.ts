import { DEFAULT_EMOTIONS, EMOTION_KEYS, type EmotionalSpectrum } from '@/shared/emotions';
import { sendMessage } from '@/shared/messages';
import {
  MessageType,
  type AddToListRequest,
  type LibraryStatus,
  type MediaItem,
  type SanctuaryIntent,
  type SetUserNotesRequest,
  type SetUserRatingRequest,
  type UpdateStatusRequest,
} from '@/shared/types';

const STATUS_FOR_INTENT: Record<SanctuaryIntent, LibraryStatus> = {
  keep_memory: 'watched',
  revisit_this_month: 'watching',
  wishlist: 'to-watch',
};

export interface NewReflection {
  recall: string;
  intent: SanctuaryIntent;
  emotions: EmotionalSpectrum;
  atmosphere?: string;
  lingeringThought?: string;
  /** Leave out, or 0, for no rating. */
  rating?: number;
  /** The popup keeps the words as notes as well, where it reads them back from. */
  notes?: string;
}

/** Puts a title in the archive with everything said about it. */
export async function saveReflection(media: MediaItem, reflection: NewReflection): Promise<void> {
  const mediaId = media.id;
  const { emotions, rating } = reflection;
  const recall = reflection.recall.trim();
  const atmosphere = reflection.atmosphere?.trim();
  const lingeringThought = reflection.lingeringThought?.trim();
  const movedAMood = EMOTION_KEYS.some((key) => emotions[key] !== DEFAULT_EMOTIONS[key]);

  await sendMessage<AddToListRequest, unknown>(MessageType.ADD_TO_LIST, {
    mediaItem: media,
    type: media.type,
  });
  await sendMessage<UpdateStatusRequest, unknown>(MessageType.UPDATE_STATUS, {
    mediaId,
    status: STATUS_FOR_INTENT[reflection.intent],
  });
  if (recall || atmosphere || lingeringThought || movedAMood) {
    await sendMessage<SetUserNotesRequest, unknown>(MessageType.SET_USER_NOTES, {
      mediaId,
      notes: reflection.notes?.trim() ?? '',
      emotionalRecall: recall || undefined,
      atmosphere: atmosphere || undefined,
      lingeringThought: lingeringThought || undefined,
      ...emotions,
    });
  }
  if (rating) {
    await sendMessage<SetUserRatingRequest, unknown>(MessageType.SET_USER_RATING, {
      mediaId,
      rating,
    });
  }
}
