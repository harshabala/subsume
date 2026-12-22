import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiError, buildPrompt, defaultModel, readSuggestions, suggest } from '@/background/ai';
import { DEFAULT_PREFS } from '@/background/storage';
import { seen } from './fixtures/media';

const journal = [seen('Heat', 9, {}, { notes: 'The coffee scene.', loved: ['acting'] })];
const answering = (status: number, body: unknown = {}) =>
  vi.fn().mockResolvedValue({ ok: status === 200, status, json: async () => body });

describe('asking an AI', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends their own words only when they allow it', () => {
    expect(buildPrompt(journal, false, [])).not.toContain('coffee');
    expect(buildPrompt(journal, true, [])).toContain('The coffee scene.');
    expect(buildPrompt(journal, false, [])).toContain('"loved":["acting"]');
  });

  it('reads the list out of whatever surrounds it, and drops rows that are not titles', () => {
    const answer = 'Here:\n```json\n[{"title":"Ran","year":"1985","type":"movie","why":"You loved Heat."},{"title":4},null]\n```';
    expect(readSuggestions(answer)).toEqual([{ title: 'Ran', year: 1985, type: 'movie', why: 'You loved Heat.' }]);
    expect(() => readSuggestions('Sorry, I cannot.')).toThrow(AiError);
  });

  it.each([
    [401, /did not accept that key/],
    [429, /reached your limit/],
    [404, /no longer offers that model/],
    [500, /could not answer \(500\)/],
  ])('explains a %i in words', async (status, message) => {
    vi.stubGlobal('fetch', answering(status));
    const prefs = { ...DEFAULT_PREFS, llmProvider: 'openai' as const, llmApiKey: 'k', llmModel: 'm' };
    await expect(suggest(prefs, journal, [])).rejects.toThrow(message);
  });

  it('keeps the key out of the address', async () => {
    const fetching = answering(200, { candidates: [{ content: { parts: [{ text: '[]' }] } }] });
    vi.stubGlobal('fetch', fetching);
    await suggest({ ...DEFAULT_PREFS, llmProvider: 'gemini', llmApiKey: 'secret', llmModel: 'm' }, journal, []);
    expect(fetching.mock.calls[0][0]).not.toContain('secret');
  });

  it('takes the newest of the preferred family, or whatever there is', () => {
    expect(defaultModel('gemini', ['gemini-9-pro', 'gemini-9-flash', 'gemini-8-flash'])).toBe('gemini-9-flash');
    expect(defaultModel('openai', ['something-else'])).toBe('something-else');
    expect(defaultModel('openai', [])).toBeUndefined();
  });
});
