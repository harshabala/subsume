import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { pickKnown, readKnown } from '@/background/knownTitles';
import { phrasesAt, spotInWords, spotUnder } from '@/content/spot';

/** What someone rests on in a day of reading: [what it is, html, where the pointer is, what it names, page title, address]. */
type Case = [what: string, html: string, at: string, names: object | null, title?: string, url?: string];

const spot = ([what, html, at, , title = 'A page', url = `https://example.com/${encodeURIComponent(what)}`]: Case) => {
  document.title = title;
  document.head.innerHTML = '';
  document.body.innerHTML = html;
  return spotUnder(document.querySelector(at)!, new URL(url))?.title ?? null;
};
const link = (href: string, words: string) => `<a href="${href}">${words}</a>`;
const json = (data: object) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;

const FOUND: Case[] = [
  ['a book on Amazon', link('https://www.amazon.in/Dune-Frank-Herbert/dp/0441172717/ref=x', 'Dune'), 'a', { title: 'Dune', type: 'book', isbn: '0441172717' }],
  ['a book in a shop that has its ISBN in the address', link('https://bookshop.org/p/books/dune/9780441172719', 'Dune'), 'a', { title: 'Dune', type: 'book', isbn: '9780441172719' }],
  ['a book on The StoryGraph', link('https://app.thestorygraph.com/books/0b1f2c3d-aaaa-bbbb-cccc-1234567890ab', 'Dune'), 'a', { title: 'Dune', type: 'book' }],
  ['a book on Google Books', link('https://www.google.com/books/edition/Dune/B1hSG45JCX4C', 'Dune'), 'a', { title: 'Dune', type: 'book' }],
  ['an audiobook', link('https://www.audible.in/pd/Dune-Audiobook/B002V1OF70', 'Dune'), 'a', { title: 'Dune', type: 'book' }],
  ['a series on TVmaze', link('https://www.tvmaze.com/shows/179/the-wire', 'The Wire'), 'a', { title: 'The Wire', type: 'tv' }],
  ['a film on BookMyShow', link('https://in.bookmyshow.com/movies/chennai/vikram/ET00323848', 'Vikram'), 'a', { title: 'Vikram', type: 'movie' }],
  ['a series on SonyLIV', link('https://www.sonyliv.com/shows/scam-1992-1700000542', 'Scam 1992'), 'a', { type: 'tv' }],
  ['a series on Crunchyroll', link('https://www.crunchyroll.com/series/GRDV0019R/jujutsu-kaisen', 'Jujutsu Kaisen'), 'a', { title: 'Jujutsu Kaisen', type: 'tv' }],
  ['a documentary on Wikipedia', link('https://en.wikipedia.org/wiki/13th_(2016_documentary)', '13th'), 'a', { title: '13th', type: 'movie' }],
  ['a trailer', '<h1>Dune: Part Two | Official Trailer</h1>', 'h1', { title: 'Dune: Part Two' }, 'YouTube'],
  ['a trailer with the cast after it', link('https://www.youtube.com/watch?v=x', 'Vikram - Official Trailer | Kamal Haasan | Lokesh'), 'a', { title: 'Vikram' }, 'YouTube'],
  ['a trailer with its year', '<h3>PARASITE Official Trailer (2019) Bong Joon Ho</h3>', 'h3', { title: 'PARASITE', year: 2019 }, 'YouTube'],
  ['a trailer for a documentary', '<h3>Free Solo - Trailer | National Geographic</h3>', 'h3', { title: 'Free Solo' }, 'YouTube'],
  ['a book in italics with its author', '<p>Read this novel: <em>The God of Small Things</em> by Arundhati Roy.</p>', 'em', { title: 'The God of Small Things', type: 'book', author: 'Arundhati Roy' }],
  ['a page that only has a sharing card', '<meta property="og:type" content="video.movie"><meta property="og:title" content="Charulata (1964)"><h1>Charulata</h1>', 'h1', { title: 'Charulata', type: 'movie' }],
  ['a book page that only has a sharing card', '<meta property="og:type" content="books.book"><meta property="og:title" content="Sapiens"><h1>Sapiens</h1>', 'h1', { title: 'Sapiens', type: 'book' }],
  ['a publisher\'s page with one ISBN on it', '<h1>Dune</h1><p>Paperback, publisher Ace, ISBN 978-0-441-17271-9.</p>', 'h1', { title: 'Dune', type: 'book', isbn: '9780441172719' }],
  ['a page marked up the older way', '<div itemscope itemtype="http://schema.org/Movie"><h1 itemprop="name">Nayakan</h1></div>', 'h1', { title: 'Nayakan', type: 'movie' }],
  ['a review of a film', `${json({ '@type': 'Review', itemReviewed: { '@type': 'Movie', name: 'Heat' } })}<h1>Heat review: cops and robbers</h1>`, 'h1', { title: 'Heat', type: 'movie' }],
  ['an episode, by its series', `${json({ '@type': 'TVEpisode', name: 'Middle Ground', partOfSeries: { '@type': 'TVSeries', name: 'The Wire' } })}<h1>The Wire: Middle Ground</h1>`, 'h1', { title: 'The Wire', type: 'tv' }],
  ['a page in Tamil', `${json({ '@type': 'Movie', name: 'நாயகன்' })}<h1>நாயகன்</h1>`, 'h1', { title: 'நாயகன்', type: 'movie' }],
  ['a Wikipedia film with nothing in brackets', '<h1>Inception</h1><table class="infobox vevent"><tr><th>Directed by</th><td>Christopher Nolan</td></tr><tr><th>Release date</th><td>July 16, 2010</td></tr></table>', 'h1', { title: 'Inception', year: 2010, type: 'movie' }, 'Inception - Wikipedia', 'https://en.wikipedia.org/wiki/Inception'],
  ['a Wikipedia series with nothing in brackets', '<h1>The Wire</h1><table class="infobox vevent"><tr><th>Created by</th><td>David Simon</td></tr><tr><th>No. of seasons</th><td>5</td></tr></table>', 'h1', { title: 'The Wire', type: 'tv' }, 'The Wire - Wikipedia', 'https://en.wikipedia.org/wiki/The_Wire'],
];

const QUIET: Case[] = [
  ['an ordinary video', `${json({ '@type': 'VideoObject', name: 'How I make dosa' })}<h1>How I make dosa</h1>`, 'h1', null, 'How I make dosa - YouTube'],
  ['advice about trailers', '<h1>How to back up a trailer</h1>', 'h1', null, 'YouTube'],
  ['a caravan for sale', '<h3>2019 utility trailer, good tyres</h3>', 'h3', null, 'Classifieds'],
  ['something else on Amazon', link('https://www.amazon.in/USB-Cable/dp/B07XYZ1234', 'USB cable'), 'a', null],
  ['a song in italics', '<p>I had <em>Hallelujah</em> by Leonard Cohen on repeat.</p>', 'em', null, 'Songs'],
  ['a person on Wikipedia', '<h1>Mani Ratnam</h1><table class="infobox"><tr><th>Born</th><td>1956</td></tr></table>', 'h1', null, 'Mani Ratnam - Wikipedia', 'https://en.wikipedia.org/wiki/Mani_Ratnam'],
  ['an article that cites a book', '<h1>Photosynthesis</h1><p>Campbell, <cite>Biology</cite>, publisher Pearson, ISBN 978-0-321-73975-9.</p>', 'h1', null, 'Photosynthesis - Wikipedia', 'https://en.wikipedia.org/wiki/Photosynthesis'],
  ['an essay that cites two books', '<h1>On plants</h1><p>Books: ISBN 978-0-321-73975-9 and ISBN 978-0-441-17271-9, two paperback editions.</p>', 'h1', null],
  ['a phone number in an address', link('https://example.com/call/9780000000000', 'Call us'), 'a', null],
];

describe('a day of reading', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });
  it.each(FOUND)('knows %s', (...one) => expect(spot(one)).toMatchObject(one[3]!));
  it.each(QUIET)('says nothing about %s', (...one) => expect(spot(one)).toBeNull());
});

describe('a title in the middle of a sentence', () => {
  const at = (words: string, under: string, about = 'film') => spotInWords(words, words.indexOf(under) + 1, about);

  it('is the capitals before the year', () => {
    expect(at('I finally saw Before Sunrise (1995) last night', 'Sunrise')).toEqual({ title: 'Before Sunrise', year: 1995 });
    expect(at('Rewatched The Lord of the Rings (2001), still great', 'Lord')).toEqual({ title: 'The Lord of the Rings', year: 2001 });
    expect(at('Heat (1995) and Thief (1981)', 'Thief')).toEqual({ title: 'Thief', year: 1981 });
  });

  it('is only the one under the pointer, where films or books are talked about', () => {
    expect(at('I finally saw Heat (1995) last night', 'last')).toBeNull();
    expect(at('The Treaty of Lisbon (2007) was signed', 'Lisbon', 'politics')).toBeNull();
    expect(at('it cost me a lot (2019)', 'lot')).toBeNull();
  });
});

describe('a well-known title with nothing beside it', () => {
  const known = readKnown(readFileSync('src/assets/known-titles.txt', 'utf8'));
  const at = (words: string, under: string, isAboutBooks = false) =>
    pickKnown(known, phrasesAt(words, words.indexOf(under) + 1), isAboutBooks);

  it.each([
    ['I watched Taxi Driver again last night', 'Driver', 'Taxi Driver'],
    ['We saw The Silence of the Lambs, then went home', 'of', 'The Silence of the Lambs'],
    ['Christopher Nolan’s The Dark Knight holds up', 'Dark', 'The Dark Knight'],
    ['Have you seen The Good, the Bad and the Ugly?', 'Bad', 'The Good, the Bad and the Ugly'],
    ['Nothing beats Breaking Bad.', 'Breaking', 'Breaking Bad'],
    ['The best is Dilwale Dulhania Le Jayenge', 'Dulhania', 'Dilwale Dulhania Le Jayenge'],
    ['Start with An Inconvenient Truth if you must', 'Truth', 'An Inconvenient Truth'],
  ])('is found in "%s"', (words, under, title) => expect(at(words, under)).toMatchObject({ title }));

  it('is left alone when it is only part of something else, or only a word', () => {
    expect(at('I watched Taxi Driver again last night', 'night')).toBeNull();
    expect(at('The heat was terrible', 'heat')).toBeNull();
    expect(at('Heat was terrible', 'Heat')).toBeNull();
    expect(at('He drove past the Taxi Driver Association', 'Taxi')).toBeNull();
    expect(at('she was breaking bad habits', 'breaking')).toBeNull();
  });

  it('is a book where books are the subject', () => {
    expect(at('I read The Lord of the Rings', 'Lord', true)).toMatchObject({ type: 'book' });
  });
});
