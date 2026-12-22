import { legacyStatusLabel } from '@/shared/statusLabels';
import type { LibraryItem, LibraryStatus, MediaType, SanctuaryIntent } from '@/shared/types';

const STATUSES: LibraryStatus[] = ['to-watch', 'watching', 'watched', 'abandoned'];

/** "Watched" for a film, "Read" for a book. */
export function statusChipLabel(status: LibraryStatus, medium: MediaType = 'movie'): string {
  return legacyStatusLabel(status, medium);
}

export function statusOptionsForMedium(medium: MediaType) {
  return STATUSES.map((value) => ({ value, label: statusChipLabel(value, medium) }));
}

export function resolveSanctuaryIntent(library: LibraryItem): SanctuaryIntent {
  if (library.sanctuaryIntent) return library.sanctuaryIntent;
  if (library.status === 'watched') return 'keep_memory';
  if (library.status === 'watching') return 'revisit_this_month';
  return 'wishlist';
}

export function getReflectionExcerpt(library: LibraryItem): string | undefined {
  const combined =
    library.emotionalRecall?.trim() ||
    library.qualitativeNotes?.trim() ||
    library.lingeringThought?.trim() ||
    library.notes?.trim() ||
    '';
  return combined.length > 0 ? combined : undefined;
}
