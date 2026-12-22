/**
 * Works out whether the thing under the pointer names a film, a series or a book. It runs only
 * when the pointer rests on something, reads only what is around it, and sends nothing anywhere.
 */
import { isValidIsbn10, isValidIsbn13, toIsbn13 } from '@/shared/isbn';
import type { MediaType, SpottedTitle } from '@/shared/types';
import { detectBookCandidates } from './bookDetection';
import { detectScreenPageCandidates } from './screenDetection';
import { normalizeTitleKey } from './titleKey';

export interface Spot {
  title: SpottedTitle;
  /** What the button sits beside. */
  element: Element;
}

/** Links whose address says what they are: [host, path, kind]. */
const TITLE_PAGES: [host: RegExp, path: RegExp, type?: MediaType][] = [
  [/(^|\.)imdb\.com$/, /^\/title\/tt\d+\/?$/],
  [/(^|\.)letterboxd\.com$/, /^\/film\/([^/]+)\/?$/, 'movie'],
  [/(^|\.)rottentomatoes\.com$/, /^\/m\/([^/]+)\/?$/, 'movie'],
  [/(^|\.)rottentomatoes\.com$/, /^\/tv\/([^/]+)\/?$/, 'tv'],
  [/(^|\.)themoviedb\.org$/, /^\/movie\/\d+(?:-([^/]+))?\/?$/, 'movie'],
  [/(^|\.)themoviedb\.org$/, /^\/tv\/\d+(?:-([^/]+))?\/?$/, 'tv'],
  [/(^|\.)metacritic\.com$/, /^\/movie\/([^/]+)\/?$/, 'movie'],
  [/(^|\.)metacritic\.com$/, /^\/tv\/([^/]+)\/?$/, 'tv'],
  [/(^|\.)justwatch\.com$/, /^\/[a-z]{2}\/movie\/([^/]+)\/?$/, 'movie'],
  [/(^|\.)justwatch\.com$/, /^\/[a-z]{2}\/tv-show\/([^/]+)\/?$/, 'tv'],
  [/(^|\.)trakt\.tv$/, /^\/movies\/([^/]+)\/?$/, 'movie'],
  [/(^|\.)trakt\.tv$/, /^\/shows\/([^/]+)\/?$/, 'tv'],
  [/(^|\.)mubi\.com$/, /\/films\/([^/]+)\/?$/, 'movie'],
  [/(^|\.)netflix\.com$/, /^\/(?:[a-z-]+\/)?(?:title|watch)\/\d+/],
  [/(^|\.)primevideo\.com$/, /\/detail\//],
  [/(^|\.)disneyplus\.com$/, /\/(?:browse\/entity|movies|series)[/-]/],
  [/(^|\.)amazon\.[a-z.]+$/, /\/gp\/video\/detail\//],
  [/(^|\.)hotstar\.com$/, /\/movies\/([^/]+)\//, 'movie'],
  [/(^|\.)hotstar\.com$/, /\/shows\/([^/]+)\//, 'tv'],
  [/(^|\.)sonyliv\.com$/, /\/movies\/(.+?)-\d{6,}/, 'movie'],
  [/(^|\.)sonyliv\.com$/, /\/shows\/(.+?)-\d{6,}/, 'tv'],
  [/(^|\.)zee5\.com$/, /\/movies\/details\/([^/]+)\//, 'movie'],
  [/(^|\.)zee5\.com$/, /\/(?:web-series|tv-shows)\/details\/([^/]+)\//, 'tv'],
  [/(^|\.)bookmyshow\.com$/, /\/movies\/(?:[a-z-]+\/)?([^/]+)\/ET\d+/, 'movie'],
  [/(^|\.)hulu\.com$/, /^\/movie\/(.+?)(?:-[0-9a-f]{8}-[0-9a-f-]+)?\/?$/, 'movie'],
  [/(^|\.)hulu\.com$/, /^\/series\/(.+?)(?:-[0-9a-f]{8}-[0-9a-f-]+)?\/?$/, 'tv'],
  [/(^|\.)hbomax\.com$/, /\/movies?\/([^/]+)\//, 'movie'],
  [/(^|\.)hbomax\.com$/, /\/(?:shows?|series)\/([^/]+)\//, 'tv'],
  [/(^|\.)crunchyroll\.com$/, /\/series\/\w+(?:\/([^/]+))?/, 'tv'],
  [/(^|\.)criterion\.com$/, /^\/films\/\d+-([^/]+)/, 'movie'],
  [/(^|\.)tvmaze\.com$/, /^\/shows\/\d+(?:\/([^/]+))?/, 'tv'],
  [/(^|\.)thetvdb\.com$/, /^\/series\/([^/]+)\/?$/, 'tv'],
  [/(^|\.)serializd\.com$/, /^\/show\/([^/]+?)(?:-\d+)?\/?$/, 'tv'],
  [/^tv\.apple\.com$/, /\/movie\/([^/]+)\//, 'movie'],
  [/^tv\.apple\.com$/, /\/show\/([^/]+)\//, 'tv'],
  [/(^|\.)goodreads\.com$/, /^\/(?:[a-z]{2}\/)?book\/show\/\d+(?:[.-]([^/]+))?/, 'book'],
  [/(^|\.)openlibrary\.org$/, /^\/(?:works|books)\/OL\w+(?:\/([^/]+))?/, 'book'],
  [/(^|\.)thestorygraph\.com$/, /^\/books\/[\w-]+\/?$/, 'book'],
  [/(^|\.)google\.[a-z.]+$/, /^\/books\/edition\/([^/]+)\//, 'book'],
  [/(^|\.)librarything\.com$/, /^\/work\/\d+/, 'book'],
  [/(^|\.)audible\.[a-z.]+$/, /^\/pd\/(.+?)(?:-Audiobook)?\/\w+/, 'book'],
  [/(^|\.)gutenberg\.org$/, /^\/ebooks\/\d+\/?$/, 'book'],
  [/(^|\.)standardebooks\.org$/, /^\/ebooks\/[^/]+\/([^/]+)/, 'book'],
  [/(^|\.)penguinrandomhouse\.com$/, /^\/books\/\d+\/([^/]+?)(?:-by-[^/]+)?\//, 'book'],
  [/(^|\.)wikipedia\.org$/, /^\/wiki\/([^/:]+?)_\((?:\d{4}_)?(?:\w+_)?(?:film|documentary)\)$/, 'movie'],
  [/(^|\.)wikipedia\.org$/, /^\/wiki\/([^/:]+?)_\((?:\d{4}_)?(?:\w+_)?(?:TV_series|miniseries)\)$/, 'tv'],
  [/(^|\.)wikipedia\.org$/, /^\/wiki\/([^/:]+?)_\((?:\w+_)?(?:novel|book|novella)\)$/, 'book'],
];

const YEAR = '((?:19|20)\\d{2})';
const DATED = new RegExp(`^(.{2,80}?)\\s*\\((?:[^()]*\\b)?${YEAR}\\b[^()]*\\)`);
const DATE_AFTER = new RegExp(`^[\\s,”"’']*\\((?:[^()]*\\b)?${YEAR}\\b[^()]*\\)`);
const ABOUT_WORKS =
  /\b(films?|movies?|cinema|directed|director|starring|documentar(?:y|ies)|tv|television|series|season|episode|streaming|netflix|novels?|books?|author|imdb|letterboxd|watch(?:ed|ing|list)?|read(?:ing)? list)\b/i;
/** Labels that sit where a title would, and are not one. */
const NOT_TITLES =
  /^(?:\d+(?:[.,]\d+)?%?|(?:see|view|read|show|watch|play|buy|rent|add|more|all|next|previous|trailer|poster|cover|image|photo|reviews?|ratings?|full cast|details|episodes?|seasons?|share|reply|menu)\b.{0,18})$/i;

const MAX_CLIMB = 5;
/** What people write, and code. */
const TYPED = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], code, pre';
/** One step out, through the edge of a component if need be. */
const above = (element: Element): Element | null => element.parentElement ?? (element.getRootNode() as ShadowRoot).host ?? null;
const text = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();

function tidy(raw: string): { title: string; year?: number } | null {
  let title = text(raw)
    .replace(/^(?:poster|cover|image|key art|still)\s+(?:for|of)\s+/i, '')
    .replace(/\s+(?:movie\s+)?(?:poster|cover art|book cover|cover)$/i, '')
    .replace(/^\d{1,3}\.\s+/, ''); // "12. Heat" in a ranked list.
  const dated = title.match(DATED);
  const year = dated ? Number(dated[2]) : undefined;
  if (dated) title = dated[1];
  title = title.replace(/^["“'‘]+|["”'’.,;:]+$/g, '').trim();
  if (title.length < 1 || title.length > 100 || NOT_TITLES.test(title)) return null;
  return { title, year };
}

function fromSlug(slug: string | undefined): { title: string; year?: number } | null {
  if (!slug) return null;
  let words: string;
  try {
    words = decodeURIComponent(slug);
  } catch {
    return null;
  }
  words = words.replace(/[-_+.]+/g, ' ').trim();
  const match = words.match(new RegExp(`^(.+?) ${YEAR}$`));
  const title = (match?.[1] ?? words).replace(/(^|\s)\p{Ll}/gu, (letter) => letter.toUpperCase());
  return title ? { title, year: match ? Number(match[2]) : undefined } : null;
}

/** What a link or a picture says it is, best source first. */
function namesOf(element: Element): string[] {
  const image = element.matches('img') ? element : element.querySelector('img[alt]');
  const heading = element.querySelector('h1, h2, h3, h4, [class*="title" i]');
  const own = text(element.textContent);
  return [
    text(heading?.textContent),
    own.length <= 100 ? own : '',
    text(image?.getAttribute('alt')),
    text(element.getAttribute('aria-label')),
    text(element.getAttribute('title')),
  ].filter(Boolean);
}

const firstOf = (names: string[]) => names.map(tidy).find(Boolean) ?? null;

/** Bookshops put the ISBN in the address, and its last digit proves that it is one. */
function isbnIn({ hostname, pathname, search }: URL): string | undefined {
  const amazon = /(^|\.)amazon\.[a-z.]+$/.test(hostname) && pathname.match(/\/(?:dp|gp\/product)\/(\d{9}[\dX])(?:[/?]|$)/)?.[1];
  if (amazon && isValidIsbn10(amazon)) return amazon;
  const long = `${pathname}${search}`.match(/(?:^|\D)(97[89]\d{10})(?!\d)/)?.[1];
  return long && !/^97[89]0{8}/.test(long) && isValidIsbn13(long) ? long : undefined;
}

function fromLink(link: HTMLAnchorElement): SpottedTitle | null {
  let url: URL;
  try {
    url = new URL(link.href);
  } catch {
    return null;
  }
  const isbn = isbnIn(url);
  if (isbn) {
    const found = firstOf(namesOf(link));
    return found && { ...found, type: 'book', isbn };
  }
  for (const [host, path, type] of TITLE_PAGES) {
    if (!host.test(url.hostname)) continue;
    const match = url.pathname.match(path);
    if (!match) continue;
    const slug = fromSlug(match[1]);
    for (const name of namesOf(link)) {
      const found = tidy(name);
      if (found) return { ...found, year: found.year ?? slug?.year ?? yearAfter(link), type };
    }
    return slug && { ...slug, type };
  }
  return null;
}

/** The year in "Heat (1995)", when only the title is in the element. */
function yearAfter(element: Element): number | undefined {
  let after = '';
  for (let node = element.nextSibling; node && after.length < 60; node = node.nextSibling) {
    after += node.textContent ?? '';
  }
  if (!after.trim() && element.parentElement?.matches('i, em, cite, b, strong')) {
    return yearAfter(element.parentElement);
  }
  const match = after.match(DATE_AFTER);
  return match ? Number(match[1]) : undefined;
}

function isAboutWorks(element: Element): boolean {
  const block = element.closest('p, li, td, figure, article, section') ?? element.parentElement;
  return ABOUT_WORKS.test(`${element.ownerDocument.title} ${text(block?.textContent).slice(0, 1500)}`);
}

/** "Heat (1995)" written out, in a link, a heading, a caption or in italics. */
function fromWords(element: Element): SpottedTitle | null {
  if (!element.matches('a, i, em, cite, b, strong, h1, h2, h3, h4, img[alt], figcaption')) return null;
  const words = element.matches('img') ? text(element.getAttribute('alt')) : text(element.textContent);
  if (words.length < 2 || words.length > 120) return null;
  const found = tidy(words);
  if (!found) return null;
  const year = found.year ?? (element.matches('i, em, cite, a, b, strong') ? yearAfter(element) : undefined);
  return year && isAboutWorks(element) ? { title: found.title, year } : null;
}

const TRAILER = new RegExp(
  '^(.{1,80}?)\\s*(?:[|:–—-]\\s*(?:[\\w ]{0,24}\\s)?(?:teaser|trailer)|(?:[|–—-]\\s*)?\\(?(?:the\\s+)?(?:official|final|main|first|theatrical)\\s+(?:[\\w ]{0,24}\\s)?(?:teaser|trailer))\\b(.*)$',
  'i',
);

/** "Dune: Part Two | Official Trailer", read for the name before it. */
function fromTrailer(element: Element): SpottedTitle | null {
  if (!element.matches('a, h1, h2, h3, h4, [title]')) return null;
  const words = text(element.textContent);
  const match = words.length <= 200 && words.match(TRAILER);
  if (!match) return null;
  const found = tidy(match[1].replace(/[\s|:–—-]+$/, ''));
  const year = found?.year ?? (Number(match[2].match(new RegExp(`\\(${YEAR}\\)`))?.[1]) || undefined);
  return found && { title: found.title, ...(year && { year }) };
}

const BY = /^[\s,”"’']*by\s+((?:\p{Lu}[\p{L}.’'-]*\s?){2,4})/u;
const ABOUT_BOOKS = /\b(novels?|novellas?|books?|bookshops?|memoirs?|paperback|hardcover|audiobook|publish(?:er|ed)|reading list|bestsell\w+|(?:non-?)?fiction)\b/i;

/** "Sapiens by Yuval Noah Harari", with the title set apart from the words around it. */
function fromByline(element: Element): SpottedTitle | null {
  if (!element.matches('a, i, em, cite, b, strong') || element.textContent!.length > 100) return null;
  const outer = element.parentElement?.matches('a, i, em, cite, b, strong') ? element.parentElement : element;
  const author = text(outer.nextSibling?.textContent && ` ${outer.nextSibling.textContent}${outer.nextSibling.nextSibling?.textContent ?? ''}`).match(BY)?.[1];
  const found = author && tidy(text(element.textContent));
  const block = element.closest('p, li, td, figure, article, section') ?? element.parentElement;
  const words = `${element.ownerDocument.title} ${text(block?.textContent).slice(0, 1500)}`;
  return found && ABOUT_BOOKS.test(words) ? { title: found.title, type: 'book', author: author.replace(/[\s.]+$/, '') } : null;
}

const SMALL = 'of|the|a|an|and|in|on|to|for|with|from|at|by|de|la|le|du|del|vs\\.?|&';
const IN_WORDS = new RegExp(`((?:[\\p{Lu}\\p{N}][^\\s()]*)(?:\\s+(?:(?:${SMALL})\\s+)*[\\p{Lu}\\p{N}][^\\s()]*){0,9})\\s*\\(${YEAR}\\)`, 'gu');
/** What starts a sentence about a film without being part of its name. */
const LEAD_IN = /^(?:finally|also|re-?watch(?:ed|ing)|watch(?:ed|ing)|finished|reading|loved|liked|hated)\s+(?=[\p{Lu}\p{N}])/iu;
const SENTENCE_END = /^.*[^.\s]{2,}[.!?;:]["”’']?\s+(?=\p{Lu})/u;

/** The title under the pointer in running text, by the year after it. */
export function spotInWords(words: string, at: number, about: string): SpottedTitle | null {
  if (!ABOUT_WORKS.test(about)) return null;
  for (const match of words.matchAll(IN_WORDS)) {
    if (at < match.index || at > match.index + match[0].length) continue;
    const found = tidy(match[1].replace(SENTENCE_END, '').replace(LEAD_IN, ''));
    return found && { title: found.title, year: Number(match[2]) };
  }
  return null;
}

/** The text under a point, and which letter of it. */
function textAt(x: number, y: number): { node: Text; at: number } | null {
  const range = document.caretRangeFromPoint?.(x, y);
  const node = range?.startContainer;
  if (!range || !(node instanceof Text) || !node.parentElement) return null;
  const letter = document.createRange();
  letter.setStart(node, Math.max(0, range.startOffset - 1));
  letter.setEnd(node, Math.min(node.data.length, range.startOffset + 1));
  const box = letter.getBoundingClientRect();
  const isOn = x >= box.left - 6 && x <= box.right + 6 && y >= box.top - 2 && y <= box.bottom + 2;
  return isOn ? { node, at: range.startOffset } : null;
}

const WORD = /[^\s\u2014]+/g;
const STARTS = /^["“'‘(]*[\p{Lu}\p{N}]/u;
const LINKS = new RegExp(`^(?:${SMALL})$`, 'i');
/** A stop between two words, so that they cannot be one name. A colon can be inside a title. */
const STOPS = /[.,;!?)"”]["”’')]*$/;
const MAX_WORDS = 9;

/** Runs of capitalised words around a letter, longest first, that could be a title by themselves. */
export function phrasesAt(words: string, at: number): string[] {
  const all = [...words.matchAll(WORD)].map((match) => ({ word: match[0], start: match.index, end: match.index + match[0].length }));
  const under = all.findIndex(({ start, end }) => at >= start && at <= end);
  if (under < 0) return [];
  const isName = (i: number) => i >= 0 && i < all.length && STARTS.test(all[i].word);
  const isJoined = (i: number) => i > 0 && i < all.length && !STOPS.test(all[i - 1].word);
  const found: string[] = [];
  for (let from = Math.max(0, under - MAX_WORDS + 1); from <= under; from++) {
    for (let to = Math.max(under, from + 1); to < Math.min(all.length, from + MAX_WORDS); to++) {
      const inside = all.slice(from, to + 1);
      if (!isName(from) || !isName(to)) continue;
      if (!inside.every(({ word }, i) => isName(from + i) || LINKS.test(word))) continue;
      if (inside.some((_, i) => i > 0 && !isJoined(from + i) && !/,$/.test(all[from + i - 1].word))) continue;
      // "New York" inside "The New York Times" is part of a longer name.
      if (isName(to + 1) && isJoined(to + 1)) continue;
      const before = all[from - 1]?.word ?? '';
      const isFirst = from < 2 || !isJoined(from - 1);
      if (isName(from - 1) && isJoined(from) && !isFirst && !/[’']s?$/.test(before)) continue;
      found.push(words.slice(all[from].start, all[to].end).replace(/^["“'‘(]+|[.,;:!?)"”’']+$/g, ''));
    }
  }
  return [...new Set(found)].sort((a, b) => b.length - a.length);
}

export interface Hunch {
  phrases: string[];
  isAboutBooks: boolean;
  element: Element;
}

const SET_APART = 'a, i, em, cite, b, strong, h1, h2, h3, h4, figcaption, img[alt]';

/**
 * Words that may be a title but have nothing beside them to prove it. The extension's own list
 * settles it. A single word needs italics, because "Heat" is also just a word.
 */
function hunchAt(target: Element, under: { node: Text; at: number } | null): Hunch | null {
  let phrases: string[] = [];
  let element: Element = target;
  const apart = target.closest(SET_APART);
  if (apart) {
    const found = tidy(apart.matches('img') ? text(apart.getAttribute('alt')) : text(apart.textContent));
    const isItalic = apart.closest('i, em, cite') !== null || apart.querySelector('i, em, cite') !== null;
    if (found && (isItalic || /\s/.test(found.title))) [phrases, element] = [[found.title], apart];
  }
  if (under && !apart?.matches('a')) {
    phrases = [...phrases, ...phrasesAt(under.node.data, under.at)];
    if (!apart) element = under.node.parentElement!;
  }
  if (!phrases.length) return null;
  const about = around(element);
  if (!ABOUT_WORKS.test(about)) return null;
  const count = (pattern: RegExp) => about.match(new RegExp(pattern, 'gi'))?.length ?? 0;
  const isAboutBooks = count(ABOUT_BOOKS) > count(/\b(?:films?|movies?|cinema|directed|director|starring|documentar(?:y|ies)|tv|television|episodes?|streaming)\b/);
  return { phrases, isAboutBooks, element };
}

/** Titles in plain text have no element of their own, so this asks which letter the pointer is on. */
export function readAt(x: number, y: number, target: Element): { spot: Spot | null; hunch: Hunch | null } {
  if (target.closest(TYPED)) return { spot: null, hunch: null };
  const under = textAt(x, y);
  const element = under?.node.parentElement;
  const title = element && under.node.data.includes('(') ? spotInWords(under.node.data, under.at, around(element)) : null;
  return title ? { spot: { title, element: element! }, hunch: null } : { spot: null, hunch: hunchAt(target, under) };
}

const META = new RegExp(`^\\(?${YEAR}\\)?(?:\\s*[‧·•|,–-]\\s*(.+))?$`);
const TILE_LINES = 6;
const TILE_LENGTH = 180;

const linesOf = (element: Element): string[] =>
  [element, ...element.querySelectorAll('*')].flatMap((node) =>
    node.childElementCount === 0 && !node.matches('script, style') ? text(node.textContent) || [] : [],
  );

/** The most that can be read around an element while it is still about the same thing. */
function around(element: Element): string {
  let block = element;
  while (block.parentElement && block.parentElement.textContent!.length <= 1500) block = block.parentElement;
  return `${element.ownerDocument.title} ${linesOf(block).join(' ')}`;
}

/** A small tile with a name on one line and a year on the next, as search results lay films out. */
function fromTile(element: Element): SpottedTitle | null {
  if (element.textContent!.length > TILE_LENGTH) return null;
  const lines = linesOf(element);
  if (lines.length > TILE_LINES) return null;
  const years = lines.flatMap((line, i) => (META.test(line) ? [i] : []));
  if (years.length !== 1 || years[0] === 0) return null;
  const [, year, more] = lines[years[0]].match(META)!;
  if (!more && !element.querySelector('img')) return null; // A bare year needs a poster beside it.
  const found = tidy(lines[years[0] - 1]);
  return found && ABOUT_WORKS.test(around(element)) ? { title: found.title, year: Number(year) } : null;
}

/** A name in italics in a filmography, whose year is in a cell of its own, perhaps some rows up. */
function fromTable(element: Element): SpottedTitle | null {
  if (!element.matches('td :is(i, em, cite), th :is(i, em, cite)')) return null;
  const table = element.closest('table')!;
  let row = element.closest('tr') as Element | null;
  let year: string | undefined;
  while (row && !year) {
    year = [...row.children].map((cell) => text(cell.textContent).match(new RegExp(`^${YEAR}\\b`))?.[1]).find(Boolean);
    row = row.previousElementSibling;
  }
  const found = year && tidy(text(element.textContent));
  const headings = [...table.querySelectorAll('th')].slice(0, 12).map((cell) => cell.textContent).join(' ');
  return found && ABOUT_WORKS.test(`${element.ownerDocument.title} ${headings}`)
    ? { title: found.title, year: Number(year) }
    : null;
}

/** What a page is about, and the episode it may be headed with instead. */
type PageWork = SpottedTitle & { partName?: string };
let page: { key: string; works: PageWork[] } | null = null;

const CARDS: [RegExp, MediaType][] = [
  [/^video\.movie$/, 'movie'],
  [/^video\.(?:tv_show|episode)$/, 'tv'],
  [/^books?(?:\.book)?$/, 'book'],
];

/** Most sites say what a page is about for the sake of link previews. */
function sharingCard(doc: Document): SpottedTitle[] {
  const read = (name: string) => text(doc.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content'));
  const type = CARDS.find(([pattern]) => pattern.test(read('og:type').toLowerCase()))?.[1];
  const found = type && tidy(read('og:title').replace(/\s+[|•·–—-]\s+.*$/, ''));
  return found ? [{ ...found, type }] : [];
}

const MARKS: Record<string, MediaType> = { Movie: 'movie', TVSeries: 'tv', Book: 'book' };

function markedUp(doc: Document): SpottedTitle[] {
  return [...doc.querySelectorAll('[itemtype*="schema.org/"]')].slice(0, 40).flatMap((item) => {
    const type = MARKS[item.getAttribute('itemtype')!.split('/').pop()!];
    const name = type && item.querySelector('[itemprop="name"]');
    const found = name && name.closest('[itemtype]') === item && tidy(name.getAttribute('content') ?? name.textContent ?? '');
    return found ? [{ ...found, type }] : [];
  });
}

/** The film or book the page itself is about, by its own structured data. */
function pageWorks(doc: Document, url: URL): PageWork[] {
  const key = `${url.href} ${doc.title}`;
  if (page?.key === key) return page.works;
  const books = detectBookCandidates(doc, url);
  const isOnlyIsbn = ({ evidence }: Pick<(typeof books)[number], 'evidence'>) => evidence.every(({ type }) => type === 'isbn');
  // A page with several is citing books, as any encyclopedia article does, and is not about one.
  const cited = new Set(
    books.filter(isOnlyIsbn).flatMap(({ isbn13 = [], isbn10 = [] }) => [...isbn13, ...isbn10.map((isbn) => toIsbn13(isbn) ?? isbn)]),
  );
  const isOwnIsbn = cited.size === 1 && !url.hostname.endsWith('wikipedia.org');
  const works: PageWork[] = [
    ...sharingCard(doc),
    ...markedUp(doc),
    ...detectScreenPageCandidates(doc, url).map(({ title, year, medium, partName }) => ({ title, year, type: medium, partName })),
    ...books
      .filter(({ title, confidence, evidence }) => title && confidence >= 0.85 && (isOwnIsbn || !isOnlyIsbn({ evidence })))
      .map(({ title, year, isbn13, isbn10 }) => ({ title, year, type: 'book' as const, isbn: isbn13?.[0] ?? isbn10?.[0] })),
  ];
  page = { key, works };
  return works;
}

function fromPage(element: Element, url: URL): SpottedTitle | null {
  const isHeading = element.matches('h1, h2');
  const box = element.getBoundingClientRect();
  const isPoster = element.matches('img') && box.width >= 100 && box.height > box.width * 1.2;
  if (!isHeading && !isPoster) return null;
  const said = normalizeTitleKey(isHeading ? text(element.textContent) : text(element.getAttribute('alt')));
  if (!said) return null;
  const work = pageWorks(element.ownerDocument, url).find(({ title, partName }) =>
    [title, partName].some((name) => {
      const key = normalizeTitleKey(name ?? '');
      return key !== '' && said.includes(key);
    }),
  );
  if (!work) return null;
  const { partName: _, ...title } = work;
  return title;
}

export function spotUnder(start: Element, url: URL): Spot | null {
  if (start.closest(TYPED)) return null;
  let element: Element | null = start;
  for (let step = 0; element && step < MAX_CLIMB; step++, element = above(element)) {
    if (element === element.ownerDocument.body) break;
    const title =
      (element instanceof HTMLAnchorElement ? fromLink(element) : null) ??
      fromTrailer(element) ??
      fromWords(element) ??
      fromByline(element) ??
      fromTable(element) ??
      fromTile(element) ??
      fromPage(element, url);
    if (title) return { title, element: posterIn(element) ?? element };
  }
  return null;
}

/** On a card, the picture is what people see as the thing. */
const posterIn = (element: Element): Element | null => {
  const image = element.matches('img') ? element : element.querySelector('img');
  return image && image.getBoundingClientRect().height > 80 ? image : null;
};
