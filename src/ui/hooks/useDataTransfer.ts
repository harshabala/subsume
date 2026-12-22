import { useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { EXPORT_KEEP_FILE_NOTICE } from '@/shared/productCopy';
import { MessageType, type ImportGoodreadsCsvResponse } from '@/shared/types';
import { validateImportData } from '@/shared/validation';
import { useNotice } from '../components/NoticeProvider';
import { formatUserError } from '../utils/formatUserError';

/** Each row is looked up in Open Library, one after another. */
const GOODREADS_TIMEOUT_MS = 180_000;
const FAILURES_SHOWN = 5;

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function summarise(result: ImportGoodreadsCsvResponse): string {
  const parts = [
    `${result.imported} imported`,
    result.failed > 0 && `${result.failed} not found`,
    result.skipped > 0 && `${result.skipped} skipped`,
  ].filter(Boolean);
  const read = result.truncated ? `the first ${result.processed} of ` : '';
  return `${parts.join(', ')}, from ${read}${result.totalDataRows} rows.`;
}

/** Everything that moves an archive in or out of this device by file. */
export function useDataTransfer() {
  const { showNotice } = useNotice();
  const [importingGoodreads, setImportingGoodreads] = useState(false);
  const [goodreadsSummary, setGoodreadsSummary] = useState<string | null>(null);

  const attempt = async (failed: string, action: () => Promise<string>) => {
    try {
      showNotice(await action(), 'success');
    } catch (err) {
      showNotice(`${failed}: ${formatUserError(err)}`, 'error');
    }
  };

  const exportLibrary = () =>
    attempt('The export did not work', async () => {
      const { data } = await sendMessage(MessageType.EXPORT_LIBRARY, {});
      download('subsume_library.json', data);
      return EXPORT_KEEP_FILE_NOTICE;
    });

  const importLibrary = (file: File) =>
    attempt('The file could not be imported', async () => {
      const data = validateImportData(JSON.parse(await file.text()));
      await sendMessage(MessageType.IMPORT_LIBRARY, data);
      return 'Your archive has been imported.';
    });

  const addHighlights = () =>
    attempt('The films could not be added', async () => {
      const { data } = await sendMessage<Record<string, never>, { libraryAdded?: number }>(
        MessageType.RESTORE_DEMO_LIBRARY,
        {},
      );
      return data?.libraryAdded ? `${data.libraryAdded} titles added.` : 'You have them all already.';
    });

  const importGoodreads = async (file: File) => {
    setImportingGoodreads(true);
    setGoodreadsSummary(null);
    try {
      const { data } = await sendMessage<{ csvText: string }, ImportGoodreadsCsvResponse>(
        MessageType.IMPORT_GOODREADS_CSV,
        { csvText: await file.text() },
        GOODREADS_TIMEOUT_MS,
      );
      if (!data) throw new Error('no result came back');
      const missed = data.results
        .filter((row) => !row.ok)
        .slice(0, FAILURES_SHOWN)
        .map((row) => row.title);
      setGoodreadsSummary(
        [summarise(data), missed.length > 0 && `Not found: ${missed.join(', ')}.`]
          .filter(Boolean)
          .join(' '),
      );
    } catch (err) {
      showNotice(`The Goodreads file could not be imported: ${formatUserError(err)}`, 'error');
    } finally {
      setImportingGoodreads(false);
    }
  };

  return {
    exportLibrary,
    importLibrary,
    importGoodreads,
    importingGoodreads,
    goodreadsSummary,
    addHighlights,
  };
}
