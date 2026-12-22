/** Brings in a Goodreads export. The file is read here; only titles and ISBNs go to Open Library. */
import { catalogWorkToMediaItem } from '@/shared/compatibility';
import {
  GOODREADS_IMPORT_BATCH_CAP,
  goodreadsRowSearchQuery,
  mapGoodreadsRatingToSubsume,
  mapGoodreadsShelfToStatus,
  parseGoodreadsCsv,
  parseGoodreadsDate,
  type GoodreadsImportRow,
} from '@/shared/goodreadsImport';
import { isValidIsbn } from '@/shared/isbn';
import { logger } from '@/shared/logger';
import type {
  ImportGoodreadsCsvRequest,
  ImportGoodreadsCsvResponse,
  ImportGoodreadsCsvRowResult,
  MediaItem,
} from '@/shared/types';
import { store } from './lookup';
import { resolveOpenLibraryIsbn, searchOpenLibrary } from './openLibrary';
import { getLibraryItem, intentForStatus, putLibraryItem } from './storage';

/** Whether two titles name the same book: equal, or one inside the other at word boundaries. */
export function titlesMatch(a: string, b: string): boolean {
  const words = (title: string) =>
    ` ${title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  const [one, two] = [words(a), words(b)];
  return one.trim() !== '' && two.trim() !== '' && (one.includes(two) || two.includes(one));
}

async function findBook(row: GoodreadsImportRow, title: string): Promise<MediaItem | null> {
  const isbn = row.isbn13?.trim();
  const byIsbn =
    isbn && isValidIsbn(isbn) ? await resolveOpenLibraryIsbn(isbn).catch(() => null) : null;
  const work =
    byIsbn?.work ??
    // Open Library ranks loosely, so a hit must also carry the right title.
    (await searchOpenLibrary({ query: goodreadsRowSearchQuery(row), limit: 3 })).find((hit) =>
      titlesMatch(title, hit.work.canonicalTitle),
    )?.work;
  return work ? { ...catalogWorkToMediaItem(work), type: 'book' } : null;
}

async function importRow(row: GoodreadsImportRow): Promise<ImportGoodreadsCsvRowResult> {
  const title = row.title?.trim();
  if (!title) return { rowIndex: row.rowIndex, title: '(empty)', ok: false, error: 'Empty title' };
  const result = { rowIndex: row.rowIndex, title };
  try {
    const found = await findBook(row, title);
    if (!found) return { ...result, ok: false, error: 'Open Library does not know this one' };
    const media = await store(found);
    const existing = await getLibraryItem(media.id);
    const status = mapGoodreadsShelfToStatus(row.exclusiveShelf);
    const { sample: _sample, ...kept } = existing ?? { mediaId: media.id, addedAt: Date.now() };
    await putLibraryItem({
      ...kept,
      status,
      updatedAt: Date.now(),
      sanctuaryIntent: intentForStatus(status),
      userRating: mapGoodreadsRatingToSubsume(row.myRating) ?? existing?.userRating,
      contemplatedAt: parseGoodreadsDate(row.dateRead) ?? existing?.contemplatedAt,
    });
    return { ...result, ok: true, mediaId: media.id, status };
  } catch (err) {
    logger.warn('[Subsume] Goodreads row failed:', title, err);
    return { ...result, ok: false, error: err instanceof Error ? err.message : 'Import failed' };
  }
}

export async function importGoodreads({
  csvText,
  cap = GOODREADS_IMPORT_BATCH_CAP,
}: ImportGoodreadsCsvRequest): Promise<ImportGoodreadsCsvResponse> {
  if (typeof csvText !== 'string') throw new Error('There is no Goodreads file to read.');
  const limit = Math.min(Math.max(1, Math.floor(cap)), GOODREADS_IMPORT_BATCH_CAP);
  const { rows, totalDataRows, truncated, warnings } = parseGoodreadsCsv(csvText, { cap: limit });
  const results: ImportGoodreadsCsvRowResult[] = [];
  for (const row of rows) results.push(await importRow(row)); // One at a time, to go easy on Open Library.
  const imported = results.filter(({ ok }) => ok).length;
  const skipped = results.filter(({ title }) => title === '(empty)').length;
  return {
    imported,
    skipped,
    failed: results.length - imported - skipped,
    truncated,
    totalDataRows,
    processed: rows.length,
    results,
    warnings,
  };
}
