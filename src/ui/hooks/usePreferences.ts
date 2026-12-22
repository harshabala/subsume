import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { applyThemePreference, watchSystemTheme } from '@/shared/theme';
import { MessageType, type UserPreferences } from '@/shared/types';
import { useNotice } from '../components/NoticeProvider';
import { prefersStillness } from '../motion/spring';

export type SetPreferences = (change: Partial<UserPreferences>) => Promise<boolean>;

export function usePreferences(): [UserPreferences | null, SetPreferences] {
  const tell = useNotice();
  const [preferences, setShown] = useState<UserPreferences | null>(null);

  useEffect(() => {
    sendMessage(MessageType.GET_PREFERENCES, {}).then(({ data }) => setShown(data), () => {});
  }, []);
  const lit = useRef(false);
  useEffect(() => {
    if (!preferences) return;
    const light = () => applyThemePreference(preferences.theme);
    // The first time sets the room up. After that the lights go up or down.
    if (lit.current && document.startViewTransition && !prefersStillness()) document.startViewTransition(light);
    else light();
    lit.current = true;
    watchSystemTheme(preferences.theme ?? 'dark');
  }, [preferences?.theme]);

  const change = useCallback<SetPreferences>(
    async (next) => {
      try {
        const { data } = await sendMessage(MessageType.SET_PREFERENCES, next);
        setShown(data);
        return true;
      } catch {
        tell({ message: 'That setting was not saved. Try again.', isError: true });
        return false;
      }
    },
    [tell],
  );
  return [preferences, change];
}
