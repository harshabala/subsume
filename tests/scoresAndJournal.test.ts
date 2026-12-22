import { describe, expect, it } from 'vitest';
import { applyChange } from '@/background/handlers/journal';
import { cleanParts, creditsOf, partsFor, synopsisOf } from '@/shared/journal';
import { crowdScore, publicScores } from '@/shared/scores';
import { entry, film } from './fixtures/media';

describe('public scores', () => {
  const ratings = [
    { provider: 'metacritic' as const, score: 82 },
    { provider: 'rt' as const, score: 94 },
    { provider: 'imdb' as const, score: 8.3 },
  ];

  it('share one scale and read as each site prints them', () => {
    expect(publicScores({ ratings }).map(({ name, score, shown }) => [name, score.toFixed(1), shown])).toEqual([
      ['IMDb', '8.3', '8.3'],
      ['Rotten Tomatoes', '9.4', '94%'],
      ['Metacritic', '8.2', '82'],
    ]);
    expect(crowdScore({ ratings })).toBeCloseTo(8.63, 2);
  });

  it('say nothing when nobody has', () => {
    expect(crowdScore({ ratings: [{ provider: 'imdb', score: 0 }] })).toBeNull();
  });
});

describe('a journal entry', () => {
  it('becomes seen when it is scored, and remembers each score', () => {
    const first = applyChange(entry('a', { status: 'to-watch' }), { rating: 7 }, 10);
    expect(first).toMatchObject({ status: 'watched', userRating: 7, contemplatedAt: 10 });
    const second = applyChange(first, { rating: 9 }, 20);
    expect(second.ratingHistory).toEqual([{ rating: 7, at: 10 }, { rating: 9, at: 20 }]);
    expect(second.contemplatedAt).toBe(10);
  });

  it('is the owner\'s once they touch it', () => {
    expect(applyChange(entry('a', { sample: true }), { notes: 'Mine now.' }).sample).toBeUndefined();
  });

  it('never has a part both work and fail', () => {
    const next = applyChange(entry('a'), { loved: ['music'], missed: ['music', 'pace'] });
    expect(next.loved).toEqual(['music']);
    expect(next.missed).toEqual(['pace']);
  });

  it('ignores a score or a status that makes no sense', () => {
    const next = applyChange(entry('a', { status: 'watching' }), { rating: 42, status: 'nope' as never });
    expect(next.userRating).toBeUndefined();
    expect(next.status).toBe('watching');
  });

  it('forgets when it was finished if it goes back on the pile', () => {
    expect(applyChange(entry('a', { contemplatedAt: 5 }), { status: 'to-watch' }).contemplatedAt).toBeUndefined();
  });
});

describe('credits', () => {
  it('are read from the lines our own catalogue keeps in the overview', () => {
    const media = film('a', { overview: 'A story.\n\n• Directed by: Mani Ratnam\n• Music by: Ilaiyaraaja' });
    expect(creditsOf(media)).toEqual({ directors: ['Mani Ratnam'], composers: ['Ilaiyaraaja'] });
    expect(synopsisOf(media)).toBe('A story.');
  });

  it('never take a biography for a name', () => {
    expect(creditsOf(film('a', { wikidataDirectorBio: `Someone ${'who made films '.repeat(9)}` })).directors).toBeUndefined();
  });

  it('ask a book about ideas and a film about acting', () => {
    expect(partsFor('book')).toContain('ideas');
    expect(partsFor('book')).not.toContain('acting');
    expect(cleanParts(['music', 'music', 'nonsense', 4])).toEqual(['music']);
  });
});
