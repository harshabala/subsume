import { beforeEach, describe, expect, it, vi } from 'vitest';

const resolveTitle = vi.hoisted(() => vi.fn());
vi.mock('@/background/lookup', () => ({
  resolveTitle,
  enrichStored: vi.fn().mockResolvedValue(null),
  store: async (media: MediaItem) => {
    await putMediaItem(media);
    return media;
  },
}));

import { parseSelection } from '@/background/contextMenu';
import { isHostnameDisabled, pageHandlers, readSpotted } from '@/background/handlers/pages';
import { getAllLibraryItems, getDb, putLibraryItem, putMediaItem } from '@/background/storage';
import { MessageType, type MediaItem } from '@/shared/types';
import { entry, film } from './fixtures/media';

const heat = film('wiki_Q3', { canonicalTitle: 'Heat', year: 1995 });
const from = { tab: { url: 'https://example.com/list' } } as chrome.runtime.MessageSender;
const add = (title: unknown) => pageHandlers[MessageType.KEEP_FROM_PAGE](title as never, from);
const undo = (mediaId: string) => pageHandlers[MessageType.UNDO_KEEP]({ mediaId });

describe('what a web page may ask for', () => {
  beforeEach(async () => {
    const db = await getDb();
    for (const store of db.objectStoreNames) await db.clear(store);
    resolveTitle.mockReset().mockResolvedValue(heat);
  });

  it('adds a title once', async () => {
    expect(await add({ title: 'Heat', year: 1995 })).toMatchObject({ mediaId: 'wiki_Q3', isNew: true });
    expect(await add({ title: 'Heat', year: 1995 })).toMatchObject({ mediaId: 'wiki_Q3', isNew: false });
    expect(resolveTitle).toHaveBeenCalledTimes(1);
  });

  it('never keeps which page it came from', async () => {
    await add({ title: 'Heat' });
    const db = await getDb();
    for (const store of db.objectStoreNames) {
      expect(JSON.stringify(await db.getAll(store))).not.toContain('example.com');
    }
  });

  it('answers only with a well-known title, whatever it is sent', async () => {
    const file = 'Taxi Driver\t1976\tm\nSapiens: A Brief History of Humankind\t2011\tb\n';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(file)));
    vi.stubGlobal('chrome', { ...chrome, runtime: { ...chrome.runtime, getURL: (path: string) => path } });
    const ask = (payload: unknown) => pageHandlers[MessageType.KNOWN_TITLE](payload as never);
    expect(await ask({ phrases: ['Saw Taxi Driver', 'Taxi Driver'] })).toEqual({ title: 'Taxi Driver', type: 'movie', year: 1976 });
    expect(await ask({ phrases: ['Sapiens'], isAboutBooks: true })).toMatchObject({ type: 'book' });
    for (const payload of [undefined, {}, { phrases: 'Taxi Driver' }, { phrases: [7, null] }]) expect(await ask(payload)).toBeNull();
    vi.unstubAllGlobals();
  });

  it('checks a title without asking anyone', async () => {
    const fetching = vi.fn();
    vi.stubGlobal('fetch', fetching);
    expect(await pageHandlers[MessageType.CHECK_TITLE]({ title: 'Heat' })).toBeNull();
    expect(fetching).not.toHaveBeenCalled();
    expect(resolveTitle).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('may only take back what was just added and not yet scored', async () => {
    await add({ title: 'Heat' });
    expect(await undo('wiki_Q3')).toEqual({ done: true });
    expect(await getAllLibraryItems()).toEqual([]);
    await putMediaItem(heat);
    await putLibraryItem(entry('wiki_Q3', { addedAt: Date.now() - 120_000 }));
    expect(await undo('wiki_Q3')).toEqual({ done: false });
    await putLibraryItem(entry('wiki_Q3', { addedAt: Date.now(), userRating: 9 }));
    expect(await undo('wiki_Q3')).toEqual({ done: false });
  });

  it('is slowed down when it asks for too much', async () => {
    const busy = { tab: { url: 'https://busy.example/' } } as chrome.runtime.MessageSender;
    const asking = Array.from({ length: 21 }, () => pageHandlers[MessageType.KEEP_FROM_PAGE]({ title: 'Heat' }, busy));
    const results = await Promise.allSettled(asking);
    expect(results.at(-1)!.status).toBe('rejected');
  });

  it('gets nothing for anything but a plain title', () => {
    expect(readSpotted({ title: ' Heat ', year: '1995', type: 'game', isbn: {} })).toEqual({ title: 'Heat' });
    for (const bad of [null, {}, { title: '' }, { title: 4 }, { title: 'x'.repeat(201) }]) expect(readSpotted(bad)).toBeNull();
  });

  it('is left alone when the owner says so, with its subdomains', () => {
    expect(isHostnameDisabled('www.bank.com', ['bank.com'])).toBe(true);
    expect(isHostnameDisabled('notbank.com', ['bank.com', ' '])).toBe(false);
  });
});

describe('selected text', () => {
  it.each([
    ['Heat (1995)', { title: 'Heat', year: 1995 }],
    ['Heat, 1995', { title: 'Heat', year: 1995 }],
    ['“Heat”', { title: 'Heat' }],
    ['Blade Runner 2049', { title: 'Blade Runner', year: 2049 }],
  ])('%s', (text, expected) => {
    expect(parseSelection(text)).toEqual(expected);
  });
});
