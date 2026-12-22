import type { MediaItem } from '@/shared/types';
import { MediaCard } from './MediaCard';

const SHOWN_GENRES = 2;

interface RecommendationMediaCardProps {
  media: MediaItem;
  explanation: string;
  index?: number;
  onClick: () => void;
  onDismiss?: (workId: string) => void;
}

/** A pick made on this device, from what is already in the archive. */
export function RecommendationMediaCard({
  media,
  explanation,
  index,
  onClick,
  onDismiss,
}: RecommendationMediaCardProps) {
  return (
    <MediaCard
      media={media}
      details={
        media.genres.length > 0 && (
          <p className="media-card-meta">{media.genres.slice(0, SHOWN_GENRES).join(', ')}</p>
        )
      }
      note={explanation}
      index={index}
      className="recommendation-media-card"
      onOpen={onClick}
    >
      {onDismiss && (
        <button
          type="button"
          className="btn btn--text"
          onClick={() => onDismiss(media.id)}
          aria-label={`Dismiss ${media.canonicalTitle}`}
        >
          Dismiss
        </button>
      )}
    </MediaCard>
  );
}
