/**
 * Keeps this device and the owner's Google Drive the same, without being asked.
 *
 * Every sync brings the cloud copy in first, title by title, and only then sends the result up, so
 * a second device can never overwrite the first. It runs soon after a change, when the browser
 * starts, and a few times a day.
 */
import { logger } from '@/shared/logger';
import type { ImportLibraryData, SyncStatus } from '@/shared/types';
import { validateImportData } from '@/shared/validation';
import { broadcast } from './broadcast';
import {
  downloadDatabaseBackup,
  getDriveConnectionStatus,
  SignInNeededError,
  uploadDatabaseBackup,
} from './drive-sync';
import { exportLibraryData, importLibraryData } from './storage';

const STATUS_KEY = 'subsume_sync_status';
export const SYNC_SOON = 'subsume-sync-soon';
export const SYNC_REGULARLY = 'subsume-sync';
const EVERY_MINUTES = 180;
/** Chrome's shortest alarm. Enough for a burst of edits to settle into one sync. */
const SOON_MINUTES = 0.5;

type Saved = Pick<SyncStatus, 'state' | 'at' | 'problem'>;

export async function getSyncStatus(): Promise<SyncStatus> {
  const { connected, email } = await getDriveConnectionStatus();
  if (!connected) return { state: 'off' };
  const saved = (await chrome.storage.local.get(STATUS_KEY))[STATUS_KEY] as Saved | undefined;
  if (running) return { ...saved, state: 'syncing', email };
  // A sync the browser cut short did not finish.
  return { ...saved, state: !saved || saved.state === 'syncing' ? 'waiting' : saved.state, email };
}

async function report(change: Partial<Saved>): Promise<void> {
  const saved = (await chrome.storage.local.get(STATUS_KEY))[STATUS_KEY] as Saved | undefined;
  await chrome.storage.local.set({ [STATUS_KEY]: { state: 'waiting', ...saved, problem: undefined, ...change } });
  broadcast({ type: 'SYNC_CHANGED', status: await getSyncStatus() });
}

/**
 * The archive without the moments it was written, so two equal copies compare equal. The catalogue
 * is rebuilt from the titles, so when that last happened says nothing either.
 */
export function fingerprint({ exportedAt: _at, works, ...data }: ImportLibraryData): string {
  const catalogue = works?.map(({ updatedAt: _updated, ...work }) => work);
  const kept = Object.entries({ ...data, works: catalogue }).filter(([, value]) => value !== undefined);
  const rows = kept.map(([name, value]) => [
    name,
    Array.isArray(value) ? value.map((row) => JSON.stringify(row, sortedKeys)).sort() : value,
  ]);
  return JSON.stringify(rows.sort(([a], [b]) => String(a).localeCompare(String(b))));
}

function sortedKeys(_key: string, value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
}

let running: Promise<void> | null = null;
let again = false;

export async function syncNow(): Promise<SyncStatus> {
  if (!(await getDriveConnectionStatus()).connected) return { state: 'off' };
  if (running) {
    again = true;
    await running;
  } else {
    running = run();
    try {
      await running;
    } finally {
      running = null;
    }
    if (again) {
      again = false;
      return syncNow();
    }
  }
  const status = await getSyncStatus();
  broadcast({ type: 'SYNC_CHANGED', status });
  return status;
}

async function run(): Promise<void> {
  try {
    await report({ state: 'syncing' });
    const text = await downloadDatabaseBackup();
    // A copy that cannot be read stops here, before anything is written over it.
    const cloud = text === null ? null : validateImportData(JSON.parse(text));
    const before = fingerprint(await exportLibraryData());
    if (cloud) await importLibraryData(cloud);
    const merged = await exportLibraryData();
    const after = fingerprint(merged);
    if (after !== before) broadcast({ type: 'SHELF_CHANGED' });
    if (!cloud || fingerprint(cloud) !== after) await uploadDatabaseBackup(JSON.stringify(merged));
    await report({ state: 'synced', at: Date.now() });
  } catch (err) {
    logger.warn('[Subsume] Sync did not finish:', err);
    if (err instanceof SignInNeededError) await report({ state: 'sign-in' });
    else if (navigator.onLine === false) await report({ state: 'waiting', problem: 'You are offline.' });
    else await report({ state: 'failed', problem: err instanceof Error ? err.message : String(err) });
  }
}

/** Called after every change. Each call pushes the sync back a little, so edits travel together. */
export async function syncSoon(): Promise<void> {
  if (!(await getDriveConnectionStatus()).connected) return;
  await chrome.alarms.create(SYNC_SOON, { delayInMinutes: SOON_MINUTES });
  await report({ state: 'waiting' });
}

export function keepInSync(): void {
  chrome.alarms.onAlarm.addListener(({ name }) => {
    if (name === SYNC_SOON || name === SYNC_REGULARLY) void syncNow();
  });
  void chrome.alarms.create(SYNC_REGULARLY, { periodInMinutes: EVERY_MINUTES });
  chrome.runtime.onStartup.addListener(() => void syncNow());
}

export async function forgetSync(): Promise<void> {
  await chrome.alarms.clear(SYNC_SOON);
  await chrome.storage.local.remove(STATUS_KEY);
  broadcast({ type: 'SYNC_CHANGED', status: { state: 'off' } });
}
