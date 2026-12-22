/** Where a book can be read free, heard or borrowed, from Open Library. No key, no account. */
import type { MediaItem, Place } from '@/shared/types';
import { fetchJsonWithTimeout } from './fetchJson';
import { sameWork } from './wiki';

const FIELDS =
  'key,title,author_name,first_publish_year,ebook_access,id_project_gutenberg,id_standard_ebooks,id_librivox';

export interface ReadableDoc {
  key: string;
  title: string;
  author_name?: string[];
  ebook_access?: 'public' | 'borrowable' | 'printdisabled' | 'no_ebook';
  id_project_gutenberg?: string[];
  id_standard_ebooks?: string[];
  id_librivox?: string[];
}

export function placesIn(doc: ReadableDoc): Place[] {
  const { key, ebook_access: access } = doc;
  const [standard] = doc.id_standard_ebooks ?? [];
  const [gutenberg] = doc.id_project_gutenberg ?? [];
  const librivox = doc.id_librivox?.find((id) => /^\d+$/.test(id));
  const page = `https://openlibrary.org${key}`;
  const places: (Place | false | undefined | '')[] = [
    standard && { name: 'Standard Ebooks', how: 'read', url: `https://standardebooks.org/ebooks/${standard}` },
    gutenberg && { name: 'Project Gutenberg', how: 'read', url: `https://www.gutenberg.org/ebooks/${gutenberg}` },
    access === 'public' && !standard && !gutenberg && { name: 'Open Library', how: 'read', url: page },
    librivox && { name: 'LibriVox', how: 'listen', url: `https://librivox.org/search?q=${encodeURIComponent(doc.title)}&search_form=advanced` },
    access === 'borrowable' && { name: 'Open Library', how: 'borrow', url: page },
  ];
  return places.flatMap((place) => place || []);
}

const surname = (name = '') => name.toLowerCase().split(/\s+/).pop();

export async function addReadingPlaces(book: MediaItem): Promise<MediaItem> {
  const key = book.id.match(/^openlibrary_work_(OL\d+W)$/)?.[1];
  const author = book.authors?.[0];
  const query = key ? { q: `key:/works/${key}` } : { title: book.canonicalTitle, ...(author && { author }) };
  const params = new URLSearchParams({ ...query, fields: FIELDS, limit: '5' } as Record<string, string>);
  const data = await fetchJsonWithTimeout<{ docs?: ReadableDoc[] }>(`https://openlibrary.org/search.json?${params}`, 12_000);
  // Without an id, it has to be this title by this author. A near miss is worse than nothing.
  const doc = data?.docs?.find(
    (found) =>
      key ||
      (sameWork({ title: found.title }, book) &&
        (!author || found.author_name?.some((name) => surname(name) === surname(author)))),
  );
  return doc ? { ...book, places: placesIn(doc) } : book;
}
