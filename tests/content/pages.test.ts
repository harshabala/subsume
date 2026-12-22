import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { spotUnder } from '@/content/spot';

interface Fixture {
  id: string;
  url: string;
  expectedTitleIncludes?: string;
  htmlFile: string;
}
const FOLDER = join(__dirname, '../fixtures/detection');
const { fixtures } = JSON.parse(readFileSync(join(FOLDER, 'manifest.json'), 'utf8')) as { fixtures: Fixture[] };

/** Rests on every heading, as someone reading down the page would. */
function restOnHeadings({ url, htmlFile }: Fixture): string[] {
  const page = new DOMParser().parseFromString(readFileSync(join(FOLDER, 'html', htmlFile), 'utf8'), 'text/html');
  document.title = page.title;
  document.head.innerHTML = page.head.innerHTML;
  document.body.innerHTML = page.body.innerHTML;
  return [...document.querySelectorAll('h1, h2')].flatMap((heading) => spotUnder(heading, new URL(url))?.title.title ?? []);
}

/** A blog post whose heading is not the title of the book it mentions. Silence is right here. */
const NOT_FOUND = new Set(['book-blog-review']);

describe('resting on the title of a real page', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });

  it.each(fixtures.map((fixture) => [fixture.id, fixture] as const))('%s', (id, fixture) => {
    const found = restOnHeadings(fixture);
    if (!fixture.expectedTitleIncludes || NOT_FOUND.has(id)) expect(found).toEqual([]);
    else expect(found.join()).toContain(fixture.expectedTitleIncludes);
  });
});
