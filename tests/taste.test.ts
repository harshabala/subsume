import { describe, expect, it } from 'vitest';
import { predict, rank, readTaste } from '@/background/taste';
import { film, seen } from './fixtures/media';

const by = (name: string) => ({ credits: { directors: [name] } });
const imdb = (score: number) => ({ ratings: [{ provider: 'imdb' as const, score }] });

const journal = [
  seen('Heat', 9.5, by('Mann')),
  seen('Thief', 9, by('Mann')),
  seen('Dull', 3, by('Hack')),
  seen('Duller', 2, by('Hack')),
];

describe('taste', () => {
  it('scores a favourite director above one they dislike, and says why', () => {
    const taste = readTaste(journal);
    const good = predict(film('Collateral', by('Mann')), taste);
    const bad = predict(film('Dullest', by('Hack')), taste);
    expect(good.score).toBeGreaterThan(bad.score + 2);
    expect(good.reason).toBe('Mann directed Heat. You gave it 9.5.');
    expect(good.because).toEqual({ mediaId: 'Heat', title: 'Heat', rating: 9.5 });
  });

  it('gives the credit to whoever made the part they praised', () => {
    const credits = { directors: ['Someone'], camera: ['Deakins'] };
    const praising = (loved: ('look' | 'directing')[]) =>
      readTaste([seen('A', 8, { credits }, { loved }), seen('B', 7), seen('C', 6)]);
    const shotByDeakins = film('New', { credits: { camera: ['Deakins'] } });
    expect(predict(shotByDeakins, praising(['look'])).score).toBeGreaterThan(
      predict(shotByDeakins, praising(['directing'])).score,
    );
  });

  it('learns how far they stand from the crowd', () => {
    const harsh = readTaste(['a', 'b', 'c', 'd'].map((id) => seen(id, 5, imdb(8))));
    const kind = readTaste(['a', 'b', 'c', 'd'].map((id) => seen(id, 9, imdb(8))));
    expect(harsh.againstCrowd).toBeLessThan(-1);
    expect(kind.againstCrowd).toBeGreaterThan(0.4);
    expect(predict(film('New', imdb(8)), harsh).score).toBeLessThan(predict(film('New', imdb(8)), kind).score);
  });

  it('never promises a perfect ten or less than one', () => {
    const all = (rating: number) =>
      readTaste(Array.from({ length: 30 }, (_, i) => seen(`f${i}`, rating, { ...by('X'), genres: ['Drama'] })));
    const same = film('New', { ...by('X'), genres: ['Drama'], ...imdb(9.9) });
    expect(predict(same, all(10)).score).toBeLessThan(10);
    expect(predict(film('New', { ...by('X'), ...imdb(1) }), all(1)).score).toBeGreaterThanOrEqual(1);
  });

  it('claims to know them only once they have rated three', () => {
    expect(predict(film('New'), readTaste(journal.slice(0, 2))).personal).toBe(false);
    expect(predict(film('New'), readTaste(journal.slice(0, 3))).personal).toBe(true);
  });

  it('drops the samples as soon as they rate something', () => {
    const samples = journal.map((pair) => ({ ...pair, library: { ...pair.library, sample: true } }));
    expect(predict(film('New', by('Mann')), readTaste(samples)).reason).toContain('The sample journal gave it');
    expect(readTaste([...samples, seen('Mine', 6)]).traits.has('directors:mann')).toBe(false);
  });

  it('counts giving up as a bad sign', () => {
    const gaveUp = seen('Slog', 0, by('Slow'), { status: 'abandoned', userRating: undefined });
    const taste = readTaste([...journal, gaveUp]);
    expect(predict(film('New', by('Slow')), taste).score).toBeLessThan(predict(film('New', by('Unknown')), taste).score);
  });

  it('puts the best first without one maker filling the front', () => {
    const item = (id: string, score: number, name: string) => ({
      media: film(id, by(name)),
      taste: { score, personal: true, reason: '' },
    });
    const order = rank([item('a', 9, 'Mann'), item('b', 8.9, 'Mann'), item('c', 8.8, 'Mann'), item('d', 8.5, 'Varda')]);
    expect(order.map(({ media }) => media.id)).toEqual(['a', 'd', 'b', 'c']);
  });
});
