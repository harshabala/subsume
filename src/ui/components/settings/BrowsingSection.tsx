import type { UserPreferences } from '@/shared/types';
import { Group, Toggle, type SectionProps } from './fields';

export function BrowsingSection({ prefs, set }: SectionProps) {
  return (
    <>
      <Group title="On other websites">
        <Toggle checked={prefs.hoverCardsEnabled} onChange={(on) => set('hoverCardsEnabled', on)}>
          Show a card when I hover over a title
        </Toggle>
        <Toggle
          checked={prefs.posterOverlaysEnabled ?? true}
          onChange={(on) => set('posterOverlaysEnabled', on)}
        >
          Show a badge on posters
        </Toggle>
        <Toggle
          checked={prefs.screenplayDockEnabled ?? false}
          onChange={(on) => set('screenplayDockEnabled', on)}
        >
          Show the writing dock on streaming and review sites
        </Toggle>
        <label className="field">
          How readily to recognise titles
          <select
            value={prefs.detectionSensitivity || 'medium'}
            onChange={(e) =>
              set(
                'detectionSensitivity',
                e.currentTarget.value as UserPreferences['detectionSensitivity'],
              )
            }
          >
            <option value="low">Only when certain</option>
            <option value="medium">Balanced</option>
            <option value="high">Often, with some mistakes</option>
          </select>
        </label>
        <label className="field">
          Sites to stay off, one on each line
          <textarea
            rows={3}
            value={prefs.disabledDomains?.join('\n') ?? ''}
            placeholder="example.com"
            // On change, not input: trimming while someone types would eat their new line.
            onChange={(e) =>
              set(
                'disabledDomains',
                e.currentTarget.value
                  .split('\n')
                  .map((domain) => domain.trim())
                  .filter(Boolean),
              )
            }
          />
        </label>
      </Group>

      <Group title="What to look for">
        <Toggle
          checked={prefs.detectScreenWorks ?? true}
          onChange={(on) => set('detectScreenWorks', on)}
        >
          Films and series
        </Toggle>
        <Toggle
          checked={prefs.detectBooks ?? true}
          onChange={(on) => set('detectBooks', on)}
          hint="Titles, authors, and ISBNs may be sent to Open Library to look them up. The page itself never is."
        >
          Books
        </Toggle>
        <Toggle
          checked={prefs.openLibraryEnabled ?? true}
          onChange={(on) => set('openLibraryEnabled', on)}
        >
          Look books up in Open Library
        </Toggle>
        <Toggle
          checked={prefs.crossMediumRecommendationsEnabled ?? false}
          onChange={(on) => set('crossMediumRecommendationsEnabled', on)}
          hint="Suggests the novel behind a film, or the film made from a novel."
        >
          Recommend adaptations
        </Toggle>
      </Group>
    </>
  );
}
