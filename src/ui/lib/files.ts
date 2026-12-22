import { sendMessage } from '@/shared/messages';
import { MessageType } from '@/shared/types';

function download(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function saveArchiveFile(): Promise<string> {
  const { data } = await sendMessage(MessageType.EXPORT_LIBRARY, {});
  const day = new Date().toISOString().slice(0, 10);
  download(`subsume-${day}.json`, JSON.stringify(data, null, 2), 'application/json');
  return `${data.library?.length ?? 0} titles are in your Downloads folder.`;
}

/** Takes a Subsume backup or a Goodreads export, whichever it turns out to be. */
export async function bringIn(file: File): Promise<string> {
  const text = await file.text();
  if (/\.csv$/i.test(file.name)) {
    const { data } = await sendMessage(MessageType.IMPORT_GOODREADS_CSV, { csvText: text }, 600_000);
    const missed = data.failed > 0 ? ` Open Library did not know ${data.failed}.` : '';
    const more = data.truncated ? ` The first ${data.processed} of ${data.totalDataRows} were read.` : '';
    return `${data.imported} books are on your shelf.${missed}${more}`;
  }
  let backup: unknown;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('That file is not a Subsume backup or a Goodreads export.');
  }
  await sendMessage(MessageType.IMPORT_LIBRARY, backup, 120_000);
  return 'Everything in that file is on your shelf.';
}
