/** What a journal entry asks about a title, and who on the credits answers for it. */
import type { Credits, MediaItem, MediaType } from './types';

export const PARTS = [
  'story',
  'characters',
  'acting',
  'directing',
  'writing',
  'look',
  'music',
  'ideas',
  'world',
  'pace',
  'ending',
] as const;
export type Part = (typeof PARTS)[number];

const SCREEN: readonly Part[] = [
  'story',
  'characters',
  'acting',
  'directing',
  'writing',
  'look',
  'music',
  'pace',
  'ending',
];
const BOOK: readonly Part[] = ['story', 'characters', 'writing', 'ideas', 'world', 'pace', 'ending'];

export const partsFor = (type: MediaType): readonly Part[] => (type === 'book' ? BOOK : SCREEN);

const LABELS: Record<Part, string> = {
  story: 'Story',
  characters: 'Characters',
  acting: 'Acting',
  directing: 'Directing',
  writing: 'Writing',
  look: 'The look',
  music: 'Music',
  ideas: 'Ideas',
  world: 'The world',
  pace: 'Pace',
  ending: 'Ending',
};
export const partLabel = (part: Part): string => LABELS[part];

export type Role = keyof Credits;
export const ROLES = ['directors', 'writers', 'cast', 'camera', 'composers'] as const satisfies readonly Role[];

/** Praise or blame for a part belongs to the people who made it. */
export const PART_ROLE: Partial<Record<Part, Role>> = {
  directing: 'directors',
  story: 'writers',
  writing: 'writers',
  acting: 'cast',
  look: 'camera',
  music: 'composers',
};

const isPart = (value: unknown): value is Part => (PARTS as readonly unknown[]).includes(value);
/** Keeps what is a known part, once each. */
export const cleanParts = (value: unknown): Part[] =>
  Array.isArray(value) ? [...new Set(value.filter(isPart))] : [];

const BULLETS: [RegExp, Role][] = [
  [/^• (?:Directed|Created) by: (.+)$/m, 'directors'],
  [/^• Written by: (.+)$/m, 'writers'],
  [/^• Starring: (.+)$/m, 'cast'],
  [/^• Cinematography: (.+)$/m, 'camera'],
  [/^• Music by: (.+)$/m, 'composers'],
];

const names = (list: string): string[] =>
  list
    .split(/,\s*/)
    .map((name) => name.trim())
    .filter(Boolean);

/** Who made it, from whichever form the record keeps it in. */
export function creditsOf(media: MediaItem): Credits {
  const credits: Credits = { ...media.credits };
  for (const [pattern, role] of BULLETS) {
    const found = media.overview?.match(pattern)?.[1];
    if (found && !credits[role]?.length) credits[role] = names(found);
  }
  if (media.type === 'book' && media.authors?.length) credits.writers = media.authors;
  // The field holds a name in our own catalogue and a whole biography when it came from Wikipedia.
  const maker = media.wikidataDirectorBio?.trim();
  if (maker && maker.length < 60 && !credits.directors?.length) credits.directors = names(maker);
  return credits;
}

/** The story without the credits our catalogue appends to it. */
export const synopsisOf = (media: MediaItem): string =>
  (media.overview ?? '').split(/\n+•/)[0].trim();

/** The name that signs the work: author, director or creator. */
export function makerOf(media: MediaItem): string | null {
  const credits = creditsOf(media);
  return (media.type === 'book' ? credits.writers : credits.directors)?.[0] ?? null;
}
