import type { ComponentChildren } from 'preact';
import type { MediaItem } from '@/shared/types';
import { creatorLine } from '@/shared/creator';
import { mediumLabel, ADD_TO_ARCHIVE_LABEL, IN_ARCHIVE_LABEL } from '@/shared/productCopy';
import { yearOrUnknown, yearText } from '@/shared/year';
import { PosterImage } from './PosterImage';
import '../styles/media-card.css';

/** Cards past the sixth arrive together, so a long grid never feels slow. */
const LAST_STAGGERED_CARD = 5;

export function cardStagger(index = 0) {
  return { '--feed-index': Math.min(index, LAST_STAGGERED_CARD) } as Record<string, number>;
}

/** "Film", "1987", "IMDb 8.6": the facts under every title. */
export function MediaFacts({ media }: { media: MediaItem }) {
  const rating =
    media.ratings.find((r) => r.provider === 'imdb') ??
    media.ratings.find((r) => r.provider === 'tmdb');
  return (
    <p className="media-card-meta">
      <span>{mediumLabel(media.type)}</span>
      <span data-year-unknown={yearText(media.year) ? undefined : 'true'}>
        {yearOrUnknown(media.year)}
      </span>
      {rating && (
        <span>
          {rating.provider === 'imdb' ? 'IMDb' : 'TMDb'} {rating.score.toFixed(1)}
        </span>
      )}
    </p>
  );
}

export interface MediaCardProps {
  media: MediaItem;
  /** Why this title is here, or what it is about. */
  note?: string;
  onOpen?: (media: MediaItem) => void;
  /** Overrides "View details for …" */
  openLabel?: string;
  /** Position in the grid, for the entrance. */
  index?: number;
  className?: string;
  /** More about the title, inside the part that opens it. */
  details?: ComponentChildren;
  /** Controls, outside the part that opens it. */
  children?: ComponentChildren;
}

/** Every title in a grid, on every page. */
export function MediaCard({
  media,
  note,
  onOpen,
  openLabel,
  index,
  className = '',
  details,
  children,
}: MediaCardProps) {
  const title = media.canonicalTitle || 'Untitled';
  const creator = creatorLine(media);
  const content = (
    <>
      <div className="media-card-poster">
        <PosterImage
          src={media.posterUrl}
          alt=""
          loading="lazy"
          decoding="async"
          fallback={<span className="poster-placeholder">{title}</span>}
        />
      </div>
      <div className="media-card-body">
        <h3 className="media-card-title">{title}</h3>
        {creator && <p className="media-card-creator">{creator}</p>}
        <MediaFacts media={media} />
        {note && <p className="media-card-note">{note}</p>}
        {details}
      </div>
    </>
  );

  return (
    <article className={`media-card ${className}`.trim()} style={cardStagger(index)}>
      {onOpen ? (
        <button
          type="button"
          className="media-card-open"
          onClick={() => onOpen(media)}
          aria-label={openLabel ?? `View details for ${title}`}
        >
          {content}
        </button>
      ) : (
        content
      )}
      {children && <div className="media-card-actions">{children}</div>}
    </article>
  );
}

interface AddButtonProps {
  added: boolean;
  adding?: boolean;
  onAdd: () => void;
}

export function AddToArchiveButton({ added, adding = false, onAdd }: AddButtonProps) {
  return (
    <button type="button" className="btn btn--sm" disabled={added || adding} onClick={onAdd}>
      {adding ? 'Adding…' : added ? IN_ARCHIVE_LABEL : ADD_TO_ARCHIVE_LABEL}
    </button>
  );
}
