/**
 * How Subsume talks: like the person at the ticket window who has seen everything twice. Short,
 * dry, on your side, never selling. Plain words, no exclamation marks.
 */
import { makerOf } from '@/shared/journal';
import { crowdScore } from '@/shared/scores';
import type { LibraryItem, MediaItem, MediaType } from '@/shared/types';

const KIND: Record<MediaType, string> = { movie: 'Film', tv: 'Series', book: 'Book' };

export const kindOf = ({ type, genres }: MediaItem): string =>
  type !== 'book' && genres.includes('Documentary') ? 'Documentary' : KIND[type];

export const verbs = (type: MediaType) =>
  type === 'book'
    ? { doing: 'Reading', done: 'Read it', again: 'Read it again?', dropped: 'Put it down', want: 'To read' }
    : { doing: 'Watching', done: 'Seen it', again: 'Watch it again?', dropped: 'Walked out', want: 'To watch' };

/** Films and series on one shelf, books on the other. */
export type Room = 'screen' | 'books';
export const roomOf = ({ type }: Pick<MediaItem, 'type'>): Room => (type === 'book' ? 'books' : 'screen');

export function lengthOf({ runtimeMinutes, pageCount }: MediaItem): string | null {
  if (pageCount) return `${pageCount} pages`;
  if (!runtimeMinutes) return null;
  const hours = Math.floor(runtimeMinutes / 60);
  const minutes = runtimeMinutes % 60;
  return [hours && `${hours}h`, minutes && `${minutes}m`].filter(Boolean).join(' ');
}

export const factsOf = (media: MediaItem): string =>
  [kindOf(media), media.year, makerOf(media)].filter(Boolean).join(', ');

export const scoreText = (score: number): string => (Number.isInteger(score) ? String(score) : score.toFixed(1));

/** What to make of the distance between the owner and everyone else. */
export function verdict(you: number, media: MediaItem): string {
  const crowd = crowdScore(media);
  if (crowd === null) return 'No public scores yet. Yours is the only one that counts anyway.';
  const gap = you - crowd;
  const by = Math.abs(gap).toFixed(1);
  if (gap >= 2) return `You saw something they missed. ${by} points of it.`;
  if (gap >= 0.7) return `You were kinder than the crowd, by ${by}.`;
  if (gap <= -2) return `They loved it. You were not fooled, by ${by} points.`;
  if (gap <= -0.7) return `You were harder on it than the crowd, by ${by}.`;
  return 'For once, you and the crowd agree.';
}

const WORDS = ['', 'Dire', 'Bad', 'Poor', 'Weak', 'Fine', 'Decent', 'Good', 'Very good', 'Great', 'All-time'];
export const wordFor = (score: number): string => WORDS[Math.floor(score)] ?? '';

/** The journal text, including what older versions kept elsewhere. */
export const wordsOf = (item: LibraryItem | undefined): string => item?.notes ?? item?.emotionalRecall ?? '';

const DAY = 24 * 60 * 60 * 1000;

export function whenOf(at: number, now = Date.now()): string {
  const days = Math.floor((now - at) / DAY);
  if (days < 1) return 'today';
  if (days < 2) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' }).format(at);
}

export function agoOf(at: number, now = Date.now()): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ago`;
  return whenOf(at, now);
}
