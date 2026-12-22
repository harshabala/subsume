import { useCallback, useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { MessageType } from '@/shared/types';
import type { Reflection, ReflectionKind } from '@/shared/catalogTypes';
import { formatDate } from '../lib/formatDate';
import { ErrorNote } from './Page';

export interface ReflectionTimelineProps {
  workId: string;
  medium?: 'movie' | 'tv' | 'book';
  /** Offer questions to start from when the title was given up on. */
  showAbandonPrompts?: boolean;
}

const KIND_LABELS: Record<ReflectionKind, string> = {
  first_impression: 'First impression',
  progress_note: 'Progress',
  completion_reflection: 'Completion',
  later_reflection: 'Later',
  quotation: 'Quotation',
  idea_spark: 'Idea spark',
};

const ABANDON_CHIPS = [
  'What made you stop?',
  'Would you try it again in another mood?',
  'Was it pacing, voice, subject, or length?',
];

export function ReflectionTimeline({
  workId,
  medium = 'movie',
  showAbandonPrompts = false,
}: ReflectionTimelineProps) {
  const [reflections, setReflections] = useState<Reflection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [locationLabel, setLocationLabel] = useState('');

  const load = useCallback(async () => {
    if (!workId) return;
    setError(null);
    try {
      const res = await sendMessage<{ workId: string }, Reflection[]>(
        MessageType.GET_REFLECTIONS,
        { workId },
      );
      setReflections(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load reflections');
      setReflections([]);
    }
  }, [workId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async () => {
    const trimmed = body.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await sendMessage(MessageType.ADD_REFLECTION, {
        workId,
        kind: 'later_reflection' as ReflectionKind,
        body: trimmed,
      });
      setBody('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save reflection');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddQuote = async () => {
    const text = quoteText.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await sendMessage(MessageType.ADD_REFLECTION, {
        workId,
        kind: 'quotation' as ReflectionKind,
        body: text,
        userEnteredQuote: {
          text,
          locationLabel: locationLabel.trim() || undefined,
        },
      });
      finishQuote();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save quotation');
    } finally {
      setSubmitting(false);
    }
  };

  const finishQuote = () => {
    setShowQuoteForm(false);
    setQuoteText('');
    setLocationLabel('');
  };

  return (
    <section className="detail-section" data-testid="reflection-timeline">
      <h3>
        <label for="reflection-timeline-input">Later thoughts</label>
      </h3>

      {reflections.length > 0 && (
        <ul className="detail-list" data-testid="reflection-timeline-list">
          {reflections.map((r) => (
            <li key={r.id} data-kind={r.kind}>
              <p className="facts">
                {KIND_LABELS[r.kind] ?? r.kind},{' '}
                <time dateTime={new Date(r.createdAt).toISOString()}>
                  {formatDate(r.createdAt)}
                </time>
                {r.spoiler && ', spoiler'}
              </p>
              {r.title && <h4>{r.title}</h4>}
              <p className="own-words">
                {r.kind === 'quotation' && r.userEnteredQuote
                  ? `“${r.userEnteredQuote.text}”`
                  : r.body}
              </p>
              {r.userEnteredQuote?.locationLabel && (
                <p className="facts">{r.userEnteredQuote.locationLabel}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {showAbandonPrompts && (
        <div className="chips" data-testid="reflection-abandon-prompts">
          {ABANDON_CHIPS.map((chip) => (
            <button
              type="button"
              key={chip}
              className="chip"
              onClick={() => setBody((prev) => `${prev.trim() ? `${prev.trim()}\n` : ''}${chip} `)}
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      <textarea
        id="reflection-timeline-input"
        aria-label="Reflection text"
        className="own-words"
        rows={2}
        value={body}
        placeholder="What has changed since?"
        onInput={(e) => setBody(e.currentTarget.value)}
        data-testid="reflection-timeline-input"
      />
      <div className="form-actions">
        <button
          type="button"
          className="btn"
          disabled={!body.trim() || submitting}
          onClick={() => void handleAdd()}
          data-testid="reflection-timeline-add"
        >
          {submitting ? 'Saving…' : 'Add thought'}
        </button>
        {medium === 'book' && !showQuoteForm && (
          <button
            type="button"
            className="btn btn--text"
            data-testid="reflection-quote-open"
            onClick={() => setShowQuoteForm(true)}
          >
            Add quotation
          </button>
        )}
      </div>

      {showQuoteForm && (
        <div className="form" data-testid="reflection-quote-section">
          <textarea
            id="reflection-quote-text"
            aria-label="Quotation text"
            className="own-words"
            rows={2}
            value={quoteText}
            placeholder="A passage to keep"
            onInput={(e) => setQuoteText(e.currentTarget.value)}
            data-testid="reflection-quote-text"
          />
          <input
            id="reflection-quote-location"
            type="text"
            aria-label="Quotation location"
            value={locationLabel}
            placeholder="Chapter 4, page 112"
            onInput={(e) => setLocationLabel(e.currentTarget.value)}
            data-testid="reflection-quote-location"
          />
          <div className="form-actions">
            <button
              type="button"
              className="btn"
              disabled={!quoteText.trim() || submitting}
              onClick={() => void handleAddQuote()}
              data-testid="reflection-quote-save"
            >
              Save quotation
            </button>
            <button type="button" className="btn btn--text" onClick={finishQuote}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <ErrorNote>{error}</ErrorNote>
    </section>
  );
}
