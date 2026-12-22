import { useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import {
  MessageType,
  WatchAlert,
  WatchAlertKind,
  CreateWatchAlertRequest,
} from '@/shared/types';
import { AVAILABLE_GENRES } from '@/shared/genres';
import { AVAILABLE_PLATFORMS } from '@/shared/platforms';
import {
  PREMIERE_ALERTS_TITLE,
  FILMS_TAB_LABEL,
  SERIES_TAB_LABEL,
  mediumLabel,
} from '@/shared/productCopy';
import { CheckChips } from '../components/CheckChips';
import { ConfirmButton } from '../components/ConfirmButton';
import { EmptyState } from '../components/EmptyState';
import { ErrorNote, Loading, PageHeader } from '../components/Page';
import '../styles/forms.css';

type AlertFormType = NonNullable<CreateWatchAlertRequest['type']>;

const BOOK_ALERT_KIND_OPTIONS: Array<{
  id: WatchAlertKind;
  label: string;
}> = [
  { id: 'new_release', label: 'New releases' },
  { id: 'translation', label: 'Translations' },
  { id: 'new_edition', label: 'New editions' },
  { id: 'adaptation', label: 'Adaptations' },
];

const ALERT_KIND_LABELS: Record<WatchAlertKind, string> = {
  new_release: 'new release',
  translation: 'translation',
  new_edition: 'new edition',
  adaptation: 'adaptation',
  news: 'news',
};

const EMPTY_FORM: CreateWatchAlertRequest = {
  name: '',
  type: 'both',
  genres: [],
  platforms: [],
  keyword: '',
  authorKeyword: '',
  alertTypes: [],
  enabled: true,
};

/** "Films, Drama, Netflix, title has “dune”": what an alert is watching for. */
function describeAlert(alert: WatchAlert): string {
  const names = (ids: string[] | undefined, options: readonly { id: string; name: string }[]) =>
    (ids ?? []).flatMap((id) => options.find((option) => option.id === id)?.name ?? []);
  const isBook = alert.type === 'book';

  const parts = [
    isBook ? 'Books' : alert.type && alert.type !== 'both' ? mediumLabel(alert.type) : '',
    ...(isBook ? [] : names(alert.genres, AVAILABLE_GENRES)),
    ...(isBook ? [] : names(alert.platforms, AVAILABLE_PLATFORMS)),
    alert.keyword?.trim() && `title has “${alert.keyword.trim()}”`,
    alert.authorKeyword?.trim() && `by “${alert.authorKeyword.trim()}”`,
    ...(alert.alertTypes ?? []).map((kind) => ALERT_KIND_LABELS[kind] ?? kind),
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : 'All new releases';
}

function formatTimestamp(timestamp?: number): string {
  if (!timestamp) return 'never';
  return new Date(timestamp).toLocaleString();
}

export function Alerts() {
  const [alerts, setAlerts] = useState<WatchAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CreateWatchAlertRequest>(EMPTY_FORM);
  const [actionError, setActionError] = useState<string | null>(null);

  const isBookForm = form.type === 'book';

  const loadAlerts = async () => {
    setLoading(true);
    try {
      const res = await sendMessage<Record<string, never>, WatchAlert[]>(MessageType.GET_WATCH_ALERTS, {});
      if (res.success && res.data) {
        setAlerts(res.data);
      }
    } catch (err) {
      console.error('Failed to load alerts', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const toggleFormArrayItem = (
    key: 'genres' | 'platforms',
    id: string
  ) => {
    const current = form[key] || [];
    const updated = current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id];
    setForm({ ...form, [key]: updated });
  };

  const handleTypeChange = (type: AlertFormType) => {
    if (type === 'book') {
      setForm({
        ...form,
        type,
        genres: [],
        platforms: [],
      });
    } else {
      setForm({
        ...form,
        type,
        authorKeyword: '',
        alertTypes: [],
      });
    }
  };

  const toggleAlertKind = (kind: WatchAlertKind) => {
    const current = form.alertTypes || [];
    const updated = current.includes(kind)
      ? current.filter((k) => k !== kind)
      : [...current, kind];
    setForm({ ...form, alertTypes: updated });
  };

  const handleCreate = async (e: Event) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setActionError('Give the alert a name.');
      return;
    }

    if (form.type === 'book' && !form.keyword?.trim() && !form.authorKeyword?.trim()) {
      setActionError('A book alert needs a word from the title, or an author.');
      return;
    }

    setSaving(true);
    setActionError(null);
    try {
      const res = await sendMessage<CreateWatchAlertRequest, WatchAlert>(
        MessageType.CREATE_WATCH_ALERT,
        {
          ...form,
          name: form.name.trim(),
          keyword: form.keyword?.trim() || undefined,
          authorKeyword:
            form.type === 'book'
              ? form.authorKeyword?.trim() || undefined
              : undefined,
          genres: form.type === 'book' ? [] : form.genres,
          platforms: form.type === 'book' ? [] : form.platforms,
          alertTypes:
            form.type === 'book' && form.alertTypes && form.alertTypes.length > 0
              ? form.alertTypes
              : undefined,
        }
      );
      if (res.success && res.data) {
        setAlerts((prev) => [res.data!, ...prev]);
        setForm(EMPTY_FORM);
        setShowForm(false);
      }
    } catch (err) {
      console.error('Failed to create alert', err);
      setActionError(err instanceof Error ? err.message : 'Failed to create alert.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (alert: WatchAlert) => {
    const updated: WatchAlert = { ...alert, enabled: !alert.enabled };
    setActionError(null);
    try {
      await sendMessage(MessageType.UPDATE_WATCH_ALERT, { alert: updated });
      setAlerts((prev) => prev.map((item) => (item.id === alert.id ? updated : item)));
    } catch (err) {
      console.error('Failed to update alert', err);
      setActionError(err instanceof Error ? err.message : 'Failed to update alert.');
    }
  };

  const handleDelete = async (id: string) => {
    setActionError(null);
    try {
      await sendMessage(MessageType.DELETE_WATCH_ALERT, { id });
      setAlerts((prev) => prev.filter((alert) => alert.id !== id));
    } catch (err) {
      console.error('Failed to delete alert', err);
      setActionError(err instanceof Error ? err.message : 'Failed to delete alert.');
    }
  };

  return (
    <div className="page-container">
      <PageHeader title={PREMIERE_ALERTS_TITLE}>
        Name what you are waiting for. A notification arrives when it does.
      </PageHeader>
      <ErrorNote>{actionError}</ErrorNote>

      {!showForm && (alerts.length > 0 || loading) && (
        <button type="button" className="btn btn--primary" onClick={() => setShowForm(true)}>
          New alert
        </button>
      )}

      {showForm && (
        <form className="form panel" onSubmit={handleCreate}>
          <label className="field">
            Name
            <input
              id="alert-name"
              type="text"
              autoFocus
              placeholder={isBookForm ? 'New Murakami' : 'A24 films'}
              value={form.name}
              onInput={(e) => setForm({ ...form, name: e.currentTarget.value })}
            />
          </label>

          <label className="field">
            Format
            <select
              id="alert-format"
              value={form.type || 'both'}
              onChange={(e) => handleTypeChange(e.currentTarget.value as AlertFormType)}
            >
              <option value="both">
                {FILMS_TAB_LABEL} and {SERIES_TAB_LABEL.toLowerCase()}
              </option>
              <option value="movie">{FILMS_TAB_LABEL}</option>
              <option value="tv">{SERIES_TAB_LABEL}</option>
              <option value="book">Books</option>
            </select>
          </label>

          {!isBookForm && (
            <>
              <CheckChips
                legend="Genres"
                options={AVAILABLE_GENRES}
                chosen={form.genres}
                onToggle={(id) => toggleFormArrayItem('genres', id)}
              />
              <CheckChips
                legend="Platforms"
                options={AVAILABLE_PLATFORMS}
                chosen={form.platforms}
                onToggle={(id) => toggleFormArrayItem('platforms', id)}
              />
            </>
          )}

          <label className="field">
            Word in the title (optional)
            <input
              id="alert-keyword"
              type="text"
              value={form.keyword || ''}
              onInput={(e) => setForm({ ...form, keyword: e.currentTarget.value })}
            />
          </label>

          {isBookForm && (
            <>
              <label className="field">
                Author (optional)
                <input
                  id="alert-author"
                  type="text"
                  value={form.authorKeyword || ''}
                  onInput={(e) => setForm({ ...form, authorKeyword: e.currentTarget.value })}
                />
              </label>
              <CheckChips
                legend="Tell me about (optional)"
                hint="Open Library does not record every translation, edition, or adaptation, so some will be missed."
                options={BOOK_ALERT_KIND_OPTIONS.map((o) => ({ id: o.id, name: o.label }))}
                chosen={form.alertTypes}
                onToggle={(id) => toggleAlertKind(id as WatchAlertKind)}
              />
            </>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : 'Create alert'}
            </button>
            <button type="button" className="btn" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading && <Loading>Loading alerts…</Loading>}

      {!loading && alerts.length === 0 && !showForm && (
        <EmptyState
          title="No alerts yet"
          actions={[{ label: 'New alert', onClick: () => setShowForm(true), primary: true }]}
        >
          <p>Watch for a genre, a platform, a title, or an author.</p>
        </EmptyState>
      )}

      {alerts.length > 0 && (
        <ul className="rows">
          {alerts.map((alert) => (
            <li key={alert.id} className="row">
              <div>
                <h2 className="row-title">{alert.name}</h2>
                <p className="row-text">{describeAlert(alert)}</p>
                <p className="row-text">
                  Last checked {formatTimestamp(alert.lastCheckedAt)}
                  {alert.lastMatchAt && `, last found something ${formatTimestamp(alert.lastMatchAt)}`}
                </p>
              </div>
              <div className="row-actions">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={alert.enabled}
                    onChange={() => void handleToggleEnabled(alert)}
                  />
                  On
                </label>
                <ConfirmButton
                  className="btn btn--text"
                  label={`Delete alert ${alert.name}`}
                  onConfirm={() => void handleDelete(alert.id)}
                >
                  Delete
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
