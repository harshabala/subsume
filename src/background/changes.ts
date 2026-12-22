/** Called after anything in the archive changes: pages redraw, and the cloud copy follows. */
import { broadcast } from './broadcast';
import { syncSoon } from './sync';

export function archiveChanged(): void {
  broadcast({ type: 'SHELF_CHANGED' });
  void syncSoon();
}
