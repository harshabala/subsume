import { useCallback, useEffect, useState } from 'preact/hooks';
import { CONNECT_GOOGLE_DRIVE_TIMEOUT_MS, sendMessage } from '@/shared/messages';
import { MessageType, type SyncStatus } from '@/shared/types';
import { useBroadcast } from './useBroadcast';

export interface Sync {
  status: SyncStatus | null;
  problem: string | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  syncNow: () => Promise<void>;
}

export function useSync(): Sync {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useBroadcast('SYNC_CHANGED', (message) => setStatus(message.status));

  const ask = useCallback(
    async (
      type:
        | MessageType.GET_SYNC_STATUS
        | MessageType.CONNECT_GOOGLE_DRIVE
        | MessageType.DISCONNECT_GOOGLE_DRIVE
        | MessageType.SYNC_NOW,
    ) => {
      setProblem(null);
      try {
        const { data } = await sendMessage(type, {}, CONNECT_GOOGLE_DRIVE_TIMEOUT_MS);
        setStatus(data);
      } catch (err) {
        setProblem(err instanceof Error ? err.message : 'Google Drive could not be reached.');
      }
    },
    [],
  );
  useEffect(() => void ask(MessageType.GET_SYNC_STATUS), [ask]);

  return {
    status,
    problem,
    connect: () => ask(MessageType.CONNECT_GOOGLE_DRIVE),
    disconnect: () => ask(MessageType.DISCONNECT_GOOGLE_DRIVE),
    syncNow: () => ask(MessageType.SYNC_NOW),
  };
}
