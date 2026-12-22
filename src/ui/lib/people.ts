import type { CrewRole } from '@/shared/types';

export const ROLES: { value: CrewRole; label: string }[] = [
  { value: 'director', label: 'Director' },
  { value: 'writer', label: 'Writer' },
  { value: 'cinematographer', label: 'Cinematographer' },
  { value: 'actor', label: 'Actor' },
  { value: 'composer', label: 'Composer' },
  { value: 'producer', label: 'Producer' },
  { value: 'editor', label: 'Editor' },
];

/** TMDb files people by department; Open Library only has authors. */
const DEPARTMENT_ROLE: Record<string, CrewRole> = {
  Author: 'writer',
  Acting: 'actor',
  Directing: 'director',
  Writing: 'writer',
  Camera: 'cinematographer',
  Sound: 'composer',
  Editing: 'editor',
  Production: 'producer',
};

export function roleFromDepartment(department: string): CrewRole {
  return DEPARTMENT_ROLE[department] ?? 'director';
}

interface Credited {
  id: string;
  role?: string;
  knownForDepartment?: string;
}

export function isAuthor(person: Credited): boolean {
  return person.id.startsWith('openlibrary_author_') || person.knownForDepartment === 'Author';
}

export function roleLabel(person: Credited): string {
  if (isAuthor(person)) return 'Author';
  return ROLES.find((r) => r.value === person.role)?.label ?? person.knownForDepartment ?? 'Creator';
}
