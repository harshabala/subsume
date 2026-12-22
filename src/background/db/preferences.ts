import { decryptUserPreferences, encryptUserPreferences } from '@/shared/keyCrypto';
import type { UserPreferences, WeeklyDigest } from '@/shared/types';
import { getDb } from './connection';

/** Defaults for new installs — exported for unit tests. */
export const DEFAULT_PREFS: UserPreferences = {
  favoriteGenres: [],
  platforms: ['8', '9'], // Netflix, Prime Video
  region: 'US',
  llmEnabled: false,
  hoverCardsEnabled: true,
  posterOverlaysEnabled: true,
  disabledDomains: [],
  detectionSensitivity: 'medium',
  theme: 'dark',
  screenplayDockEnabled: false,
  onboardingComplete: false,
  guidedTourCompleted: false,
  firstInscriptionComplete: false,
  omdbApiKey: undefined,
  // Books expansion defaults (all media on)
  enabledMedia: { movie: true, tv: true, book: true },
  openLibraryEnabled: true,
  detectScreenWorks: true,
  detectBooks: true,
  coverOverlaysEnabled: true,
  crossMediumRecommendationsEnabled: false,
  recommendationPrivacyMode: 'summarized_reflections',
  // Free weekly selection on by default (catalog-only; no API keys required)
  dispatchEnabled: true,
  dispatchWeekday: 4, // Thursday (0 = Sunday)
  dispatchLocalTime: '19:00',
  dispatchMaxSearches: 5,
  webGroundedDispatchEnabled: false,
  dispatchWebSearchEnabled: false,
  paidBackupNotifyRequested: false,
};

export async function getPreferences(): Promise<UserPreferences> {
  const db = await getDb();
  const rawPrefs = await db.get('preferences', 'user-prefs');
  const merged = { ...DEFAULT_PREFS, ...rawPrefs };

  const { decrypted, needsMigration, undecryptable } = await decryptUserPreferences(merged);

  // If raw preferences existed in storage and contained plaintext keys,
  // silently migrate them in place by writing back the encrypted version.
  if (needsMigration && rawPrefs) {
    try {
      const encrypted = await encryptUserPreferences(decrypted);
      // Preserve original ciphertext for values that failed to decrypt so a
      // transient failure can never permanently erase a stored key.
      const raw = rawPrefs as unknown as Record<string, unknown>;
      const out = encrypted as unknown as Record<string, unknown>;
      for (const path of undecryptable) {
        if (path.startsWith('apiKeys.')) {
          const provider = path.slice('apiKeys.'.length);
          const rawKeys = raw.apiKeys as Record<string, string> | undefined;
          if (rawKeys && provider in rawKeys) {
            out.apiKeys = { ...((out.apiKeys as Record<string, string>) ?? {}), [provider]: rawKeys[provider] };
          }
        } else if (path in raw) {
          out[path] = raw[path];
        }
      }
      await db.put('preferences', encrypted, 'user-prefs');
    } catch {
      // Non-fatal if write-back fails; decrypted in-memory values are valid
    }
  }

  return decrypted;
}

export async function savePreferences(prefs: UserPreferences): Promise<void> {
  const db = await getDb();
  const encrypted = await encryptUserPreferences(prefs);
  await db.put('preferences', encrypted, 'user-prefs');
}

export async function getWeeklyDigest(): Promise<WeeklyDigest | undefined> {
  const db = await getDb();
  const digest = await db.get('preferences', 'digest');
  return digest as WeeklyDigest | undefined;
}

export async function saveWeeklyDigest(digest: WeeklyDigest): Promise<void> {
  const db = await getDb();
  await db.put('preferences', digest, 'digest');
}
