import { afterEach, describe, expect, it, vi } from 'vitest';
import { addReadingPlaces, placesIn } from '@/background/reading';
import { placesFor } from '@/shared/places';
import { inRegion } from '@/shared/region';
import type { Place } from '@/shared/types';
import { film } from './fixtures/media';

const on = (name: string): Place => ({ name, how: 'watch', url: `https://${name}.example/1` });
const names = (places: Place[]) => places.map(({ name }) => name);

describe('where to watch', () => {
  it('is only a maybe until a source has checked the country', () => {
    const { has, isSure } = placesFor(film('a', { places: [on('Netflix'), on('Hulu')] }), 'IN');
    expect(names(has)).toEqual(['Netflix']);
    expect(isSure).toBe(false);
  });

  it('is what the source says once it has, linked to the page for the title', () => {
    const { has, isSure } = placesFor(
      film('a', {
        places: [on('Netflix'), on('Prime Video')],
        streamingAvailability: [
          { region: 'IN', platform: 'Amazon Prime Video', url: 'https://tmdb.example' },
          { region: 'IN', platform: 'Prime Video', url: 'https://tmdb.example' },
          { region: 'US', platform: 'Netflix' },
        ],
      }),
      'IN',
    );
    expect(has).toEqual([on('Prime Video')]);
    expect(isSure).toBe(true);
  });

  it('always has somewhere to ask, in the right country', () => {
    const ask = (media: Parameters<typeof placesFor>[0], region: string) => placesFor(media, region).ask[0].url;
    expect(ask(film('a', { canonicalTitle: 'Tom & Jerry' }), 'GB')).toBe('https://www.justwatch.com/uk/search?q=Tom%20%26%20Jerry');
    expect(ask(film('a', { providers: [{ provider: 'tmdb', externalId: '49' }] }), 'IN')).toBe(
      'https://www.themoviedb.org/movie/49/watch?locale=IN',
    );
    expect([inRegion('IN'), inRegion('US')]).toEqual(['in India', 'in the United States']);
  });
});

describe('where to read', () => {
  const book = film('openlibrary_work_OL1W', { type: 'book', canonicalTitle: 'Emma', authors: ['Jane Austen'] });
  afterEach(() => vi.unstubAllGlobals());

  it('puts a free copy before a borrowed one, and offers nothing that cannot be opened', () => {
    const doc = { key: '/works/OL1W', title: 'Emma' };
    expect(names(placesIn({ ...doc, ebook_access: 'public', id_standard_ebooks: ['a/emma'], id_project_gutenberg: ['158'], id_librivox: ['99'] }))).toEqual(
      ['Standard Ebooks', 'Project Gutenberg', 'LibriVox'],
    );
    expect(placesIn({ ...doc, ebook_access: 'borrowable' })).toEqual([
      { name: 'Open Library', how: 'borrow', url: 'https://openlibrary.org/works/OL1W' },
    ]);
    expect(placesIn({ ...doc, ebook_access: 'printdisabled' })).toEqual([]);
  });

  it('does not take a book by someone else for this one', async () => {
    const docs = [{ key: '/works/OL2W', title: 'Emma', author_name: ['Someone Else'], ebook_access: 'public' }];
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ docs }))));
    expect((await addReadingPlaces({ ...book, id: 'googlebooks_1' })).places).toBeUndefined();
    expect((await addReadingPlaces(book)).places).toHaveLength(1);
  });
});
