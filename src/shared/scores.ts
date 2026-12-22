/** Public scores, on the scale the owner uses. */
import type { MediaItem, MediaProvider, MediaRating } from './types';

const NAMES: Partial<Record<MediaProvider, string>> = {
  imdb: 'IMDb',
  rt: 'Rotten Tomatoes',
  metacritic: 'Metacritic',
  tmdb: 'TMDb',
  trakt: 'Trakt',
  tvmaze: 'TVmaze',
  openlibrary: 'Open Library',
  googlebooks: 'Google Books',
};
const ORDER: MediaProvider[] = ['imdb', 'rt', 'metacritic', 'tmdb', 'trakt', 'tvmaze', 'openlibrary', 'googlebooks'];

const OUT_OF: Partial<Record<MediaProvider, number>> = {
  rt: 100,
  metacritic: 100,
  openlibrary: 5,
  googlebooks: 5,
};

export interface PublicScore {
  provider: MediaProvider;
  name: string;
  /** Out of 10. */
  score: number;
  /** As the site prints it: "8.1", "94%". */
  shown: string;
}

function toTen({ provider, score }: MediaRating): number {
  return (score / (OUT_OF[provider] ?? 10)) * 10;
}

function shown({ provider, score }: MediaRating): string {
  if (provider === 'rt') return `${Math.round(score)}%`;
  if (provider === 'metacritic') return String(Math.round(score));
  return score.toFixed(1);
}

export function publicScores(media: Pick<MediaItem, 'ratings'>): PublicScore[] {
  return ORDER.flatMap((provider) => {
    const rating = media.ratings.find((r) => r.provider === provider && r.score > 0);
    const name = NAMES[provider];
    if (!rating || !name) return [];
    return [{ provider, name, score: toTen(rating), shown: shown(rating) }];
  });
}

/** What everyone else thinks, out of 10, or null when nobody has said. */
export function crowdScore(media: Pick<MediaItem, 'ratings'>): number | null {
  const scores = publicScores(media);
  if (scores.length === 0) return null;
  return scores.reduce((sum, s) => sum + s.score, 0) / scores.length;
}
