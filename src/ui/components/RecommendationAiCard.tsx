import type { MediaItem, PersonalizedRecommendation } from '@/shared/types';
import { AddToArchiveButton, MediaCard } from './MediaCard';

/** The curator names titles, not library records; this gives one the shape the app uses. */
export function mediaFromRecommendation(rec: PersonalizedRecommendation): MediaItem {
  return {
    id: rec.tmdbId,
    canonicalTitle: rec.title,
    type: rec.type,
    year: rec.year,
    genres: [],
    ratings: rec.ratings,
    providers: [],
    posterUrl: rec.posterUrl || '',
  };
}

interface RecommendationAiCardProps {
  rec: PersonalizedRecommendation;
  /** Name the archive title this pick grew from. */
  showSeed: boolean;
  index?: number;
  isAdded: boolean;
  onOpen: (media: MediaItem) => void;
  onAdd: (media: MediaItem) => void;
  onDismiss: (workId: string) => void;
}

/** A pick made by the AI curator. Without a catalogue id it can be read but not opened or kept. */
export function RecommendationAiCard({
  rec,
  showSeed,
  index,
  isAdded,
  onOpen,
  onAdd,
  onDismiss,
}: RecommendationAiCardProps) {
  const media = mediaFromRecommendation(rec);
  const known = Boolean(rec.tmdbId);

  return (
    <MediaCard
      media={media}
      note={rec.reason}
      index={index}
      onOpen={known ? onOpen : undefined}
      details={
        showSeed && rec.seedTitle ? (
          <p className="media-card-creator">Because you kept {rec.seedTitle}</p>
        ) : null
      }
    >
      {known && (
        <>
          <AddToArchiveButton added={isAdded} onAdd={() => onAdd(media)} />
          <button
            type="button"
            className="btn btn--text"
            onClick={() => onDismiss(rec.tmdbId)}
            aria-label={`Dismiss ${rec.title}`}
          >
            Dismiss
          </button>
        </>
      )}
    </MediaCard>
  );
}
