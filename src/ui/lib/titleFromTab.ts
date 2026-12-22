const NOT_A_TITLE = ['search', 'results', 'my list', 'watchlist', 'dashboard', 'sign in', 'login'];

const WITH_YEAR = /^(.*?)\s*\((\d{4})\)/;
const BEFORE_DIVIDER = /^(.*?)\s*[-|•]/;

/** The film, series, or book a browser tab seems to be about, from its title. */
export function titleFromTab(tabTitle: string): string | null {
  const lower = tabTitle.toLowerCase();
  if (NOT_A_TITLE.some((word) => lower.includes(word))) return null;

  const patterns = tabTitle.includes('Wikipedia')
    ? [/^(.*?)\s*\(.*film.*\)/]
    : tabTitle.includes('Netflix')
      ? [/Watch\s+(.*?)\s*\|/i]
      : [WITH_YEAR, BEFORE_DIVIDER];
  const title = patterns.map((pattern) => tabTitle.match(pattern)?.[1]?.trim()).find(Boolean);
  return title && title.length >= 2 && title.length <= 80 ? title : null;
}
