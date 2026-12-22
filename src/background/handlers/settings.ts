import type { MessageHandlers } from '@/shared/contract';
import { SENSITIVE_PREF_KEYS } from '@/shared/keyCrypto';
import { MessageType, type UserPreferences } from '@/shared/types';
import { listModels } from '../ai';
import { setGoogleBooksApiKey } from '../googleBooks';
import { setOmdbApiKey } from '../omdb';
import { getPreferences, savePreferences } from '../storage';
import { setTmdbApiKey } from '../tmdb';

const KEYS: readonly (keyof UserPreferences)[] = SENSITIVE_PREF_KEYS;
const MASK = '••••';

/** Pages show that a key is there and how it ends, never the key. */
function masked(prefs: UserPreferences): UserPreferences {
  const shown: Record<string, unknown> = { ...prefs };
  for (const key of KEYS) {
    const value = shown[key];
    if (typeof value === 'string' && value) shown[key] = MASK + value.slice(-4);
  }
  return shown as unknown as UserPreferences;
}

const isText = (value: unknown) => typeof value === 'string';
const isFlag = (value: unknown) => typeof value === 'boolean';
const oneOf =
  (...allowed: string[]) =>
  (value: unknown) =>
    allowed.includes(value as string);

const CHECKS: { [K in keyof UserPreferences]-?: (value: unknown) => boolean } = {
  theme: oneOf('dark', 'light', 'system'),
  region: (value) => typeof value === 'string' && /^[A-Z]{2}$/.test(value),
  hoverCardsEnabled: isFlag,
  disabledDomains: (value) => Array.isArray(value) && value.every(isText),
  llmProvider: oneOf('openai', 'anthropic', 'gemini'),
  llmApiKey: isText,
  llmModel: isText,
  llmReadsNotes: isFlag,
  llmSecondaryApiKey: isText,
  tmdbApiKey: isText,
  omdbApiKey: isText,
  googleBooksApiKey: isText,
};

export function changePreferences(
  current: UserPreferences,
  change: Partial<UserPreferences>,
): UserPreferences {
  const next: Record<string, unknown> = { ...current };
  for (const [name, value] of Object.entries(change)) {
    const isValid = CHECKS[name as keyof UserPreferences];
    if (!isValid?.(value)) throw new Error(`${name} cannot be set to that.`);
    if (typeof value === 'string' && value.startsWith(MASK)) continue; // The mask, sent back.
    next[name] = typeof value === 'string' ? value.trim() : value;
  }
  // A key and a model belong to the provider they were chosen for.
  if (change.llmProvider && change.llmProvider !== current.llmProvider) {
    next.llmModel = change.llmModel ?? '';
    next.llmApiKey = change.llmApiKey ?? '';
  }
  return next as unknown as UserPreferences;
}

export function applyKeys({ tmdbApiKey, omdbApiKey, googleBooksApiKey }: UserPreferences): void {
  setTmdbApiKey(tmdbApiKey ?? '');
  setOmdbApiKey(omdbApiKey ?? '');
  setGoogleBooksApiKey(googleBooksApiKey ?? '');
}

export const settingHandlers = {
  [MessageType.GET_PREFERENCES]: async () => masked(await getPreferences()),

  [MessageType.SET_PREFERENCES]: async (change) => {
    const next = changePreferences(await getPreferences(), change);
    await savePreferences(next);
    applyKeys(next);
    return masked(next);
  },

  [MessageType.LIST_AI_MODELS]: async () => {
    const { llmProvider = 'anthropic', llmApiKey } = await getPreferences();
    return llmApiKey ? listModels(llmProvider, llmApiKey) : [];
  },
} satisfies Partial<MessageHandlers>;
