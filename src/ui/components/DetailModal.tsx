import { useRef, useState } from 'preact/hooks';
import { creatorLine } from '@/shared/creator';
import type { EmotionalSpectrum } from '@/shared/emotions';
import { sendMessage } from '@/shared/messages';
import { MessageType, type LibraryItem, type LibraryStatus, type MediaItem } from '@/shared/types';
import { mediumLabel } from '@/shared/productCopy';
import { yearOrUnknown } from '@/shared/year';
import { formatUserError } from '../utils/formatUserError';
import { formatDate } from '../lib/formatDate';
import { Dialog } from './Dialog';
import { ExperienceHistory } from './ExperienceHistory';
import { Icon } from './icons';
import { ErrorNote } from './Page';
import { PlatformChips } from './PlatformChips';
import { PosterImage } from './PosterImage';
import { RatingSlider } from './RatingSlider';
import { ReflectionTimeline } from './ReflectionTimeline';
import { statusOptionsForMedium } from './archive/constants';
import { Editions } from './detail/Editions';
import { ReadingProgress } from './detail/ReadingProgress';
import { ReflectionFields } from './detail/ReflectionFields';
import { RelatedWorks } from './detail/RelatedWorks';
import { Tags } from './detail/Tags';
import '../styles/forms.css';
import '../styles/media-card.css';
import '../styles/detail.css';

interface DetailModalProps {
  media: MediaItem;
  /** Missing when the title is not in the archive yet. */
  libraryItem?: LibraryItem;
  onClose: () => void;
  onUpdateStatus?: (status: LibraryStatus) => void;
  onUpdateRating?: (rating: number) => void;
  onUpdateTags?: (tags: string[]) => void;
  onUpdateNotes?: (
    notes: string,
    atmosphere?: string,
    lingeringThought?: string,
    emotions?: EmotionalSpectrum,
  ) => void;
  onAddToLibrary?: () => void;
}

/** Everything about one title: what it is, then what it was to you. */
export function DetailModal({
  media,
  libraryItem,
  onClose,
  onUpdateStatus,
  onUpdateRating,
  onUpdateTags,
  onUpdateNotes,
  onAddToLibrary,
}: DetailModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [preferredEditionId, setPreferredEditionId] = useState(
    libraryItem?.preferredEditionId ?? media.preferredEditionId ?? '',
  );
  const isBook = media.type === 'book';
  const titleId = `detail-title-${media.id}`;

  return (
    <Dialog dialogRef={dialogRef} labelledBy={titleId} onClose={onClose} className="detail">
      <button
        type="button"
        className="btn btn--icon dialog-close"
        aria-label="Close details"
        onClick={() => dialogRef.current?.close()}
      >
        <Icon name="close" size={20} />
      </button>

      <div className="detail-poster">
        <PosterImage
          src={media.posterUrl}
          alt=""
          fallback={<span className="poster-placeholder">{media.canonicalTitle}</span>}
        />
      </div>

      <div className="detail-body">
        <header>
          <h2 id={titleId} className="detail-title">
            {media.canonicalTitle}
          </h2>
          {creatorLine(media) && <p className="detail-creator">{creatorLine(media)}</p>}
          <Facts media={media} />
        </header>

        {media.overview && <p className="detail-overview">{media.overview}</p>}

        {!libraryItem && (
          <button type="button" className="btn btn--primary" onClick={onAddToLibrary}>
            Add to archive
          </button>
        )}

        {libraryItem && (
          <>
            <Standing
              media={media}
              libraryItem={libraryItem}
              editionId={preferredEditionId}
              onUpdateStatus={onUpdateStatus}
              onUpdateRating={onUpdateRating}
            />
            <ReflectionFields
              library={libraryItem}
              onSave={(draft) =>
                onUpdateNotes?.(
                  draft.notes,
                  draft.atmosphere,
                  draft.lingeringThought,
                  draft.emotions,
                )
              }
            />
            <ReflectionTimeline
              workId={media.id}
              medium={media.type}
              showAbandonPrompts={libraryItem.status === 'abandoned'}
            />
            <Tags
              id={`detail-tags-${media.id}`}
              tags={libraryItem.userTags ?? []}
              suggest={!isBook}
              onChange={(tags) => onUpdateTags?.(tags)}
            />
            {isBook && (
              <Editions
                workId={media.id}
                preferredId={preferredEditionId}
                onPrefer={setPreferredEditionId}
              />
            )}
          </>
        )}

        {media.streamingAvailability && media.streamingAvailability.length > 0 && (
          <section className="detail-section">
            <h3>{isBook ? 'Where to find it' : 'Where to watch'}</h3>
            <PlatformChips availability={media.streamingAvailability} />
          </section>
        )}

        <RelatedWorks media={media} />

        {media.providers.length > 0 && (
          <section className="detail-section">
            <h3>Elsewhere</h3>
            <p className="detail-links">
              {media.providers.map(({ provider, url }) => (
                <a key={provider} href={url} target="_blank" rel="noopener noreferrer">
                  {PROVIDER_NAMES[provider] ?? provider}
                </a>
              ))}
            </p>
          </section>
        )}
      </div>
    </Dialog>
  );
}

const PROVIDER_NAMES: Record<string, string> = {
  tmdb: 'TMDb',
  imdb: 'IMDb',
  rt: 'Rotten Tomatoes',
  openlibrary: 'Open Library',
  wikidata: 'Wikidata',
};

function Facts({ media }: { media: MediaItem }) {
  const score = (provider: string) => media.ratings.find((r) => r.provider === provider)?.score;
  const tmdb = score('tmdb');
  const imdb = score('imdb');
  const rottenTomatoes = score('rt');
  return (
    <p className="media-card-meta">
      <span>{mediumLabel(media.type)}</span>
      <span>{yearOrUnknown(media.year)}</span>
      {media.runtimeMinutes ? (
        <span className="detail-runtime">{media.runtimeMinutes} min</span>
      ) : null}
      {media.type === 'book' && media.pageCount ? (
        <span className="detail-pages">{media.pageCount} pages</span>
      ) : null}
      {media.genres.length > 0 && <span>{media.genres.join(', ')}</span>}
      {tmdb !== undefined && <span>TMDb {tmdb.toFixed(1)}</span>}
      {imdb !== undefined && <span>IMDb {imdb}</span>}
      {rottenTomatoes !== undefined && <span>Rotten Tomatoes {rottenTomatoes}%</span>}
    </p>
  );
}

interface StandingProps extends Pick<DetailModalProps, 'onUpdateStatus' | 'onUpdateRating'> {
  media: MediaItem;
  libraryItem: LibraryItem;
  editionId: string;
}

/** Where you are with it, what you gave it, and how often you have been back. */
function Standing({
  media,
  libraryItem,
  editionId,
  onUpdateStatus,
  onUpdateRating,
}: StandingProps) {
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passes, setPasses] = useState(0);
  const isBook = media.type === 'book';
  const finished = libraryItem.status === 'watched';
  const ratings = libraryItem.ratingHistory ?? [];
  const ratingId = `detail-rating-${media.id}`;

  const startAgain = async () => {
    setStarting(true);
    setError(null);
    try {
      await sendMessage(MessageType.CREATE_EXPERIENCE, {
        workId: media.id,
        kind: isBook ? 'read' : 'watch',
        status: 'in_progress',
        editionId: editionId || undefined,
      });
      onUpdateStatus?.('watching');
      setPasses((n) => n + 1);
    } catch (err) {
      setError(formatUserError(err));
    } finally {
      setStarting(false);
    }
  };

  return (
    <section className="detail-standing">
      <label className="field">
        Status
        <select
          value={libraryItem.status}
          onChange={(e) => onUpdateStatus?.(e.currentTarget.value as LibraryStatus)}
        >
          {statusOptionsForMedium(media.type).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      {isBook && <ReadingProgress workId={media.id} pageCount={media.pageCount} />}

      {finished && (
        <div className="field">
          <label for={ratingId}>Your rating</label>
          <RatingSlider
            id={ratingId}
            testId="detail-rating-slider"
            rating={libraryItem.userRating}
            onCommit={(rating) => onUpdateRating?.(rating)}
          />
          {ratings.length > 1 && (
            <p className="field-hint" data-testid="rating-history">
              Before:{' '}
              {ratings
                .slice(0, -1)
                .map((entry) => `${entry.rating} on ${formatDate(entry.at)}`)
                .join(', ')}
            </p>
          )}
        </div>
      )}

      {finished && (
        <button
          type="button"
          className="btn"
          data-testid="again-action"
          disabled={starting}
          onClick={() => void startAgain()}
        >
          {isBook ? 'Read again' : 'Watch again'}
        </button>
      )}
      <ErrorNote>{error}</ErrorNote>
      <ExperienceHistory workId={media.id} medium={media.type} refreshKey={passes} />
    </section>
  );
}
