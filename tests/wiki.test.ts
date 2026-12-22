import { describe, expect, it } from 'vitest';
import { applyFacts, identityOf, remakeOf, sameWork, workFromPage, type WikiPage } from '@/background/wiki';
import { mergeResults } from '@/background/lookup';
import { film } from './fixtures/media';

const page = (title: string, description: string, more: Partial<WikiPage> = {}): WikiPage => ({
  title,
  description,
  pageprops: { wikibase_item: 'Q1' },
  ...more,
});

describe('a Wikipedia page', () => {
  it.each([
    ['Heat (1995 film)', '1995 film by Michael Mann', { canonicalTitle: 'Heat', type: 'movie', year: 1995 }],
    ['The Wire', 'American crime drama television series (2002–2008)', { type: 'tv', year: 2002 }],
    ['The Dispossessed', '1974 novel by Ursula K. Le Guin', { type: 'book', authors: ['Ursula K. Le Guin'] }],
    ['Free Solo', '2018 documentary film', { type: 'movie', genres: ['Documentary'] }],
  ])('%s is a work', (title, description, expected) => {
    expect(workFromPage(page(title, description))).toMatchObject(expected);
  });

  it.each([
    ['Michael Mann', 'American film director'],
    ['List of films of 1995', 'Wikimedia list article'],
    ['Photosynthesis', 'Biological process'],
    ['Dune (franchise)', 'American film franchise'],
  ])('%s is not', (title, description) => {
    expect(workFromPage(page(title, description))).toBeNull();
  });

  it('credits the maker it names', () => {
    expect(workFromPage(page('Heat', '1995 film by Michael Mann'))?.credits).toEqual({ directors: ['Michael Mann'] });
  });
});

describe('Wikidata', () => {
  it('fills in people and scores, and leaves grades out', () => {
    const full = applyFacts(film('Heat', { ratings: [{ provider: 'imdb', score: 8.3 }] }), [
      { kind: 'directors', value: 'Michael Mann' },
      { kind: 'camera', value: 'Q999' },
      { kind: 'genres', value: 'crime film' },
      { kind: 'imdb', value: 'tt0113277' },
      { kind: 'score', value: '88%', site: 'Q105584', method: 'Q108403393' },
      { kind: 'score', value: '7/10', site: 'Q37312' },
      { kind: 'score', value: 'A−', site: 'Q150248' },
    ]);
    expect(full.credits?.directors).toEqual(['Michael Mann']);
    expect(full.credits?.camera).toBeUndefined();
    expect(full.genres).toEqual(['Crime']);
    expect(full.ratings).toEqual([{ provider: 'imdb', score: 8.3 }, { provider: 'rt', score: 88 }]);
    expect(identityOf(full)).toEqual({ property: 'P345', value: 'tt0113277' });
  });

  it('only trusts an id that names the exact work', () => {
    expect(identityOf(film('wiki_Q42'))).toEqual({ property: null, value: 'Q42' });
    expect(identityOf(film('x', { providers: [{ provider: 'imdb', externalId: 'nm0000520' }] }))).toBeNull();
  });
});

describe('one work, many sources', () => {
  it('is the same with other punctuation or a year either side, and not otherwise', () => {
    const wallE = film('w', { canonicalTitle: 'WALL·E', year: 2008 });
    expect(sameWork({ title: 'Wall-E', year: 2009 }, wallE)).toBe(true);
    expect(sameWork({ title: 'Wall-E', year: 2015 }, wallE)).toBe(false);
  });

  it('is one row, with whichever poster there is', () => {
    const rows = mergeResults([
      [film('a', { canonicalTitle: 'Dune', year: 2021 })],
      [film('b', { canonicalTitle: 'Dune', year: 2021, posterUrl: 'p.jpg' }), film('c', { canonicalTitle: 'Dune', year: 1984 })],
    ]);
    expect(rows.map(({ id, posterUrl }) => [id, posterUrl])).toEqual([['a', 'p.jpg'], ['c', '']]);
  });
});

describe('a remake', () => {
  it.each([
    ["A remake of Shankar's 1999 Tamil-language film Mudhalvan, it focuses on a cameraman.", 'Mudhalvan', 1999],
    ['It is a remake of the 1993 Malayalam-language film Manichitrathazhu written by Madhu Muttam.', 'Manichitrathazhu', 1993],
    ['It is a remake of the 1997 Spanish film Open Your Eyes, which was written by two people.', 'Open Your Eyes', 1997],
    ['It is a remake of the 1997 Norwegian film of the same name.', 'This one', 1997],
  ])('names the film that came first: %s', (overview, title, year) => {
    expect(remakeOf(film('This one', { overview }))).toEqual({ title, year });
  });

  it('is not the film that was remade', () => {
    const overview = 'The film was later remade in Hindi as Nayak: The Real Hero (2001) by the same director.';
    expect(remakeOf(film('Mudhalvan', { overview }))).toBeNull();
  });
});
