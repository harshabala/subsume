import { describe, expect, it } from 'vitest';
import { findTyped, fromRuler, groupsOf, placeOf, sortBy, toRuler } from '@/ui/lib/order';
import { entry, film } from './fixtures/media';

const item = (canonicalTitle: string, year?: number, director?: string, userRating?: number) => ({
  media: film(canonicalTitle, { canonicalTitle, year, ...(director && { credits: { directors: [director] } }) }),
  library: entry(canonicalTitle, { userRating }),
});
const titles = (items: ReturnType<typeof item>[]) => items.map(({ media }) => media.canonicalTitle);
const names = (groups: { name: string }[]) => groups.map(({ name }) => name);

const shelf = [
  item('The Thing', 1982, 'John Carpenter', 9),
  item('96', 2018, 'C. Prem Kumar', 8.5),
  item('Élite Squad', 2007, 'José Padilha'),
  item('Halloween', 1978, 'John Carpenter', 8),
  item('A Trip to the Moon', 1902),
  item('Dracula', 1897, 'Bram Stoker'),
];

describe('the order of the shelf', () => {
  it('files titles without their first article or accents, and numbers after Z', () => {
    const sorted = sortBy(shelf, 'title');
    expect(titles(sorted)).toEqual(['Dracula', 'Élite Squad', 'Halloween', 'The Thing', 'A Trip to the Moon', '96']);
    expect(groupsOf(sorted, 'title')).toEqual([
      { name: 'D', start: 0, count: 1 },
      { name: 'E', start: 1, count: 1 },
      { name: 'H', start: 2, count: 1 },
      { name: 'T', start: 3, count: 2 },
      { name: '#', start: 5, count: 1 },
    ]);
  });

  it('gathers years into decades, with what has no year last', () => {
    const sorted = sortBy([item('Lost', undefined), ...shelf], 'year');
    expect(names(groupsOf(sorted, 'year'))).toEqual(['Older', '1900s', '1970s', '1980s', '2000s', '2010s', 'No year']);
    expect(placeOf(sorted[2], 'year')).toBe('1978');
  });

  it('goes by surname, then by title, and by best score first', () => {
    expect(titles(sortBy(shelf, 'maker'))).toEqual(['Halloween', 'The Thing', '96', 'Élite Squad', 'Dracula', 'A Trip to the Moon']);
    expect(names(groupsOf(sortBy(shelf, 'score'), 'score'))).toEqual(['9', '8', 'No score']);
  });

  it('keeps the small words of a surname with it', () => {
    const makers = ['Ursula K. Le Guin', 'Brian De Palma', 'Ang Lee', 'Gus Van Sant'];
    const sorted = sortBy(makers.map((name) => item(name, 2000, name)), 'maker');
    expect(titles(sorted)).toEqual(['Brian De Palma', 'Ursula K. Le Guin', 'Ang Lee', 'Gus Van Sant']);
  });

  it('finds what was typed, or the nearest thing after it', () => {
    const byTitle = sortBy(shelf, 'title');
    const typed = (text: string) => byTitle[findTyped(byTitle, 'title', text)].media.canonicalTitle;
    expect([typed('t'), typed('tr'), typed('f'), typed('9'), typed('z')]).toEqual(['The Thing', 'A Trip to the Moon', 'Halloween', '96', '96']);
    const byYear = sortBy(shelf, 'year');
    const year = (text: string) => byYear[findTyped(byYear, 'year', text)].media.year;
    expect([year('197'), year('1990'), year('2018')]).toEqual([1978, 2007, 2018]);
  });

  it('gives every name the same room on the ruler, there and back', () => {
    const groups = groupsOf(sortBy(shelf, 'title'), 'title');
    for (let i = 0; i < shelf.length; i++) expect(fromRuler(groups, toRuler(groups, i))).toBeCloseTo(i);
    expect(Math.round(toRuler(groups, 4))).toBe(3);
  });
});
