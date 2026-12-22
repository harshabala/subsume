import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import {
  ACTIVATION_METRICS_KEY,
  DEFAULT_ACTIVATION_METRICS,
  getActivationMetrics,
  type ActivationMetrics,
} from '@/shared/activationMetrics';
import {
  clearDiagnosticLogs,
  formatDiagnosticLogs,
  getDiagnosticLogs,
  type DiagnosticEntry,
  type DiagnosticLevel,
} from '@/shared/diagnosticLog';
import { GOOGLE_CLIENT_ID, GOOGLE_OAUTH_REDIRECT_URI_REGISTERED } from '@/shared/googleDriveOAuth';
import { WEEKLY_SELECTION_LABEL } from '@/shared/productCopy';
import type { SystemLog } from '@/shared/types';
import { formatDate } from '../lib/formatDate';
import { formatUserError } from '../utils/formatUserError';
import { ConfirmButton } from './ConfirmButton';
import { useNotice } from './NoticeProvider';
import { Group } from './settings/fields';

const PAGE_SIZE = 20;
const MAX_ENTRIES = 500;

const LEVELS: Record<DiagnosticLevel, string> = {
  error: 'Error',
  warn: 'Warning',
  info: 'Information',
  debug: 'Detail',
};

const SOURCES: Record<string, string> = {
  'bg.startup': 'Startup',
  'drive.connect': 'Google Drive',
  'drive.oauth': 'Google sign-in',
  'settings.drive': 'Settings',
  'ui.sendMessage': 'Messaging',
  'bg.handler': 'Background',
  system: 'System',
};

const sourceLabel = (source: string) => SOURCES[source] ?? source;

function fromSystemLog(log: SystemLog, index: number): DiagnosticEntry {
  const { details } = log;
  return {
    id: `sys-${log.timestamp}-${index}`,
    at: new Date(log.timestamp).toISOString(),
    level: log.level,
    source: 'system',
    message: log.message,
    detail:
      details === undefined || typeof details === 'string'
        ? details
        : JSON.stringify(details, null, 2),
  };
}

/** Both logs as one, newest first. */
async function loadEntries(): Promise<DiagnosticEntry[]> {
  const [diagnostics, stored] = await Promise.all([
    getDiagnosticLogs(),
    chrome.storage.local.get('system_logs'),
  ]);
  const system = ((stored.system_logs as SystemLog[] | undefined) ?? []).map(fromSystemLog);
  return [...system, ...diagnostics]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, MAX_ENTRIES);
}

export function SettingsDiagnosticsPanel() {
  const { showNotice } = useNotice();
  const [entries, setEntries] = useState<DiagnosticEntry[]>([]);
  const [activation, setActivation] = useState<ActivationMetrics>(DEFAULT_ACTIVATION_METRICS);
  const [level, setLevel] = useState<DiagnosticLevel | 'all'>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const refresh = useCallback(async () => {
    const [logs, metrics] = await Promise.all([loadEntries(), getActivationMetrics()]);
    setEntries(logs);
    setActivation(metrics);
  }, []);

  useEffect(() => {
    void refresh();
    const onStorage = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      const ours = ['subsumeDiagnosticLog', 'system_logs', ACTIVATION_METRICS_KEY];
      if (area === 'local' && ours.some((key) => key in changes)) void refresh();
    };
    chrome.storage.onChanged.addListener(onStorage);
    return () => chrome.storage.onChanged.removeListener(onStorage);
  }, [refresh]);

  const matching = useMemo(() => {
    const words = query.trim().toLowerCase();
    return entries.filter(
      (entry) =>
        (level === 'all' || entry.level === level) &&
        [entry.message, sourceLabel(entry.source), entry.detail ?? '']
          .join('\n')
          .toLowerCase()
          .includes(words),
    );
  }, [entries, level, query]);

  const copyLog = async () => {
    try {
      await navigator.clipboard.writeText(
        formatDiagnosticLogs([...entries].reverse(), chrome.runtime.id),
      );
      showNotice('The log is copied.', 'success');
    } catch (err) {
      showNotice(`The log could not be copied: ${formatUserError(err)}`, 'error');
    }
  };

  const clearLog = async () => {
    await clearDiagnosticLogs();
    await chrome.storage.local.set({ system_logs: [] });
    await refresh();
  };

  return (
    <>
      <Group title="Log">
        <div className="log-filters">
          <input
            type="search"
            aria-label="Search the log"
            placeholder="Search the log"
            value={query}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
          <select
            aria-label="How serious"
            value={level}
            onChange={(e) => setLevel(e.currentTarget.value as DiagnosticLevel | 'all')}
          >
            <option value="all">Everything</option>
            {Object.entries(LEVELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {matching.length === 0 ? (
          <p>{entries.length === 0 ? 'Nothing has been logged.' : 'Nothing matches.'}</p>
        ) : (
          <div className="log">
            {matching.slice(0, limit).map((entry) => (
              <details key={entry.id} className="log-entry">
                <summary>
                  <span className="log-level" data-level={entry.level}>
                    {LEVELS[entry.level]}
                  </span>
                  <span className="log-message">{entry.message}</span>
                </summary>
                <p className="facts">
                  {sourceLabel(entry.source)}, {new Date(entry.at).toLocaleString()}
                </p>
                <pre className="settings-pre">
                  {[entry.message, entry.detail].filter(Boolean).join('\n\n')}
                </pre>
              </details>
            ))}
          </div>
        )}

        <div className="form-actions">
          {matching.length > limit && (
            <button type="button" className="btn" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
              Show more
            </button>
          )}
          <button
            type="button"
            className="btn"
            disabled={entries.length === 0}
            onClick={() => void copyLog()}
          >
            Copy the log
          </button>
          {entries.length > 0 && (
            <ConfirmButton
              className="btn btn--text"
              label="Clear the log"
              onConfirm={() => void clearLog()}
            >
              Clear
            </ConfirmButton>
          )}
        </div>
      </Group>

      <Group title="On this device" lead="Counted here only. Never uploaded.">
        <dl className="log-facts" data-testid="activation-metrics">
          <dt>Times opened</dt>
          <dd>{activation.appOpens}</dd>
          <dt>Titles saved</dt>
          <dd>{activation.inscriptionsTotal}</dd>
          <dt>First one saved</dt>
          <dd>
            {activation.firstInscriptionAt ? formatDate(activation.firstInscriptionAt) : 'Not yet'}
          </dd>
          <dt>{WEEKLY_SELECTION_LABEL} opened</dt>
          <dd>{activation.weeklySelectionOpens}</dd>
          <dt>Version</dt>
          <dd>
            {chrome.runtime.getManifest().version} <UpdateCheck />
          </dd>
        </dl>
      </Group>

      <Group title="Google sign-in" lead="For setting up the OAuth client in Google Cloud.">
        <dl className="log-facts">
          <dt>Extension ID</dt>
          <dd>
            <code>{chrome.runtime.id}</code>
          </dd>
          <dt>Client ID</dt>
          <dd>
            <code>{GOOGLE_CLIENT_ID}</code>
          </dd>
          <dt>Redirect registered</dt>
          <dd>
            <code>{GOOGLE_OAUTH_REDIRECT_URI_REGISTERED}</code>
          </dd>
          <dt>Redirect in use</dt>
          <dd>
            <code>{chrome.identity.getRedirectURL()}</code>
          </dd>
        </dl>
      </Group>
    </>
  );
}

const UPDATE_TEXT: Record<string, string> = {
  no_update: 'Up to date',
  update_available: 'A new version is ready. Restart Chrome to use it.',
  throttled: 'Chrome has checked too often. Try again later.',
};

function UpdateCheck() {
  const [result, setResult] = useState<string | null>(null);

  const check = async () => {
    setResult('Checking…');
    try {
      const { status } = await chrome.runtime.requestUpdateCheck();
      setResult(UPDATE_TEXT[status] ?? status);
    } catch (err) {
      setResult(formatUserError(err));
    }
  };

  if (result) return <span role="status">({result})</span>;
  return (
    <button type="button" className="btn btn--text" onClick={() => void check()}>
      Check for updates
    </button>
  );
}
