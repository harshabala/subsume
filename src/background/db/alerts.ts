import type { WatchAlert } from '@/shared/types';
import { getDb } from './connection';

export async function getAllWatchAlerts(): Promise<WatchAlert[]> {
  const db = await getDb();
  const items = await db.getAllFromIndex('alerts', 'by-created');
  return items.reverse();
}

export async function putWatchAlert(alert: WatchAlert): Promise<void> {
  const db = await getDb();
  await db.put('alerts', alert);
}

export async function deleteWatchAlert(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('alerts', id);
}
