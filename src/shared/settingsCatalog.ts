export type SettingsSectionId =
  | 'appearance'
  | 'taste'
  | 'discovery'
  | 'credentials'
  | 'ai'
  | 'browsing'
  | 'data'
  | 'diagnostics';

interface SettingsSection {
  id: SettingsSectionId;
  title: string;
  description: string;
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    id: 'appearance',
    title: 'Appearance',
    description: 'You see a change at once. Save it to keep it.',
  },
  {
    id: 'taste',
    title: 'Taste',
    description:
      'What Discovery and the weekly selection lean towards. Your archive stays as it is.',
  },
  {
    id: 'discovery',
    title: 'Discovery',
    description: 'The weekly selection, and where titles come from.',
  },
  {
    id: 'credentials',
    title: 'API keys',
    description:
      'All optional, and stored only in this browser. Subsume works without any of them.',
  },
  {
    id: 'ai',
    title: 'AI curator',
    description:
      'Off until you turn it on. Then your taste profile goes to the provider you choose, and nowhere else.',
  },
  {
    id: 'browsing',
    title: 'Browsing',
    description: 'What Subsume shows while you are on other websites.',
  },
  {
    id: 'data',
    title: 'Your data',
    description: 'Back up, bring in, or take out your archive.',
  },
  {
    id: 'diagnostics',
    title: 'Diagnostics',
    description: 'What happened behind the scenes, for when something goes wrong.',
  },
];

/** Until something is in the archive, Settings opens with a way to start. */
export function shouldShowSettingsStartHere(firstInscriptionComplete: boolean | undefined): boolean {
  return firstInscriptionComplete !== true;
}
