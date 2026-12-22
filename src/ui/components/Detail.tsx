import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Reflection } from '@/shared/catalogTypes';
import { creditsOf, synopsisOf } from '@/shared/journal';
import { sendMessage } from '@/shared/messages';
import { publicScores } from '@/shared/scores';
import { MessageType, type EntryChange, type LibraryItem, type MediaItem, type TasteRead } from '@/shared/types';
import { mix, Spring } from '../motion/spring';
import { Swap } from '../motion/Swap';
import { factsOf, lengthOf, scoreText, verbs, verdict, whenOf, wordsOf } from '../lib/voice';
import { Entry, tickOf } from './Entry';
import { Icon } from './icons';
import { Poster } from './Poster';
import { World } from './World';

interface DetailProps {
  media: MediaItem;
  entry?: LibraryItem;
  taste?: TasteRead;
  /** Opens on the back, ready to write. */
  writing?: boolean;
  /** Where the poster comes from, and where it goes back to. */
  home: () => DOMRect;
  /** 0 is the shelf, 1 is this. Called on every frame in between. */
  onProgress: (t: number) => void;
  onSave: (change?: EntryChange) => Promise<boolean>;
  onRemove: () => void;
  onClosed: () => void;
}

const NO_SCORE = -8;
const isSeen = (entry?: LibraryItem) => entry?.status === 'watched' || entry?.status === 'abandoned';

export function Detail(props: DetailProps) {
  const { entry, taste, writing = false, home, onProgress, onSave, onRemove, onClosed } = props;
  const [media, setMedia] = useState(props.media);
  const [earlier, setEarlier] = useState<Reflection[]>([]);
  const [score, setScore] = useState<number | null>(entry?.userRating ?? null);
  const [turned, setTurned] = useState(writing || isSeen(entry));
  const [looking, setLooking] = useState(!props.media.enrichedAt);

  const box = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const flip = useRef<HTMLDivElement>(null);
  const open = useMemo(() => new Spring(0), []);
  const turn = useMemo(() => new Spring(0), []);
  const you = useMemo(() => new Spring(entry?.userRating ?? taste?.score ?? 5.5), []);
  const tick = useMemo(() => new Spring(entry?.userRating ? tickOf(entry.userRating) : NO_SCORE, 0.01), []);
  const start = useRef<DOMRect>();
  const closing = useRef(false);

  // The poster is laid out where it will rest, then drawn wherever it is on its way there.
  useLayoutEffect(() => {
    start.current = home();
    const element = card.current!;
    const stops = [
      open.watch((t) => {
        const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = element;
        const from = start.current!;
        const x = mix(from.left + from.width / 2 - (offsetLeft + offsetWidth / 2), 0, t);
        const y = mix(from.top + from.height / 2 - (offsetTop - box.current!.scrollTop + offsetHeight / 2), 0, t);
        element.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${mix(from.height / offsetHeight, 1, t)})`;
        box.current!.style.setProperty('--open', t.toFixed(4));
        onProgress(t);
      }),
      turn.watch((t) => {
        flip.current!.style.transform = `rotateY(${t * 180}deg)`;
      }),
    ];
    open.to(1, { response: 0.5, damping: 0.84 });
    if (turned) turn.to(1, { response: 0.7, damping: 0.86 });
    box.current!.focus({ preventScroll: true });
    return () => stops.forEach((stop) => stop());
  }, []);

  useEffect(() => {
    let here = true;
    sendMessage(MessageType.GET_TITLE, { media: props.media }, 60_000)
      .then(({ data }) => here && setMedia(data))
      .catch(() => {})
      .finally(() => here && setLooking(false));
    if (entry) {
      sendMessage(MessageType.GET_REFLECTIONS, { mediaId: media.id })
        .then(({ data }) => here && setEarlier(data.filter(({ body }) => body.trim() !== wordsOf(entry).trim())))
        .catch(() => {});
    }
    return () => {
      here = false;
    };
  }, []);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    // Blur first, so words still being typed are saved.
    if (box.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    start.current = home();
    turn.to(0, { response: 0.4 });
    open.to(0, { response: 0.42 }, onClosed);
  };
  const takeOff = () => {
    onRemove();
    close();
  };
  /** Caught on its way out, it comes back. */
  const reopen = () => {
    if (!closing.current) return;
    closing.current = false;
    open.to(1, { response: 0.45, damping: 0.84 });
    if (turned) turn.to(1);
  };

  const turnOver = (to = !turned) => {
    setTurned(to);
    turn.to(to ? 1 : 0, { response: 0.62, damping: 0.74 });
  };

  const onScore = (next: number, isFinal: boolean) => {
    if (next !== score) {
      setScore(next);
      tick.to(tickOf(next), { response: 0.26, damping: 0.62 });
      you.to(next, { response: 0.34, damping: 0.7 });
    }
    if (isFinal) void onSave({ rating: next });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const verb = verbs(media.type);
  const credits = creditsOf(media);
  const seen = isSeen(entry);
  const story = synopsisOf(media);
  const people: [string, string[] | undefined][] = [
    [media.type === 'tv' ? 'Created by' : 'Directed by', credits.directors],
    ['Written by', credits.writers],
    ['With', credits.cast?.slice(0, 5)],
    ['Shot by', credits.camera],
    ['Music by', credits.composers],
  ];
  const watchOn = [...new Set(media.streamingAvailability?.map(({ platform }) => platform))];
  const link = media.providers.find(({ url }) => url);
  const history = entry?.ratingHistory ?? [];

  return (
    <div
      ref={box}
      className="detail"
      role="dialog"
      aria-modal="true"
      aria-label={media.canonicalTitle}
      tabIndex={-1}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <button type="button" className="btn btn--icon detail-back" aria-label="Back to the shelf" onClick={close}>
        <Icon name="back" />
      </button>

      <div ref={card} className="card" onPointerDown={reopen}>
        <div ref={flip} className="card-flip">
          <div className="card-front" inert={turned}>
            <Poster media={media} eager />
            <button type="button" className="card-turn" onClick={() => turnOver(true)}>
              <Icon name="pen" size={16} />
              {seen ? 'What you wrote' : 'Write on the back'}
            </button>
          </div>
          <div className="card-back" inert={!turned}>
            <Entry media={media} entry={entry} score={score} tick={tick} onScore={onScore} onSave={onSave} />
            <button type="button" className="btn btn--icon card-return" aria-label="See the poster" onClick={() => turnOver(false)}>
              <Icon name="turn" size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="about">
        <header className="about-part">
          <h1>{media.canonicalTitle}</h1>
          <p className="facts">{[factsOf(media), lengthOf(media)].filter(Boolean).join(', ')}</p>
        </header>

        <div className="about-part actions">
          {!entry ? (
            <button type="button" className="btn btn--primary" onClick={() => void onSave()}>
              <Icon name="plus" size={18} />
              Put it on the shelf
            </button>
          ) : (
            !seen && (
              <button
                type="button"
                className="btn"
                aria-pressed={entry.status === 'watching'}
                onClick={() => void onSave({ status: entry.status === 'watching' ? 'to-watch' : 'watching' })}
              >
                <Icon name={entry.status === 'watching' ? 'check' : 'next'} size={18} />
                <Swap on={entry.status}>{entry.status === 'watching' ? verb.doing : `Start ${verb.doing.toLowerCase()}`}</Swap>
              </button>
            )
          )}
          {!seen && (
            <button
              type="button"
              className={entry ? 'btn btn--primary' : 'btn'}
              onClick={() => {
                turnOver(true);
                void onSave({ status: 'watched' });
              }}
            >
              {verb.done}
            </button>
          )}
          {seen && (
            <button type="button" className="btn" onClick={() => turnOver()}>
              <Icon name="turn" size={18} />
              <Swap on={turned ? 'back' : 'front'}>{turned ? 'See the poster' : 'See what you wrote'}</Swap>
            </button>
          )}
          {entry && (
            <button type="button" className="btn btn--quiet" onClick={takeOff}>
              Take it off
            </button>
          )}
        </div>

        {score === null && taste && (
          <p className="about-part own-words">
            {taste.reason}
            {taste.personal && ` My guess is you would give it ${scoreText(taste.score)}.`}
          </p>
        )}

        {publicScores(media).length > 0 && (
          <section className="about-part">
            <h2>{score === null ? 'What everyone else says' : 'You against everyone else'}</h2>
            <World media={media} you={you} hasScore={score !== null} hasGuess={taste?.personal ?? false} />
            {score !== null && <p className="facts">{verdict(score, media)}</p>}
          </section>
        )}

        {story && (
          <section className="about-part">
            <h2>{media.type === 'book' ? 'What it is about' : 'The story'}</h2>
            <p className="story">{story}</p>
          </section>
        )}

        <dl className="about-part credits">
          {people.map(([role, names]) =>
            names?.length ? (
              <div key={role}>
                <dt>{role}</dt>
                <dd>{names.join(', ')}</dd>
              </div>
            ) : null,
          )}
          {media.genres.length > 0 && (
            <div>
              <dt>Kind</dt>
              <dd>{media.genres.join(', ')}</dd>
            </div>
          )}
          {watchOn.length > 0 && (
            <div>
              <dt>{media.type === 'book' ? 'Read on' : 'Watch on'}</dt>
              <dd>{watchOn.join(', ')}</dd>
            </div>
          )}
        </dl>

        {(earlier.length > 0 || history.length > 1) && (
          <section className="about-part">
            <h2>Earlier</h2>
            {history.length > 1 && (
              <p className="facts">
                {history.map(({ rating, at }) => `${scoreText(rating)} ${whenOf(at)}`).join(', then ')}
              </p>
            )}
            {earlier.map(({ id, body, createdAt }) => (
              <blockquote key={id} className="own-words">
                {body}
                <footer className="facts">{whenOf(createdAt)}</footer>
              </blockquote>
            ))}
          </section>
        )}

        <footer className="about-part facts">
          {looking ? 'Looking up the rest.' : link && (
            <a href={link.url} target="_blank" rel="noreferrer">
              Look it up <Icon name="external" size={14} />
            </a>
          )}
        </footer>
      </div>
    </div>
  );
}
