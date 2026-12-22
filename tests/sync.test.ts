import { beforeEach, describe, expect, it, vi } from 'vitest';
import { entry, film } from './fixtures/media';

const drive = vi.hoisted(() => ({
  cloud: null as string | null,
  connected: true,
  uploads: 0,
  fail: null as Error | null,
}));
vi.mock('@/background/drive-sync', () => {
  class SignInNeededError extends Error {}
  return {
    SignInNeededError,
    getDriveConnectionStatus: async () => ({ connected: drive.connected, email: 'me@example.com' }),
    downloadDatabaseBackup: async () => {
      if (drive.fail) throw drive.fail;
      return drive.cloud;
    },
    uploadDatabaseBackup: async (text: string) => {
      drive.uploads++;
      drive.cloud = text;
    },
  };
});

import { SignInNeededError } from '@/background/drive-sync';
import { exportLibraryData, getDb, getLibraryItem, putLibraryItem, putMediaItem, removeEntry } from '@/background/storage';
import { fingerprint, getSyncStatus, syncNow } from '@/background/sync';

const clear = async () => {
  const db = await getDb();
  for (const store of db.objectStoreNames) await db.clear(store);
};
const put = async (id: string, userRating: number, updatedAt: number) => {
  await putMediaItem(film(id));
  await putLibraryItem(entry(id, { userRating, updatedAt }));
};

describe('syncing with Drive', () => {
  beforeEach(async () => {
    Object.assign(drive, { cloud: null, connected: true, uploads: 0, fail: null });
    await clear();
  });

  it('saves the first copy, then stays quiet until something changes', async () => {
    await put('wiki_Q1', 8, 100);
    expect((await syncNow()).state).toBe('synced');
    expect(drive.uploads).toBe(1);
    await syncNow();
    expect(drive.uploads).toBe(1);
  });

  it('gives a new device everything, without sending anything back', async () => {
    await put('wiki_Q1', 8, 100);
    await syncNow();
    await clear();
    await syncNow();
    expect((await getLibraryItem('wiki_Q1'))?.userRating).toBe(8);
    expect(drive.uploads).toBe(1);
  });

  it('keeps what both devices added', async () => {
    await put('wiki_Q1', 8, 100);
    await syncNow();
    await clear();
    await put('wiki_Q2', 6, 200);
    await syncNow();
    const saved = JSON.parse(drive.cloud!) as { library: { mediaId: string }[] };
    expect(saved.library.map(({ mediaId }) => mediaId).sort()).toEqual(['wiki_Q1', 'wiki_Q2']);
  });

  it('carries a removal across', async () => {
    await put('wiki_Q1', 8, 100);
    await syncNow();
    await removeEntry('wiki_Q1');
    await syncNow();
    expect(JSON.parse(drive.cloud!).library).toEqual([]);
  });

  it.each(['{ not json', '{"library": 4}'])('never writes over a copy it cannot read: %s', async (broken) => {
    drive.cloud = broken;
    await put('wiki_Q1', 8, 100);
    expect((await syncNow()).state).toBe('failed');
    expect(drive.cloud).toBe(broken);
  });

  it('asks for a sign-in when Google wants one', async () => {
    drive.fail = new SignInNeededError();
    expect((await syncNow()).state).toBe('sign-in');
  });

  it('is off, not failing, without an account', async () => {
    drive.connected = false;
    expect(await syncNow()).toEqual({ state: 'off' });
    expect(await getSyncStatus()).toEqual({ state: 'off' });
  });

  it('compares copies by what they hold, not the order or the date', async () => {
    const data = { ...(await exportLibraryData()), library: [entry('a'), entry('b')] };
    expect(fingerprint(data)).toBe(fingerprint({ ...data, exportedAt: 1, library: [entry('b'), entry('a')] }));
    expect(fingerprint(data)).not.toBe(fingerprint({ ...data, library: [entry('a')] }));
  });
});
