import { useCallback, useEffect, useState } from 'preact/hooks';
import { logDiagnostic } from '@/shared/diagnosticLog';
import { sendMessage } from '@/shared/messages';
import { applyCinemaAtmosphere, applyThemePreference, watchSystemTheme } from '@/shared/theme';
import { MessageType, type UserPreferences } from '@/shared/types';
import { formatUserError } from '../utils/formatUserError';

function applyLook({ theme = 'dark', cinemaAtmosphere = 'default' }: UserPreferences) {
  applyThemePreference(theme);
  watchSystemTheme(theme);
  applyCinemaAtmosphere(cinemaAtmosphere);
}

export type SetPreference = <K extends keyof UserPreferences>(
  key: K,
  value: UserPreferences[K],
) => void;

/** A draft of every setting. The look changes at once; nothing is kept until `save`. */
export function usePreferences() {
  const [saved, setSaved] = useState<UserPreferences | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    sendMessage<{ revealKeys: boolean }, UserPreferences>(MessageType.GET_FULL_PREFERENCES, {
      revealKeys: true,
    })
      .then((res) => {
        setSaved(res.data ?? null);
        setPrefs(res.data ?? null);
        if (res.data) applyLook(res.data);
      })
      .catch((err) => {
        setError(formatUserError(err));
        logDiagnostic('error', 'settings', formatUserError(err));
      });
  }, []);

  const set: SetPreference = useCallback((key, value) => {
    setPrefs((current) => {
      if (!current) return current;
      const next = { ...current, [key]: value };
      if (key === 'theme' || key === 'cinemaAtmosphere') applyLook(next);
      return next;
    });
  }, []);

  const save = async (next = prefs) => {
    if (!next) return;
    await sendMessage(MessageType.SET_PREFERENCES, next);
    setSaved(next);
    setPrefs(next);
  };

  return { prefs, set, save, error, changed: prefs !== saved };
}
