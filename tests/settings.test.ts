import { describe, expect, it } from 'vitest';
import { changePreferences, settingHandlers } from '@/background/handlers/settings';
import { DEFAULT_PREFS, getDb, getPreferences } from '@/background/storage';
import { MessageType } from '@/shared/types';

const set = settingHandlers[MessageType.SET_PREFERENCES];

describe('settings', () => {
  it('never hand a key back to a page, and store it encrypted', async () => {
    const shown = await set({ llmApiKey: 'sk-secret-1234' });
    expect(shown.llmApiKey).toBe('••••1234');
    expect((await getPreferences()).llmApiKey).toBe('sk-secret-1234');
    expect(JSON.stringify(await (await getDb()).get('preferences', 'user-prefs'))).not.toContain('sk-secret');
  });

  it('do not take the mask for a new key', () => {
    const current = { ...DEFAULT_PREFS, tmdbApiKey: 'real' };
    expect(changePreferences(current, { tmdbApiKey: '••••real', region: 'IN' })).toMatchObject({ tmdbApiKey: 'real', region: 'IN' });
  });

  it('drop the key and the model with the provider they were for', () => {
    const current = { ...DEFAULT_PREFS, llmProvider: 'openai' as const, llmApiKey: 'k', llmModel: 'm' };
    expect(changePreferences(current, { llmProvider: 'gemini' })).toMatchObject({ llmApiKey: '', llmModel: '' });
    expect(changePreferences(current, { llmProvider: 'openai' })).toMatchObject({ llmApiKey: 'k', llmModel: 'm' });
  });

  it.each([{ region: 'India' }, { theme: 'pink' }, { hoverCardsEnabled: 'yes' }, { madeUp: 1 }])('refuse %j', (change) => {
    expect(() => changePreferences(DEFAULT_PREFS, change as never)).toThrow();
  });
});
