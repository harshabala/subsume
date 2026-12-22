/**
 * Well-known titles, kept in the extension so that one can be told by its name alone without asking
 * anyone. Built by scripts/known-titles.mjs. Read once, the first time a page has a likely phrase.
 */
import { normalizeTitleKey } from '@/content/titleKey';
import type { MediaType, SpottedTitle } from '@/shared/types';

const KINDS: Record<string, MediaType> = { m: 'movie', t: 'tv', b: 'book' };
export type Known = Map<string, SpottedTitle[]>;

export function readKnown(file: string): Known {
  const known: Known = new Map();
  const short = new Map<string, SpottedTitle[]>();
  for (const line of file.split('\n')) {
    const [title, year, kind] = line.split('\t');
    const key = normalizeTitleKey(title);
    if (!key || !KINDS[kind]) continue;
    // A book's first year varies too much between sources to look it up by.
    const work = { title, type: KINDS[kind], ...(kind !== 'b' && year && { year: Number(year) }) };
    known.set(key, [...(known.get(key) ?? []), work]);
    const start = title.includes(':') && normalizeTitleKey(title.split(':')[0]);
    if (start) short.set(start, [...(short.get(start) ?? []), work]);
  }
  // "Sapiens" for "Sapiens: A Brief History of Humankind", unless several works start that way.
  for (const [key, works] of short) if (works.length === 1 && !known.has(key)) known.set(key, works);
  return known;
}

let list: Promise<Known> | null = null;
const load = () =>
  (list ??= fetch(chrome.runtime.getURL('known-titles.txt'))
    .then((file) => file.text())
    .then(readKnown)
    .catch((err) => {
      list = null; // Read again next time.
      throw err;
    }));

/** The first phrase that is a known title. When a book and a film share it, the page's subject decides. */
export function pickKnown(known: Known, phrases: string[], isAboutBooks: boolean): SpottedTitle | null {
  for (const phrase of phrases) {
    const works = known.get(normalizeTitleKey(phrase));
    if (works) return works.find(({ type }) => (type === 'book') === isAboutBooks) ?? works[0];
  }
  return null;
}

export const knownTitle = async (phrases: string[], isAboutBooks: boolean) => pickKnown(await load(), phrases, isAboutBooks);
