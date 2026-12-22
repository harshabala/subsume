import { useEffect, useState } from 'preact/hooks';
import { logDiagnostic } from '@/shared/diagnosticLog';
import { CONNECT_GOOGLE_DRIVE_TIMEOUT_MS, sendMessage } from '@/shared/messages';
import { MessageType } from '@/shared/types';
import { useNotice } from '../components/NoticeProvider';
import { formatUserError } from '../utils/formatUserError';

interface DriveConnection {
  connected: boolean;
  email?: string;
}

const connectedText = (email: string | undefined) =>
  email ? `Connected as ${email}.` : 'Connected.';

/** Google refuses a sign-in from an address it was not told about; say which one to add. */
function connectErrorText(err: unknown): string {
  const message = formatUserError(err);
  if (!/redirect|Google sign-in failed/.test(message)) return message;
  return `${message} Add this redirect address to the OAuth client in Google Cloud: ${chrome.identity.getRedirectURL()}`;
}

export function useGoogleDrive() {
  const { showNotice } = useNotice();
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    sendMessage<Record<string, never>, DriveConnection>(MessageType.GET_DRIVE_STATUS, {})
      .then(({ data }) => {
        if (!data?.connected) return;
        setConnected(true);
        setStatus(connectedText(data.email));
      })
      .catch(() => {});
  }, []);

  const connect = async () => {
    setBusy(true);
    setStatus('A Google sign-in window will open. The first time can take a minute.');
    try {
      const { data } = await sendMessage<Record<string, never>, DriveConnection>(
        MessageType.CONNECT_GOOGLE_DRIVE,
        {},
        CONNECT_GOOGLE_DRIVE_TIMEOUT_MS,
      );
      setConnected(true);
      setStatus(connectedText(data?.email));
      logDiagnostic('info', 'settings.drive', 'Connect Google Drive succeeded');
    } catch (err) {
      setStatus(connectErrorText(err));
      logDiagnostic('error', 'settings.drive', connectErrorText(err));
    } finally {
      setBusy(false);
    }
  };

  const run = async (type: MessageType, done: string, failed: string) => {
    setBusy(true);
    try {
      await sendMessage(type, {});
      showNotice(done, 'success');
      return true;
    } catch (err) {
      showNotice(`${failed}: ${formatUserError(err)}`, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    const done = await run(
      MessageType.DISCONNECT_GOOGLE_DRIVE,
      'Google Drive is disconnected. Your backup stays in your Google account.',
      'Google Drive could not be disconnected',
    );
    if (!done) return;
    setConnected(false);
    setStatus(null);
  };

  return {
    connected,
    status,
    busy,
    connect,
    disconnect,
    backUp: () => run(MessageType.BACKUP_TO_DRIVE, 'Backed up.', 'The backup did not work'),
    restore: () => run(MessageType.RESTORE_FROM_DRIVE, 'Restored.', 'The restore did not work'),
  };
}
