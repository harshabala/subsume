/**
 * Rebuilds src/assets/known-titles.txt, the well-known films, series, documentaries and books that
 * the extension can tell by name alone. The facts are Wikidata's, which are free to use (CC0).
 *
 *   node scripts/known-titles.mjs            asks Wikidata, which takes about a minute
 *   node scripts/known-titles.mjs <folder>   reads one CSV file for each of the lists below
 *
 * One work to a line, best known first: title, year, and m (film), t (series) or b (book).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = new URL('../src/assets/known-titles.txt', import.meta.url);
const select = (where) =>
  `SELECT ?w ?n (MIN(YEAR(?d)) AS ?y) ?l WHERE { ${where} ?w rdfs:label ?n. FILTER(LANG(?n) IN ("en", "mul")) } GROUP BY ?w ?n ?l`;
/** How many Wikipedias cover it stands in for how well known it is. Smaller fields get a lower bar. */
const knownIn = (languages) => `?w wikibase:sitelinks ?l. FILTER(?l>=${languages})`;
const LISTS = {
  tv: ['t', select(`VALUES ?t { wd:Q5398426 wd:Q1259759 wd:Q63952888 wd:Q526877 wd:Q117467246 } ?w wdt:P31 ?t; wdt:P580|wdt:P577 ?d. ${knownIn(14)}`)],
  film: ['m', select(`VALUES ?t { wd:Q11424 wd:Q202866 wd:Q20650540 wd:Q29168811 } ?w wdt:P31 ?t; wdt:P577 ?d. ${knownIn(30)}`)],
  indiaTv: ['t', select(`VALUES ?t { wd:Q5398426 wd:Q1259759 wd:Q526877 } ?w wdt:P495 wd:Q668; wdt:P31 ?t; wdt:P580|wdt:P577 ?d. ${knownIn(4)}`)],
  india: ['m', select(`?w wdt:P495 wd:Q668; wdt:P31 wd:Q11424; wdt:P577 ?d. ${knownIn(8)}`)],
  doc: ['m', select(`{ ?w wdt:P136 wd:Q93204 } UNION { ?w wdt:P31 wd:Q93204 } ?w wdt:P577|wdt:P580 ?d. ${knownIn(5)}`)],
  // Asked in two, because Wikidata gives up on a question after a minute.
  book: ['b', select(`?w wdt:P31 wd:Q7725634; wdt:P50 ?a. OPTIONAL { ?w wdt:P577 ?d } ${knownIn(14)}`)],
  otherBook: ['b', select(`VALUES ?t { wd:Q571 wd:Q47461344 wd:Q8261 wd:Q21198342 } ?w wdt:P31 ?t; wdt:P50 ?a. OPTIONAL { ?w wdt:P577 ?d } ${knownIn(7)}`)],
};

/** Names of works that are far more often a place, a paper or a people. A year or a link still finds the work. */
const SOMETHING_ELSE = new Set(
  `New York|New York City|Los Angeles|San Francisco|Las Vegas|Silicon Valley|Hong Kong|South Africa|New Delhi|North & South|North and South
  |The Guardian|The Times|The Post|The Independent|The Observer|The Sun|The Mirror|The Economist|The Hindu|The Week
  |The English|The French|The Americans|The Germans|The Corporation|The Prince|The King|The Queen|The President|The Government
  |The Internet|The World|The City|The State|The House|The Company|The Bible|World War II|World War I|The Holocaust`
    .split('|').map((name) => name.trim().toLowerCase()),
);

async function read(name, query) {
  if (process.argv[2]) return readFileSync(join(process.argv[2], `${name}.csv`), 'utf8');
  const answer = await fetch(`https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`, {
    headers: { accept: 'text/csv', 'user-agent': 'title-list-builder/1.0' },
  });
  if (!answer.ok) throw new Error(`Wikidata answered ${answer.status} for ${name}`);
  return answer.text();
}

if (process.argv[2] === '--queries') {
  console.log(JSON.stringify(Object.fromEntries(Object.entries(LISTS).map(([name, [, query]]) => [name, query]))));
  process.exit();
}
const works = new Map();
await Promise.all(Object.entries(LISTS).map(async ([name, [, query]]) => [name, await read(name, query)])).then((lists) => {
  for (const [name, csv] of lists) {
    for (const line of csv.trim().split(/\r?\n/).slice(1)) {
      const [, id, quoted, plain, year, known] = line.match(/^([^,]+),(?:"((?:[^"]|"")*)"|([^,]*)),(-?\d*),(\d+)$/) ?? [];
      const title = (quoted?.replaceAll('""', '"') ?? plain ?? '').trim();
      // The first list to name a work says what it is, so a documentary series stays a series.
      if (title.length > 1 && title.length <= 80 && !SOMETHING_ELSE.has(title.toLowerCase()) && !works.has(id)) works.set(id, { title, year, known: Number(known), kind: LISTS[name][0] });
    }
  }
});
const lines = [...works.values()]
  .sort((a, b) => b.known - a.known || a.title.localeCompare(b.title))
  .map(({ title, year, kind }) => `${title}\t${year}\t${kind}`);
writeFileSync(OUT, `${lines.join('\n')}\n`);
console.log(`${lines.length} titles`);
