import { useState } from 'preact/hooks';
import { EMOTION_KEYS, getEmotionalSpectrum, hasEmotionalData } from '@/shared/emotions';
import { INTENT_LABELS } from '@/shared/statusLabels';
import { truncateForExcerpt } from '@/shared/textTruncate';
import type { LibraryItem, LibraryStatus, MediaItem } from '@/shared/types';
import { ConfirmButton } from '../ConfirmButton';
import { MediaCard } from '../MediaCard';
import { RatingSlider } from '../RatingSlider';
import {
  getReflectionExcerpt,
  statusChipLabel,
  statusOptionsForMedium,
} from './constants';

export interface ArchiveCardProps {
  library: LibraryItem;
  media: MediaItem;
  index?: number;
  onSelect: () => void;
  onUpdateStatus: (mediaId: string, status: LibraryStatus) => void;
  onUpdateRating: (mediaId: string, rating: number) => void;
  onRemoveItem: (mediaId: string) => void;
}

/** A title you kept: what you wrote about it, and where you are with it. */
export function ArchiveCard({
  library,
  media,
  index,
  onSelect,
  onUpdateStatus,
  onUpdateRating,
  onRemoveItem,
}: ArchiveCardProps) {
  const [editing, setEditing] = useState(false);
  const { mediaId, status, userRating } = library;
  const title = media.canonicalTitle || 'Untitled';
  const statusLabel = statusChipLabel(status, media.type);
  const reflection = getReflectionExcerpt(library);

  return (
    <MediaCard
      media={media}
      index={index}
      className="archive-card"
      onOpen={onSelect}
      openLabel={`Open ${title}, ${statusLabel}`}
      details={
        <>
          {reflection && <p className="archive-card-quote">{truncateForExcerpt(reflection)}</p>}
          <p className="archive-card-status">
            <span className="status-chip" data-status={status} data-medium={media.type}>
              {statusLabel}
            </span>
            {library.sanctuaryIntent && <span>{INTENT_LABELS[library.sanctuaryIntent]}</span>}
          </p>
          {hasEmotionalData(library) && <MoodBar library={library} />}
        </>
      }
    >
      <button
        type="button"
        className="btn btn--text"
        aria-expanded={editing}
        aria-controls={`edit-${mediaId}`}
        aria-label={`Edit ${title}`}
        onClick={() => setEditing((open) => !open)}
      >
        {editing ? 'Done' : 'Edit'}
      </button>

      {editing && (
        <div className="archive-card-edit" id={`edit-${mediaId}`}>
          <select
            aria-label={`Status for ${title}`}
            value={status}
            onChange={(e) => onUpdateStatus(mediaId, e.currentTarget.value as LibraryStatus)}
          >
            {statusOptionsForMedium(media.type).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          {status === 'watched' && (
            <RatingSlider
              testId="spine-rating-slider"
              label={`Your rating for ${title}`}
              rating={userRating}
              onCommit={(rating) => onUpdateRating(mediaId, rating)}
            />
          )}

          <ConfirmButton
            className="btn btn--danger"
            label={`Remove ${title} from archive`}
            onConfirm={() => onRemoveItem(mediaId)}
          >
            Remove
          </ConfirmButton>
        </div>
      )}
    </MediaCard>
  );
}

/** The four moods as shares of one bar. */
export function MoodBar({ library }: { library: LibraryItem }) {
  const spectrum = getEmotionalSpectrum(library);
  return (
    <span className="mood-bar" data-testid="mood-bar" aria-hidden="true">
      {EMOTION_KEYS.map((key) => (
        <span key={key} data-emotion={key} style={{ flex: spectrum[key] }} />
      ))}
    </span>
  );
}
