import { makerOf } from '@/shared/journal';
import type { LibraryItem, MediaItem } from '@/shared/types';
import { clamp } from '../motion/spring';
import { scoreText } from './voice';

/** `you` is the shelf as it was made: what was seen, then the best thing to see next. */
export type Order = 'you' | 'title' | 'year' | 'maker' | 'score';
export type Sorted = Exclude<Order, 'you'>;

interface Kept {
  media: MediaItem;
  library?: LibraryItem;
}

/** A run of covers that share a letter, a decade or a score. */
export interface Group {
  name: string;
  start: number;
  count: number;
}

const OLDEST = 1900;
const LAST = '\uffff';
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
/** Titles are filed the way a library does it, without the first The, A or An. */
export const titleKey = ({ canonicalTitle }: MediaItem) => fold(canonicalTitle).replace(/^(the|an?)\s+(?=\S)/, '');
/** The small words that belong to the surname after them, as in Le Guin and De Palma. */
const PARTICLE = /^(le|la|de|du|del|della|di|da|van|von|den|der|ter|al|el)$/;
const makerKey = (media: MediaItem) => {
  const names = fold(makerOf(media) ?? '').split(/\s+/);
  let last = names.length - 1;
  while (last > 1 && PARTICLE.test(names[last - 1])) last -= 1;
  return [...names.slice(last), ...names.slice(0, last)].join(' ').trim();
};
const letterOf = (key: string) => (/^[a-z]/.test(key) ? key[0].toUpperCase() : '#');

const SORTS: Record<Sorted, { key: (item: Kept) => string | number; group: (item: Kept) => string; exact: (item: Kept) => string }> = {
  title: {
    key: ({ media }) => titleKey(media),
    group: ({ media }) => letterOf(titleKey(media)),
    exact: ({ media }) => letterOf(titleKey(media)),
  },
  year: {
    key: ({ media }) => media.year || Infinity,
    group: ({ media: { year } }) => (!year ? 'No year' : year < OLDEST ? 'Older' : `${Math.floor(year / 10) * 10}s`),
    exact: ({ media }) => (media.year ? String(media.year) : 'No year'),
  },
  maker: {
    key: ({ media }) => makerKey(media) || LAST,
    group: ({ media }) => (makerKey(media) ? letterOf(makerKey(media)) : 'Not known'),
    exact: ({ media }) => makerOf(media) ?? 'Not known',
  },
  score: {
    key: ({ library }) => -(library?.userRating ?? -1),
    group: ({ library }) => (library?.userRating ? String(Math.floor(library.userRating)) : 'No score'),
    exact: ({ library }) => (library?.userRating ? scoreText(library.userRating) : 'No score'),
  },
};

const collator = new Intl.Collator('en', { numeric: true });
const compare = (a: string | number, b: string | number) =>
  typeof a === 'number' && typeof b === 'number' ? (a === b ? 0 : a - b) : collator.compare(String(a), String(b));
/** Letters first. Numbers and other scripts share one place after them. */
const isOther = (key: string | number) => Number(typeof key === 'string' && key !== LAST && letterOf(key) === '#');

export function sortBy<T extends Kept>(items: T[], order: Sorted): T[] {
  const { key } = SORTS[order];
  return items
    .map((item) => ({ item, by: key(item), title: titleKey(item.media) }))
    .sort((a, b) => Number(a.by === LAST) - Number(b.by === LAST) || isOther(a.by) - isOther(b.by) || compare(a.by, b.by) || compare(a.title, b.title))
    .map(({ item }) => item);
}

export function groupsOf(items: Kept[], order: Sorted): Group[] {
  const groups: Group[] = [];
  items.forEach((item, i) => {
    const name = SORTS[order].group(item);
    const group = groups[groups.length - 1];
    if (group?.name === name) group.count += 1;
    else groups.push({ name, start: i, count: 1 });
  });
  return groups;
}

/** What to call the place this title is in, as exactly as the order allows. */
export const placeOf = (item: Kept, order: Sorted) => SORTS[order].exact(item);

/** Each name has the same room on the ruler, however many titles are under it. */
export function toRuler(groups: Group[], position: number): number {
  const found = groups.findIndex(({ start, count }) => position < start + count - 0.5);
  const at = found < 0 ? groups.length - 1 : found;
  const { start, count } = groups[at];
  return clamp(at + (position - start + 0.5) / count - 0.5, 0, groups.length - 1);
}

export function fromRuler(groups: Group[], tick: number): number {
  const at = clamp(Math.round(tick), 0, groups.length - 1);
  const { start, count } = groups[at];
  return clamp(start + (tick - at + 0.5) * count - 0.5, start, start + count - 1);
}

/** The first title that begins with what was typed, or else the first one after it. */
export function findTyped(items: Kept[], order: 'title' | 'maker' | 'year', typed: string): number {
  const text = fold(typed);
  const keys = items.map(({ media }) => (order === 'year' ? String(media.year ?? '') : order === 'maker' ? makerKey(media) : titleKey(media)));
  const exact = keys.findIndex((key) => key.startsWith(text));
  if (exact >= 0) return exact;
  // Half a year is a decade or a century, so 19 is 1900 and 197 is 1970.
  const wanted = order === 'year' ? Number(text.padEnd(4, '0')) : text;
  const after = keys.findIndex((key) => (order === 'year' ? Number(key || Infinity) >= Number(wanted) : letterOf(key) === '#' || key > text));
  return after >= 0 ? after : items.length - 1;
}
