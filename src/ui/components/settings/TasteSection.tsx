import { AVAILABLE_GENRES } from '@/shared/genres';
import { AVAILABLE_PLATFORMS } from '@/shared/platforms';
import { CheckChips } from '../CheckChips';
import type { SectionProps } from './fields';

const toggled = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

export function TasteSection({ prefs, set }: SectionProps) {
  return (
    <div className="form">
      <CheckChips
        legend="Favourite genres"
        options={AVAILABLE_GENRES}
        chosen={prefs.favoriteGenres}
        onToggle={(id) => set('favoriteGenres', toggled(prefs.favoriteGenres, id))}
      />
      <CheckChips
        legend="Streaming services you have"
        options={AVAILABLE_PLATFORMS}
        chosen={prefs.platforms}
        onToggle={(id) => set('platforms', toggled(prefs.platforms, id))}
      />
    </div>
  );
}
