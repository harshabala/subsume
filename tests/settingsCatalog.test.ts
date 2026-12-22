import { describe, it, expect } from 'vitest';
import {
  SETTINGS_SECTIONS,
  shouldShowSettingsStartHere,
} from '@/shared/settingsCatalog';

describe('settings progressive disclosure helpers', () => {
  it('shows Start here when firstInscriptionComplete is false or undefined', () => {
    expect(shouldShowSettingsStartHere(false)).toBe(true);
    expect(shouldShowSettingsStartHere(undefined)).toBe(true);
  });

  it('hides Start here after first inscription', () => {
    expect(shouldShowSettingsStartHere(true)).toBe(false);
  });

  it('gives every section its own id and a description', () => {
    expect(new Set(SETTINGS_SECTIONS.map((s) => s.id)).size).toBe(SETTINGS_SECTIONS.length);
    expect(SETTINGS_SECTIONS.every((s) => s.description.length > 0)).toBe(true);
  });
});
