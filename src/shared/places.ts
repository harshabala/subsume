/** Where a title can be watched, read or borrowed. */
import type { MediaItem, Place } from './types';

/** Wikidata's property for each service's own page about a title. The first of a name wins. */
export const SERVICES: Record<string, { name: string; page: string }> = {
  P1874: { name: 'Netflix', page: 'https://www.netflix.com/title/' },
  P14462: { name: 'Prime Video', page: 'https://www.primevideo.com/detail/' },
  P14440: { name: 'Prime Video', page: 'https://www.primevideo.com/detail/' },
  P8055: { name: 'Prime Video', page: 'https://www.amazon.com/gp/video/detail/' },
  P11049: { name: 'JioHotstar', page: 'https://www.hotstar.com/' },
  P9465: { name: 'SonyLIV', page: 'https://www.sonyliv.com/shows/' },
  P13902: { name: 'Disney+', page: 'https://www.disneyplus.com/browse/' },
  P9586: { name: 'Apple TV', page: 'https://tv.apple.com/movie/' },
  P9751: { name: 'Apple TV', page: 'https://tv.apple.com/show/' },
  P7299: { name: 'MUBI', page: 'https://mubi.com/films/' },
  P8298: { name: 'HBO Max', page: 'https://play.hbomax.com/' },
  P6466: { name: 'Hulu', page: 'https://www.hulu.com/movie/' },
  P6467: { name: 'Hulu', page: 'https://www.hulu.com/series/' },
  P11330: { name: 'Crunchyroll', page: 'https://www.crunchyroll.com/series/' },
};

/** Services that work in only some countries. The rest are nearly everywhere. */
const ONLY_IN: Record<string, string[]> = {
  JioHotstar: ['IN'],
  SonyLIV: ['IN'],
  Hulu: ['US'],
};

const SAME: Record<string, string> = { 'Amazon Prime Video': 'Prime Video', 'Apple TV Plus': 'Apple TV', 'Apple TV+': 'Apple TV' };
const tidy = (name: string) => SAME[name] ?? name;

const AMAZON: Record<string, string> = {
  IN: 'in', GB: 'co.uk', IE: 'co.uk', CA: 'ca', AU: 'com.au', NZ: 'com.au', SG: 'sg', AE: 'ae', DE: 'de', FR: 'fr',
  ES: 'es', IT: 'it', NL: 'nl', SE: 'se', BR: 'com.br', MX: 'com.mx', JP: 'co.jp', ZA: 'co.za',
};

export interface Places {
  /** Places with a page for this title, the surest first. */
  has: Place[];
  /** Known to have it in this country today, rather than only known to have carried it. */
  isSure: boolean;
  /** Somewhere to look, whatever the title. */
  ask: Place[];
}

const wordsFor = (media: MediaItem) =>
  encodeURIComponent([media.canonicalTitle, media.type === 'book' && media.authors?.[0]].filter(Boolean).join(' '));

/** Every link is opened only when it is pressed. Nothing here is fetched. */
export function placesFor(media: MediaItem, region: string): Places {
  const known = (media.places ?? []).filter(({ name }) => !ONLY_IN[name] || ONLY_IN[name].includes(region));
  if (media.type === 'book') {
    return {
      has: known,
      isSure: true,
      ask: [
        { name: 'a library near you', how: 'borrow', url: `https://search.worldcat.org/search?q=${wordsFor(media)}` },
        { name: 'Amazon', how: 'buy', url: `https://www.amazon.${AMAZON[region] ?? 'com'}/s?i=stripbooks&k=${wordsFor(media)}` },
      ],
    };
  }

  const tmdb = media.providers.find(({ provider }) => provider === 'tmdb')?.externalId;
  const ask: Place = {
    name: 'Everywhere',
    how: 'ask',
    url: /^\d+$/.test(tmdb ?? '')
      ? `https://www.themoviedb.org/${media.type}/${tmdb}/watch?locale=${region}`
      : `https://www.justwatch.com/${region === 'GB' ? 'uk' : region.toLowerCase()}/search?q=${wordsFor(media)}`,
  };
  const here = (media.streamingAvailability ?? []).filter((place) => place.region === region);
  if (here.length === 0) return { has: known, isSure: false, ask: [ask] };
  const has = here.map(({ platform, url }): Place => {
    const name = tidy(platform);
    return { name, how: 'watch', url: known.find((place) => place.name === name)?.url ?? url ?? ask.url };
  });
  return { has: has.filter(({ name }, i) => has.findIndex((p) => p.name === name) === i), isSure: true, ask: [ask] };
}
