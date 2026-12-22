import type { Page } from './hooks/usePrefetch';

export interface NavItem {
  key: Page;
  label: string;
}

/** Where the work happens. */
export const MAIN_NAV: readonly NavItem[] = [
  { key: 'home', label: 'Discovery' },
  { key: 'library', label: 'Archive' },
  { key: 'search', label: 'Search' },
  { key: 'recommendations', label: 'Recommendations' },
  { key: 'new-releases', label: 'Now Showing' },
  { key: 'people', label: 'Creators' },
];

/** Looking after the archive. */
export const HOUSE_NAV: readonly NavItem[] = [
  { key: 'stats', label: 'Stats' },
  { key: 'alerts', label: 'Alerts' },
  { key: 'settings', label: 'Settings' },
];

/** Names a link may use for a page, including ones older versions wrote. */
const PAGE_ALIASES: Readonly<Record<string, Page>> = {
  home: 'home',
  discovery: 'home',
  library: 'library',
  archive: 'library',
  search: 'search',
  recommendations: 'recommendations',
  'new-releases': 'new-releases',
  'now-showing': 'new-releases',
  people: 'people',
  creators: 'people',
  stats: 'stats',
  alerts: 'alerts',
  settings: 'settings',
  // The old logs page is now the diagnostics panel in Settings.
  logs: 'settings',
};

/** The page a `?page=` value points at. Unknown or missing lands on Discovery. */
export function pageFromSearch(search: string): Page {
  const name = new URLSearchParams(search).get('page');
  return (name !== null && Object.hasOwn(PAGE_ALIASES, name) && PAGE_ALIASES[name]) || 'home';
}
