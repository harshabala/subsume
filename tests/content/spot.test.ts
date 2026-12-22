import { beforeEach, describe, expect, it } from 'vitest';
import { spotUnder } from '@/content/spot';

const HERE = new URL('https://example.com/blog/post');
const find = (html: string, selector: string, url = HERE) => {
  document.body.innerHTML = html;
  return spotUnder(document.querySelector(selector)!, url)?.title ?? null;
};

describe('what is under the pointer', () => {
  beforeEach(() => {
    document.title = 'A post';
    document.head.innerHTML = '';
  });

  it.each([
    ['https://www.imdb.com/title/tt0113277/', 'Heat', undefined],
    ['https://letterboxd.com/film/heat-1995/', 'Heat', 'movie'],
    ['https://www.rottentomatoes.com/tv/the_wire', 'The Wire', 'tv'],
    ['https://www.themoviedb.org/tv/1438-the-wire', 'The Wire', 'tv'],
    ['https://www.goodreads.com/book/show/13651.The_Dispossessed', 'The Dispossessed', 'book'],
    ['https://en.wikipedia.org/wiki/Heat_(1995_film)', 'Heat', 'movie'],
  ])('knows a link to %s', (href, title, type) => {
    expect(find(`<a href="${href}"><b>${title}</b></a>`, 'b')).toMatchObject({ title, type });
  });

  it('reads the address when the link is only a picture', () => {
    expect(find('<a href="https://letterboxd.com/film/heat-1995/"><img></a>', 'img')).toEqual({
      title: 'Heat',
      year: 1995,
      type: 'movie',
    });
  });

  it('does not take a button for a title', () => {
    expect(find('<a href="https://www.imdb.com/title/tt0113277/">See more</a>', 'a')).toBeNull();
  });

  it('reads "Title (Year)" only where films or books are being talked about', () => {
    expect(find('<p>His best film is <i>Heat</i> (1995), I think.</p>', 'i')).toEqual({ title: 'Heat', year: 1995 });
    expect(find('<p>The treaty of <i>Lisbon</i> (2007) was signed.</p>', 'i')).toBeNull();
    expect(find('<p>My favourite film is about <i>heat</i>.</p>', 'i')).toBeNull();
  });

  it('knows the film a page is about from its own data', () => {
    document.head.innerHTML = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Movie',
      name: 'Nayakan',
      datePublished: '1987-10-21',
    })}</script>`;
    document.title = 'Nayakan';
    expect(find('<h1>Nayakan</h1>', 'h1', new URL('https://example.com/films/nayakan'))).toMatchObject({
      title: 'Nayakan',
      type: 'movie',
    });
  });

  it.each([
    ['<div role="link"><div><img></div><div>Vikram</div><div>2022</div></div>', 'img', 'Vikram', 2022],
    ['<a href="/search?q=Vikram"><span>Vikram</span><span>2022 ‧ Action/Thriller ‧ 2h 55m</span></a>', 'span', 'Vikram', 2022],
  ])('reads a tile in search results', (html, selector, title, year) => {
    document.title = 'kamal haasan movies - Google Search';
    expect(find(html, selector, new URL('https://www.google.com/search'))).toEqual({ title, year });
  });

  it('takes a heading beside the tiles as a sign of what they are', () => {
    document.title = 'kamal haasan - Google Search';
    const html = '<section><h2>Movies</h2><a href="/search?q=Nayakan"><img><div>Nayakan</div><div>1987</div></a></section>';
    expect(find(html, 'img')).toEqual({ title: 'Nayakan', year: 1987 });
  });

  it('does not take any two lines for a film', () => {
    document.title = 'Annual reports';
    expect(find('<a href="/r"><img><span>Annual report</span><span>2022</span></a>', 'span')).toBeNull();
    document.title = 'Film news';
    expect(find('<a href="/r"><span>Our year in review</span><span>2022</span></a>', 'span')).toBeNull();
  });

  it('finds the year of a film in a filmography, even when films share it', () => {
    const table =
      '<table><tr><th>Year</th><th>Film</th></tr><tr><td rowspan="2">1987</td><td><i><a href="/wiki/Nayakan">Nayakan</a></i></td></tr>' +
      '<tr><td><i id="second">Pushpaka Vimana</i></td></tr></table>';
    expect(find(table, 'a')).toEqual({ title: 'Nayakan', year: 1987 });
    expect(find(table, '#second')).toEqual({ title: 'Pushpaka Vimana', year: 1987 });
  });

  it('stays out of what people type and of code', () => {
    const link = '<a href="https://letterboxd.com/film/heat-1995/">Heat</a>';
    expect(find(`<div contenteditable="true">${link}</div>`, 'a')).toBeNull();
    expect(find(`<pre>${link}</pre>`, 'a')).toBeNull();
  });
});
