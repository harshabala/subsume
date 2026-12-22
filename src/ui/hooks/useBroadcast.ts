import { useEffect, useRef } from 'preact/hooks';
import type { BroadcastMessage } from '@/shared/types';

/** Calls `onMessage` when the background says something changed, in this tab or another. */
export function useBroadcast<K extends BroadcastMessage['type']>(
  type: K,
  onMessage: (message: Extract<BroadcastMessage, { type: K }>) => void,
): void {
  const latest = useRef(onMessage);
  latest.current = onMessage;

  useEffect(() => {
    const listener = (message: Partial<BroadcastMessage> | undefined) => {
      if (message?.type === type) {
        latest.current(message as Extract<BroadcastMessage, { type: K }>);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [type]);
}
