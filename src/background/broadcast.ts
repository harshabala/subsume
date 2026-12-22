import type { BroadcastMessage } from '@/shared/types';

/** Tells every open page of Subsume. Nobody listening is not an error. */
export function broadcast(message: BroadcastMessage): void {
  chrome.runtime.sendMessage(message)?.catch?.(() => {});
}
