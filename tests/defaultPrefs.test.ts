import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFS } from '@/background/storage';

describe('a new install', () => {
  it('offers to add from pages, and keeps the journal from the AI until told otherwise', () => {
    expect(DEFAULT_PREFS.hoverCardsEnabled).toBe(true);
    expect(DEFAULT_PREFS.llmReadsNotes).toBe(false);
    expect(DEFAULT_PREFS.llmApiKey).toBeUndefined();
  });
});
