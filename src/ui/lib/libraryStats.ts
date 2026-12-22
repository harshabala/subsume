import {
  computeBookReadingStats,
  hasBookReadingActivity,
  type BookReadingStats,
} from '@/shared/bookStats';
import type { JoinedItem } from '../components/archive/types';

const TOP_GENRES = 5;

export interface LibraryStats {
  finished: number;
  /** Null when no finished film or series says how long it is. */
  screenHours: number | null;
  unknownRuntimes: number;
  /** Null until something is rated. */
  averageRating: number | null;
  genres: { name: string; count: number }[];
  mix: { movie: number; tv: number; book: number };
  /** Null when no book has been touched. */
  reading: (BookReadingStats & { unknownPages: number }) | null;
}

export function computeLibraryStats(items: readonly JoinedItem[]): LibraryStats {
  const finished = items.filter((i) => i.library.status === 'watched');
  const count = (type: string) => finished.filter((i) => i.media.type === type).length;
  const mix = { movie: count('movie'), tv: count('tv'), book: count('book') };

  const runtimes = finished
    .filter((i) => i.media.type !== 'book')
    .map((i) => i.media.runtimeMinutes ?? 0);
  const minutes = sum(runtimes);

  const ratings = finished.flatMap((i) => i.library.userRating ?? []);

  const genres = new Map<string, number>();
  for (const genre of finished.flatMap((i) => i.media.genres)) {
    genres.set(genre, (genres.get(genre) ?? 0) + 1);
  }

  const reading = computeBookReadingStats(
    items.map((i) => ({
      type: i.media.type,
      status: i.library.status,
      pageCount: i.media.pageCount,
    })),
  );

  return {
    finished: finished.length,
    screenHours: minutes > 0 ? Math.max(1, Math.round(minutes / 60)) : null,
    unknownRuntimes: runtimes.filter((m) => m === 0).length,
    averageRating: ratings.length > 0 ? sum(ratings) / ratings.length : null,
    genres: [...genres]
      .map(([name, titles]) => ({ name, count: titles }))
      .sort((a, b) => b.count - a.count)
      .slice(0, TOP_GENRES),
    mix,
    reading: hasBookReadingActivity(reading)
      ? { ...reading, unknownPages: Math.max(0, mix.book - reading.pagesKnownFor) }
      : null,
  };
}

function sum(numbers: number[]): number {
  return numbers.reduce((total, n) => total + n, 0);
}
