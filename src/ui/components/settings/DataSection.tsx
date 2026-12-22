import { GOODREADS_IMPORT_BATCH_CAP } from '@/shared/goodreadsImport';
import {
  BACKUP_SECTION_PITCH,
  PAID_BACKUP_NOTIFY_HINT,
  PAID_BACKUP_NOTIFY_LABEL,
  PAID_BACKUP_ROW_BODY,
  PAID_BACKUP_ROW_TITLE,
} from '@/shared/productCopy';
import type { UserPreferences } from '@/shared/types';
import { useDataTransfer } from '../../hooks/useDataTransfer';
import { useGoogleDrive } from '../../hooks/useGoogleDrive';
import { ConfirmButton } from '../ConfirmButton';
import { Group, Toggle } from './fields';

interface DataSectionProps {
  prefs: UserPreferences;
  /** The notify flag is kept at once, not with the rest of the settings. */
  onSaveNow: (prefs: UserPreferences) => void;
  onReplayTour?: () => void;
}

export function DataSection({ prefs, onSaveNow, onReplayTour }: DataSectionProps) {
  const transfer = useDataTransfer();
  return (
    <>
      <Group title="A file of your own" lead={BACKUP_SECTION_PITCH}>
        <div className="form-actions">
          <button type="button" className="btn" onClick={() => void transfer.exportLibrary()}>
            Export everything
          </button>
          <FileButton accept=".json" onFile={transfer.importLibrary}>
            Import a Subsume file
          </FileButton>
        </div>
      </Group>

      <DriveBackup />

      <Group
        title="Goodreads"
        lead={`Brings in the books from a Goodreads export, up to ${GOODREADS_IMPORT_BATCH_CAP} at a time. Titles are looked up in Open Library, and some may not be found. Reviews do not come across.`}
      >
        <FileButton
          accept=".csv,text/csv"
          busy={transfer.importingGoodreads}
          onFile={transfer.importGoodreads}
        >
          {transfer.importingGoodreads ? 'Importing…' : 'Import a Goodreads file'}
        </FileButton>
        {transfer.goodreadsSummary && <p role="status">{transfer.goodreadsSummary}</p>}
      </Group>

      <Group
        title="Indian cinema"
        lead="Adds films with Kamal Haasan, Mammootty, and Mohanlal, and Tamil favourites, each with a sample reflection. Nothing you have is replaced."
      >
        <button type="button" className="btn" onClick={() => void transfer.addHighlights()}>
          Add these films
        </button>
      </Group>

      <Group title={PAID_BACKUP_ROW_TITLE} lead={PAID_BACKUP_ROW_BODY} testId="paid-backup-scaffold">
        <Toggle
          checked={Boolean(prefs.paidBackupNotifyRequested)}
          onChange={(requested) =>
            onSaveNow({
              ...prefs,
              paidBackupNotifyRequested: requested,
              paidBackupNotifyAt: requested ? Date.now() : undefined,
            })
          }
          hint={PAID_BACKUP_NOTIFY_HINT}
        >
          {PAID_BACKUP_NOTIFY_LABEL}
        </Toggle>
      </Group>

      {onReplayTour && (
        <Group title="Guided tour">
          <button
            type="button"
            className="btn"
            data-testid="replay-tour-btn-data"
            onClick={onReplayTour}
          >
            Show it again
          </button>
        </Group>
      )}
    </>
  );
}

function DriveBackup() {
  const drive = useGoogleDrive();
  return (
    <Group
      title="Google Drive"
      lead="Keeps a private copy in your Google account, in a place only Subsume can open. It does not appear among your files."
    >
      {drive.status && <p role="status">{drive.status}</p>}
      {drive.connected ? (
        <div className="form-actions">
          <button
            type="button"
            className="btn"
            disabled={drive.busy}
            onClick={() => void drive.backUp()}
          >
            Back up now
          </button>
          <ConfirmButton label="Restore from Google Drive" onConfirm={() => void drive.restore()}>
            Restore
          </ConfirmButton>
          <button
            type="button"
            className="btn btn--text"
            disabled={drive.busy}
            onClick={() => void drive.disconnect()}
          >
            Disconnect
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn"
          disabled={drive.busy}
          aria-busy={drive.busy}
          onClick={() => void drive.connect()}
        >
          {drive.busy ? 'Connecting…' : 'Connect Google Drive'}
        </button>
      )}
    </Group>
  );
}

interface FileButtonProps {
  accept: string;
  busy?: boolean;
  onFile: (file: File) => void;
  children: string;
}

function FileButton({ accept, busy = false, onFile, children }: FileButtonProps) {
  return (
    <label className="btn" aria-busy={busy}>
      {children}
      <input
        type="file"
        className="sr-only"
        accept={accept}
        disabled={busy}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // Cleared so that the same file can be chosen again.
          e.currentTarget.value = '';
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
