/**
 * The built-in recommender. It runs on this device and uses nothing but the journal.
 *
 * Every rated title says something about each person and genre on it: how far the rating sits from
 * the owner's own average. What they praised decides who gets the credit, so loving the camerawork
 * raises the cinematographer more than the cast. A title they have not seen is scored by the
 * people and genres it shares with those, starting from the crowd's score corrected by how far
 * the owner usually disagrees with the crowd.
 */
import { creditsOf, PART_ROLE, ROLES, type Role } from '@/shared/journal';
import { crowdScore } from '@/shared/scores';
import type { LibraryItem, LibraryMediaPair, MediaItem, TasteRead } from '@/shared/types';

/** Below this many ratings the crowd still does most of the talking. */
export const RATINGS_TO_KNOW_YOU = 3;

const TYPICAL_RATING = 7;
const GAVE_UP = -2.5;
const AGAIN = 0.6;

/** How much each kind of link may move a score, and how much evidence it takes to believe it. */
const TRUST: Record<Role | 'genre' | 'era' | 'medium', { pull: number; doubt: number }> = {
  directors: { pull: 1.1, doubt: 0.8 },
  writers: { pull: 0.8, doubt: 1 },
  cast: { pull: 0.6, doubt: 1.2 },
  camera: { pull: 0.4, doubt: 1 },
  composers: { pull: 0.45, doubt: 1 },
  genre: { pull: 0.8, doubt: 2.5 },
  era: { pull: 0.25, doubt: 3 },
  medium: { pull: 0.2, doubt: 3 },
};
type Kind = keyof typeof TRUST;

interface Trait {
  kind: Kind;
  name: string;
}

interface Evidence {
  /** How far from the owner's average, in points. */
  lean: number;
  weight: number;
  pair: LibraryMediaPair;
}

interface Link extends Trait {
  effect: number;
  evidence: Evidence[];
}

export interface Taste {
  average: number;
  /** The owner's rating minus the crowd's, on average. */
  againstCrowd: number;
  rated: number;
  traits: Map<string, Evidence[]>;
}

const keyOf = ({ kind, name }: Trait) => `${kind}:${name.toLowerCase()}`;
const CAST_CONSIDERED = 6;

function traitsOf(media: MediaItem): Trait[] {
  const credits = creditsOf(media);
  const traits: Trait[] = ROLES.flatMap((role) =>
    (credits[role] ?? []).slice(0, CAST_CONSIDERED).map((name) => ({ kind: role, name })),
  );
  for (const genre of media.genres) traits.push({ kind: 'genre', name: genre });
  if (media.year) traits.push({ kind: 'era', name: String(Math.floor(media.year / 10) * 10) });
  traits.push({ kind: 'medium', name: media.type });
  return traits;
}

function leanOf(item: LibraryItem, average: number): number | null {
  if (item.userRating === undefined) return item.status === 'abandoned' ? GAVE_UP : null;
  const again = item.again === undefined ? 0 : item.again ? AGAIN : -AGAIN;
  return item.userRating - average + again;
}

/** The people behind a praised part count for more; the ones behind a missed part turn against. */
function credit(item: LibraryItem, kind: Kind, lean: number): { lean: number; weight: number } {
  const answersFor = (parts: LibraryItem['loved']) =>
    parts?.some((part) => PART_ROLE[part] === kind) ?? false;
  if (answersFor(item.loved)) return { lean: Math.max(lean, 0) + 1, weight: 2 };
  if (answersFor(item.missed)) return { lean: Math.min(lean, 0) - 1, weight: 2 };
  return { lean, weight: 1 };
}

const mean = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length;

/** Pulls an average towards `towards` until there is enough of it to believe. */
const cautious = (values: number[], towards: number, doubt: number) =>
  (mean(values) * values.length + towards * doubt) / (values.length + doubt);

/** The samples speak only until the owner has rated something. */
const voicesIn = (journal: LibraryMediaPair[]) => {
  const own = journal.filter(({ library }) => !library.sample);
  return own.some(({ library }) => library.userRating !== undefined) ? own : journal;
};

export function readTaste(everything: LibraryMediaPair[]): Taste {
  const journal = voicesIn(everything);
  const rated = journal.filter(({ library }) => library.userRating !== undefined);
  const average = cautious(
    rated.map(({ library }) => library.userRating!),
    TYPICAL_RATING,
    RATINGS_TO_KNOW_YOU,
  );
  const gaps = rated.flatMap(({ library, media }) => {
    const crowd = crowdScore(media);
    return crowd === null ? [] : [library.userRating! - crowd];
  });

  const traits = new Map<string, Evidence[]>();
  for (const pair of journal) {
    const lean = leanOf(pair.library, average);
    if (lean === null) continue;
    for (const trait of traitsOf(pair.media)) {
      const key = keyOf(trait);
      const list = traits.get(key) ?? [];
      list.push({ ...credit(pair.library, trait.kind, lean), pair });
      traits.set(key, list);
    }
  }

  return {
    average,
    againstCrowd: cautious(gaps, 0, RATINGS_TO_KNOW_YOU),
    rated: rated.filter(({ library }) => !library.sample).length,
    traits,
  };
}

function linksTo(media: MediaItem, taste: Taste): Link[] {
  return traitsOf(media).flatMap((trait) => {
    const evidence = (taste.traits.get(keyOf(trait)) ?? []).filter(
      ({ pair }) => pair.media.id !== media.id,
    );
    if (evidence.length === 0) return [];
    const { pull, doubt } = TRUST[trait.kind];
    const weight = evidence.reduce((sum, e) => sum + e.weight, 0);
    const lean = evidence.reduce((sum, e) => sum + e.lean * e.weight, 0) / (weight + doubt);
    return [{ ...trait, effect: lean * pull, evidence }];
  });
}

/** One voice per kind of link, so a cast of six cannot outvote the director. */
function combined(links: Link[]): number {
  const byKind = new Map<Kind, number[]>();
  for (const { kind, effect } of links) byKind.set(kind, [...(byKind.get(kind) ?? []), effect]);
  return [...byKind.values()].reduce((sum, effects) => sum + mean(effects), 0);
}

const VERB: Record<MediaItem['type'], Partial<Record<Kind, string>>> = {
  movie: { directors: 'directed', writers: 'wrote', cast: 'is in', camera: 'shot', composers: 'scored' },
  tv: { directors: 'created', writers: 'wrote', cast: 'is in', camera: 'shot', composers: 'scored' },
  book: { writers: 'wrote' },
};

function explain(media: MediaItem, links: Link[], taste: Taste): Pick<TasteRead, 'reason' | 'because'> {
  const best = [...links].sort((a, b) => b.effect - a.effect).find(({ kind }) => kind !== 'era' && kind !== 'medium');
  if (best && best.effect > 0.1) {
    const favourite = [...best.evidence]
      .filter(({ pair }) => pair.library.userRating !== undefined)
      .sort((a, b) => b.pair.library.userRating! - a.pair.library.userRating!)[0];
    if (favourite) {
      const { library, media: seen } = favourite.pair;
      const because = { mediaId: seen.id, title: seen.canonicalTitle, rating: library.userRating! };
      const verb = VERB[seen.type][best.kind];
      const who = library.sample ? 'The sample journal' : 'You';
      const link = verb
        ? `${best.name} ${verb} ${seen.canonicalTitle}.`
        : `More ${best.name.toLowerCase()}, like ${seen.canonicalTitle}.`;
      return { reason: `${link} ${who} gave it ${library.userRating}.`, because };
    }
  }
  const crowd = crowdScore(media);
  if (crowd === null) return { reason: 'Nobody has scored this one. You could be first.' };
  if (taste.rated < RATINGS_TO_KNOW_YOU) {
    return { reason: `Strangers say ${crowd.toFixed(1)}. Rate a few and this becomes about you.` };
  }
  return { reason: `New ground for you. Strangers say ${crowd.toFixed(1)}.` };
}

const LOWEST = 1;
const HIGHEST = 9.8;

/** The more the evidence piles up the less each piece adds, so a guess is never a perfect ten. */
function lean(start: number, by: number): number {
  const room = Math.max(0.1, by > 0 ? HIGHEST - start : start - LOWEST);
  return start + room * Math.tanh(by / room);
}

/** What the owner would probably give it, and why. */
export function predict(media: MediaItem, taste: Taste): TasteRead {
  const crowd = crowdScore(media);
  const start = crowd === null ? taste.average : mean([taste.average, crowd + taste.againstCrowd]);
  const links = linksTo(media, taste);
  return {
    score: Math.round(lean(start, combined(links)) * 10) / 10,
    personal: taste.rated >= RATINGS_TO_KNOW_YOU,
    ...explain(media, links, taste),
  };
}

const SAME_MAKER_PENALTY = 0.7;

/** Best first, without letting one maker fill the front of the shelf. */
export function rank<T extends { media: MediaItem; taste: TasteRead }>(items: T[]): T[] {
  const left = [...items].sort((a, b) => b.taste.score - a.taste.score);
  const placed: T[] = [];
  const timesPlaced = new Map<string, number>();
  const makers = ({ media }: T) => {
    const credits = creditsOf(media);
    return (media.type === 'book' ? credits.writers : credits.directors) ?? [];
  };
  const value = (item: T) =>
    item.taste.score -
    SAME_MAKER_PENALTY * Math.max(0, ...makers(item).map((name) => timesPlaced.get(name) ?? 0));

  while (left.length > 0) {
    let best = 0;
    for (let i = 1; i < left.length; i++) if (value(left[i]) > value(left[best])) best = i;
    const [item] = left.splice(best, 1);
    placed.push(item);
    for (const name of makers(item)) timesPlaced.set(name, (timesPlaced.get(name) ?? 0) + 1);
  }
  return placed;
}
