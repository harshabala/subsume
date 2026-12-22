import { useCallback, useEffect, useState } from 'preact/hooks';
import type { WorkRelationType } from '@/shared/catalogTypes';
import { creatorName } from '@/shared/creator';
import { sendMessage } from '@/shared/messages';
import { mediumLabel } from '@/shared/productCopy';
import { MessageType, type MediaItem } from '@/shared/types';
import { formatUserError } from '../../utils/formatUserError';
import { ErrorNote } from '../Page';

type AdaptationDirection = 'adaptation_of' | 'adapted_as';

interface RelatedWork {
  relation: { id: string; relation: WorkRelationType; fromWorkId: string; toWorkId: string };
  label: string;
  linkedWorkId: string;
  linkedWork?: MediaItem;
}

const describe = (work: MediaItem) =>
  [mediumLabel(work.type), work.year, creatorName(work)].filter(Boolean).join(', ');

/** The book behind the film, or the films made from the book. */
export function RelatedWorks({ media }: { media: MediaItem }) {
  const [related, setRelated] = useState<RelatedWork[]>([]);
  /** null while not looking for one to link. */
  const [candidates, setCandidates] = useState<MediaItem[] | null>(null);
  const [direction, setDirection] = useState<AdaptationDirection | null>(null);
  const [searching, setSearching] = useState(false);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isBook = media.type === 'book';

  const load = useCallback(() => {
    sendMessage<{ workId: string }, { related: RelatedWork[] }>(MessageType.GET_RELATED_WORKS, {
      workId: media.id,
    })
      .then((res) => setRelated(res.data?.related ?? []))
      .catch(() => setRelated([]));
  }, [media.id]);

  useEffect(load, [load]);

  const search = async () => {
    setCandidates([]);
    setSearching(true);
    setError(null);
    try {
      const res = await sendMessage<
        { workId: string },
        { candidates: MediaItem[]; direction: AdaptationDirection | null }
      >(MessageType.SEARCH_ADAPTATION_CANDIDATES, { workId: media.id });
      setCandidates(res.data?.candidates ?? []);
      setDirection(res.data?.direction ?? null);
    } catch (err) {
      setError(formatUserError(err));
    } finally {
      setSearching(false);
    }
  };

  const link = async (candidate: MediaItem) => {
    setLinkingId(candidate.id);
    setError(null);
    try {
      await sendMessage(MessageType.ASSERT_WORK_RELATION, {
        fromWorkId: media.id,
        toWorkId: candidate.id,
        relation: direction ?? (isBook ? 'adapted_as' : 'adaptation_of'),
        confidence: 'user_asserted' as const,
        fromMedia: media,
        toMedia: candidate,
      });
      setCandidates(null);
      load();
    } catch (err) {
      setError(formatUserError(err));
    } finally {
      setLinkingId(null);
    }
  };

  return (
    <section className="detail-section" data-testid="related-works-section">
      <h3>Adaptations</h3>
      {related.length > 0 && (
        <ul className="detail-list">
          {related.map((row) => (
            <li key={row.relation.id}>
              <span className="facts">{row.label}</span>{' '}
              <cite>{row.linkedWork?.canonicalTitle ?? row.linkedWorkId}</cite>
              {row.linkedWork && (
                <span className="facts"> {describe(row.linkedWork)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <ErrorNote>{error}</ErrorNote>

      {candidates === null ? (
        <button
          type="button"
          className="btn"
          data-testid="link-adaptation-btn"
          onClick={() => void search()}
        >
          {isBook ? 'Link a film or series' : 'Link the book'}
        </button>
      ) : (
        <div data-testid="adaptation-candidates">
          {searching && <p>Searching…</p>}
          {!searching && candidates.length === 0 && !error && <p>Nothing found for this title.</p>}
          <ul className="detail-list">
            {candidates.map((candidate) => (
              <li key={candidate.id} className="detail-choice">
                <span>
                  <cite>{candidate.canonicalTitle}</cite>{' '}
                  <span className="facts">{describe(candidate)}</span>
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={linkingId !== null}
                  aria-label={`Link ${candidate.canonicalTitle}`}
                  onClick={() => void link(candidate)}
                >
                  {linkingId === candidate.id ? 'Linking…' : 'Link'}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn--text" onClick={() => setCandidates(null)}>
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
