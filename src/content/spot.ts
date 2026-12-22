/**
 * Works out whether the thing under the pointer names a film, a series or a book. It runs only
 * when the pointer rests on something, reads only what is around it, and sends nothing anywhere.
 */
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
  [/(^|\.)hotstar\.com$/, /\/(?:movies|shows)\/([^/]+)\//],
  [/^tv\.apple\.com$/, /\/movie\/([^/]+)\//, 'movie'],
  [/^tv\.apple\.com$/, /\/show\/([^/]+)\//, 'tv'],
  [/(^|\.)goodreads\.com$/, /^\/(?:[a-z]{2}\/)?book\/show\/\d+(?:[.-]([^/]+))?/, 'book'],
  [/(^|\.)openlibrary\.org$/, /^\/(?:works|books)\/OL\w+(?:\/([^/]+))?/, 'book'],
  [/(^|\.)wikipedia\.org$/, /^\/wiki\/([^/:]+?)_\((?:\d{4}_)?(?:\w+_)?film\)$/, 'movie'],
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

function fromLink(link: HTMLAnchorElement): SpottedTitle | null {
  let url: URL;
  try {
    url = new URL(link.href);
  } catch {
    return null;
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

let page: { key: string; works: SpottedTitle[] } | null = null;

/** The film or book the page itself is about, by its own structured data. */
function pageWorks(doc: Document, url: URL): SpottedTitle[] {
  const key = `${url.href} ${doc.title}`;
  if (page?.key === key) return page.works;
  const works: SpottedTitle[] = [
    ...detectScreenPageCandidates(doc, url).map(({ title, year, medium }) => ({ title, year, type: medium })),
    ...detectBookCandidates(doc, url)
      .filter(({ title, confidence }) => title && confidence >= 0.85)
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
  return (
    pageWorks(element.ownerDocument, url).find(({ title }) => {
      const key = normalizeTitleKey(title);
      return key !== '' && said.includes(key);
    }) ?? null
  );
}

export function spotUnder(start: Element, url: URL): Spot | null {
  if (start.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], code, pre')) return null;
  let element: Element | null = start;
  for (let step = 0; element && step < MAX_CLIMB; step++, element = element.parentElement) {
    if (element === element.ownerDocument.body) break;
    const title =
      (element instanceof HTMLAnchorElement ? fromLink(element) : null) ?? fromWords(element) ?? fromPage(element, url);
    if (title) return { title, element: posterIn(element) ?? element };
  }
  return null;
}

/** On a card, the picture is what people see as the thing. */
const posterIn = (element: Element): Element | null => {
  const image = element.matches('img') ? element : element.querySelector('img');
  return image && image.getBoundingClientRect().height > 80 ? image : null;
};
