import { THEME_LABELS } from '@/shared/themeLabels';
import type { CinemaAtmosphere, ThemePreference } from '@/shared/types';
import { RadioChips, type SectionProps } from './fields';

const THEMES = (['dark', 'light', 'system'] as ThemePreference[]).map((value) => ({
  value,
  label: THEME_LABELS[value],
}));

const ATMOSPHERES: { value: CinemaAtmosphere; label: string }[] = [
  { value: 'default', label: 'Rosso' },
  { value: 'sunset', label: 'Sunset Boulevard' },
  { value: 'emerald', label: 'Cannes Emerald' },
  { value: 'french', label: 'Midnight French' },
];

export function AppearanceSection({ prefs, set }: SectionProps) {
  return (
    <div className="form">
      <RadioChips
        legend="Theme"
        name="theme"
        options={THEMES}
        value={prefs.theme ?? 'dark'}
        onChange={(theme) => set('theme', theme)}
      />
      <RadioChips
        legend="Colour"
        name="cinemaAtmosphere"
        options={ATMOSPHERES}
        value={prefs.cinemaAtmosphere ?? 'default'}
        onChange={(atmosphere) => set('cinemaAtmosphere', atmosphere)}
      />
    </div>
  );
}
