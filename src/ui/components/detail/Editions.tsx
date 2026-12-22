import { useEffect, useState } from 'preact/hooks';
import {
  editionMetaParts,
  formatEditionListLabel,
  sortEditionsPreferredFirst,
} from '@/shared/bookEditions';
import type { BookEdition } from '@/shared/catalogTypes';
import { sendMessage } from '@/shared/messages';
import {
  EDITIONS_SECTION_TITLE,
  EDITIONS_SHARE_ARCHIVE_NOTE,
  PREFERRED_EDITION_BADGE,
  USE_AS_PREFERRED_EDITION_LABEL,
} from '@/shared/productCopy';
import { MessageType } from '@/shared/types';
import { formatUserError } from '../../utils/formatUserError';
import { ErrorNote } from '../Page';

interface EditionsProps {
  workId: string;
  preferredId: string;
  onPrefer: (editionId: string) => void;
}

/** Which printing you mean. */
export function Editions({ workId, preferredId, onPrefer }: EditionsProps) {
  const [editions, setEditions] = useState<BookEdition[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    sendMessage<
      { workId: string },
      { editions: BookEdition[]; preferredEditionId?: string | null }
    >(MessageType.GET_BOOK_EDITIONS, { workId })
      .then(({ data }) => {
        if (!current || !data) return;
        setEditions(data.editions ?? []);
        if (data.preferredEditionId) onPrefer(data.preferredEditionId);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [workId, onPrefer]);

  const prefer = async (editionId: string) => {
    setSaving(true);
    setError(null);
    try {
      await sendMessage(MessageType.SET_PREFERRED_EDITION, { workId, editionId });
      onPrefer(editionId);
    } catch (err) {
      setError(formatUserError(err));
    } finally {
      setSaving(false);
    }
  };

  if (editions.length === 0) return null;
  return (
    <section className="detail-section" data-testid="edition-picker">
      <h3>{EDITIONS_SECTION_TITLE}</h3>
      <p className="section-lead">{EDITIONS_SHARE_ARCHIVE_NOTE}</p>
      <ul className="detail-list">
        {sortEditionsPreferredFirst(editions, preferredId).map((edition) => (
          <li key={edition.id} className="detail-choice" data-testid="edition-row">
            <span>
              <cite>
                {[edition.title || 'Edition', edition.subtitle?.trim()].filter(Boolean).join(': ')}
              </cite>
              <span className="facts"> {editionMetaParts(edition).join(', ')}</span>
            </span>
            {edition.id === preferredId ? (
              <span data-testid="preferred-edition-badge">{PREFERRED_EDITION_BADGE}</span>
            ) : (
              <button
                type="button"
                className="btn"
                data-testid="use-as-preferred-edition"
                disabled={saving}
                aria-label={`${USE_AS_PREFERRED_EDITION_LABEL}: ${formatEditionListLabel(edition)}`}
                onClick={() => void prefer(edition.id)}
              >
                {USE_AS_PREFERRED_EDITION_LABEL}
              </button>
            )}
          </li>
        ))}
      </ul>
      <ErrorNote>{error}</ErrorNote>
    </section>
  );
}
