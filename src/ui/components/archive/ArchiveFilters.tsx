import { FILMS_TAB_LABEL, SERIES_TAB_LABEL } from '@/shared/productCopy';
import { INTENT_LABELS, legacyStatusLabel } from '@/shared/statusLabels';
import type { LibraryStatus } from '@/shared/types';
import { FilterTabs, type FilterOption } from '../FilterTabs';
import type { ArchiveQuery } from './filters';
import type { IntentFilter, MediumFilter, SortOrder, StatusFilter } from './types';

const MEDIUMS: FilterOption<MediumFilter>[] = [
  { id: 'all', label: 'All' },
  { id: 'movie', label: FILMS_TAB_LABEL },
  { id: 'tv', label: SERIES_TAB_LABEL },
  { id: 'book', label: 'Books' },
];

const INTENTS: FilterOption<IntentFilter>[] = [
  { id: 'all', label: 'Any reason' },
  { id: 'keep_memory', label: INTENT_LABELS.keep_memory },
  { id: 'revisit_this_month', label: INTENT_LABELS.revisit_this_month },
  { id: 'wishlist', label: INTENT_LABELS.wishlist },
];

const SORTS: Record<SortOrder, string> = {
  added: 'Date added',
  rating: 'Your rating',
  title: 'Title',
  year: 'Year',
};

const STATUSES: LibraryStatus[] = ['watched', 'to-watch', 'watching', 'abandoned'];

/** Words that hold for films and books at once. */
const MIXED_STATUS: Record<LibraryStatus, string> = {
  watched: 'Finished',
  'to-watch': 'Planned',
  watching: 'In progress',
  abandoned: 'Stopped',
};

function statusOptions(medium: MediumFilter): FilterOption<StatusFilter>[] {
  return [
    { id: 'all', label: 'Any status' },
    ...STATUSES.map((id) => ({
      id,
      label: medium === 'all' ? MIXED_STATUS[id] : legacyStatusLabel(id, medium),
    })),
  ];
}

interface ArchiveFiltersProps {
  medium: MediumFilter;
  onMedium: (medium: MediumFilter) => void;
  query: ArchiveQuery;
  onQuery: (change: Partial<ArchiveQuery>) => void;
  sort: SortOrder;
  onSort: (sort: SortOrder) => void;
  tags: readonly string[];
}

export function ArchiveFilters({
  medium,
  onMedium,
  query,
  onQuery,
  sort,
  onSort,
  tags,
}: ArchiveFiltersProps) {
  return (
    <div className="archive-filters">
      <div className="archive-filters-row">
        <FilterTabs label="Medium" options={MEDIUMS} value={medium} onChange={onMedium} />
        <input
          id="archive-search"
          type="search"
          aria-label="Search the archive"
          placeholder="Title or genre"
          autoComplete="off"
          value={query.text}
          onInput={(e) => onQuery({ text: e.currentTarget.value })}
        />
        <select
          id="archive-sort"
          aria-label="Sort archive"
          value={sort}
          onChange={(e) => onSort(e.currentTarget.value as SortOrder)}
        >
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <FilterTabs
        look="chips"
        label="Status"
        options={statusOptions(medium)}
        value={query.status}
        onChange={(status) => onQuery({ status })}
      />
      <details className="archive-more-filters">
        <summary>More filters</summary>
        <FilterTabs
          look="chips"
          label="Why you kept it"
          options={INTENTS}
          value={query.intent}
          onChange={(intent) => onQuery({ intent })}
        />
        {tags.length > 0 && (
          <div className="chips" role="group" aria-label="Tags">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="chip"
                aria-pressed={query.tag === tag}
                onClick={() => onQuery({ tag: query.tag === tag ? '' : tag })}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </details>
    </div>
  );
}
