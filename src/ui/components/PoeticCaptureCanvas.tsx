import { useState, useEffect, useRef, useId, useCallback } from 'preact/hooks';
import {
  MessageType,
  type GetMediaItemsRequest,
  type MediaItem,
  type SanctuaryIntent,
} from '@/shared/types';
import { sendMessage } from '@/shared/messages';
import { DEFAULT_EMOTIONS, type EmotionalSpectrum } from '@/shared/emotions';
import { INTENT_LABELS } from '@/shared/statusLabels';
import { EmotionalSliders } from './EmotionalSliders';
import { AuraVisualizer } from './AuraVisualizer';
import { Dialog } from './Dialog';
import { ErrorNote, Loading } from './Page';
import { PosterImage } from './PosterImage';
import { creatorLine } from '@/shared/creator';
import { saveReflection } from '../lib/saveReflection';
import '../styles/forms.css';
import '../styles/capture.css';

export interface PoeticCaptureCanvasProps {
  mediaId: string;
  onClose: () => void;
  onSave?: () => void;
}

/** Long enough to see the aura settle. */
const SAVE_CEREMONY_MS = 280;
const INTENTS: SanctuaryIntent[] = ['keep_memory', 'revisit_this_month', 'wishlist'];
const RATINGS = Array.from({ length: 10 }, (_, i) => i + 1);
/** The rest of the form waits for a sentence, not an essay. */
const RECALL_DISCLOSURE_CHARS = 40;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function PoeticCaptureCanvas({ mediaId, onClose, onSave }: PoeticCaptureCanvasProps) {
  const [media, setMedia] = useState<MediaItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [emotionalRecall, setEmotionalRecall] = useState<string>('');
  const [intent, setIntent] = useState<SanctuaryIntent>('keep_memory');
  const [rating, setRating] = useState<number>(0);
  const [atmosphere, setAtmosphere] = useState<string>('');
  const [lingeringThought, setLingeringThought] = useState<string>('');
  const [emotions, setEmotions] = useState<EmotionalSpectrum>(DEFAULT_EMOTIONS);
  const [isWriting, setIsWriting] = useState<boolean>(false);
  /** Sticky: first non-empty blur on recall reveals intent + rating. */
  const [recallBlurredWithContent, setRecallBlurredWithContent] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveCeremony, setSaveCeremony] = useState(false);
  const [saving, setSaving] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const ceremonyTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const headingId = useId();

  const fetchMedia = useCallback(async (isMounted: () => boolean) => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await sendMessage<GetMediaItemsRequest, MediaItem[]>(MessageType.GET_MEDIA_ITEMS, {
        mediaIds: [mediaId],
      });
      if (!isMounted()) return;
      if (res.success && res.data && res.data.length > 0) {
        setMedia(res.data[0]);
        setLoadError(false);
      } else {
        setMedia(null);
        setLoadError(true);
      }
    } catch (err) {
      if (!isMounted()) return;
      console.error('[PoeticCaptureCanvas] Failed to load media:', err);
      setMedia(null);
      setLoadError(true);
    } finally {
      if (isMounted()) {
        setLoading(false);
      }
    }
  }, [mediaId]);

  useEffect(() => {
    let isMounted = true;
    fetchMedia(() => isMounted);
    return () => {
      isMounted = false;
    };
  }, [fetchMedia]);

  useEffect(() => {
    if (!loading && !loadError && media) {
      setIsWriting(true);
    } else if (loading || loadError) {
      setIsWriting(false);
    }
  }, [loading, loadError, media]);

  useEffect(() => {
    if (!loading && !loadError && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [loading, loadError]);

  useEffect(() => {
    return () => {
      if (ceremonyTimerRef.current) {
        clearTimeout(ceremonyTimerRef.current);
      }
    };
  }, []);

  const handleRetry = () => {
    fetchMedia(() => true);
  };

  const finishAfterSave = () => {
    onSave?.();
    dialogRef.current?.close();
  };

  const handleSave = async () => {
    if (!media || saving) return;
    setSaveError(null);
    setSaving(true);
    try {
      await saveReflection(media, {
        recall: emotionalRecall,
        intent,
        emotions,
        atmosphere,
        lingeringThought,
        rating,
      });

      // One-shot micro-ceremony before dismiss; PRM skips motion and closes immediately
      if (prefersReducedMotion()) {
        finishAfterSave();
        return;
      }
      setSaveCeremony(true);
      ceremonyTimerRef.current = setTimeout(() => {
        ceremonyTimerRef.current = undefined;
        finishAfterSave();
      }, SAVE_CEREMONY_MS);
    } catch (err) {
      console.error('[PoeticCaptureCanvas] Save failed:', err);
      setSaveError(err instanceof Error ? err.message : 'Failed to save reflection. Please try again.');
      setSaving(false);
    }
  };

  const showMore =
    emotionalRecall.length >= RECALL_DISCLOSURE_CHARS || recallBlurredWithContent;

  return (
    <Dialog
      dialogRef={dialogRef}
      labelledBy={headingId}
      className="dialog--full capture"
      onClose={onClose}
    >
      <PosterImage
        src={media?.posterUrl}
        alt=""
        className={`poetic-poster ${isWriting ? 'writing' : ''}`}
        fallback={null}
      />

      <div className="capture-content">
        {/* One heading throughout, so the dialog always has its name. */}
        <h1 id={headingId} className="capture-heading">
          What stayed with you?
        </h1>
        {loading && <Loading>Opening…</Loading>}

        {loadError && (
          <div data-testid="poetic-error">
            <ErrorNote>This title could not be opened.</ErrorNote>
            <div className="form-actions">
              <button
                type="button"
                className="btn"
                data-testid="poetic-retry-btn"
                onClick={handleRetry}
              >
                Try again
              </button>
              <button
                type="button"
                className="btn btn--text"
                onClick={() => dialogRef.current?.close()}
              >
                Close
              </button>
            </div>
          </div>
        )}

        {media && !loading && !loadError && (
          <>
            <p data-testid="poetic-media-header">
              <cite>{media.canonicalTitle}</cite>
              <span className="facts">
                {' '}
                {[media.year, creatorLine(media)].filter(Boolean).join(', ')}
              </span>
            </p>

            <textarea
              ref={textareaRef}
              className="own-words capture-recall"
              aria-label="What stayed with you"
              placeholder="A line, a scene, a feeling"
              value={emotionalRecall}
              onInput={(e) => setEmotionalRecall(e.currentTarget.value)}
              onFocus={() => setIsWriting(true)}
              onBlur={(e) => {
                setIsWriting(false);
                if (e.currentTarget.value.trim()) setRecallBlurredWithContent(true);
              }}
            />

            <div className="mood-editor" data-testid="poetic-emotions-panel">
              <EmotionalSliders
                values={emotions}
                onChange={(key, value) => setEmotions((prev) => ({ ...prev, [key]: value }))}
                idPrefix="poetic"
              />
              <AuraVisualizer values={emotions} ceremony={saveCeremony} />
            </div>

            {showMore && (
              <div className="form capture-more">
                <div
                  className="segmented"
                  data-testid="intent-selectors"
                  role="group"
                  aria-label="Keep it as"
                >
                  {INTENTS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      data-intent={option}
                      className="segment"
                      aria-pressed={intent === option}
                      onClick={() => setIntent(option)}
                    >
                      {INTENT_LABELS[option]}
                    </button>
                  ))}
                </div>

                <div
                  className="chips"
                  data-testid="rating-control"
                  role="group"
                  aria-label="Rating scale (1 to 10)"
                >
                  {RATINGS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      data-rating={n}
                      className="chip"
                      aria-label={`Rate ${n} of 10`}
                      aria-pressed={rating === n}
                      onClick={() => setRating(rating === n ? 0 : n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <div className="field-pair">
                  <label className="field">
                    Atmosphere
                    <input
                      type="text"
                      placeholder="Rain, neon, a long walk home"
                      value={atmosphere}
                      onInput={(e) => setAtmosphere(e.currentTarget.value)}
                      data-testid="atmosphere-input"
                    />
                  </label>
                  <label className="field">
                    Lingering thought
                    <input
                      type="text"
                      placeholder="What it cost them"
                      value={lingeringThought}
                      onInput={(e) => setLingeringThought(e.currentTarget.value)}
                      data-testid="lingering-thought-input"
                    />
                  </label>
                </div>
              </div>
            )}

            <ErrorNote>{saveError}</ErrorNote>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn--primary"
                data-testid="save-btn"
                onClick={() => void handleSave()}
                disabled={saving}
              >
                Save reflection
              </button>
              <button type="button" className="btn" onClick={() => dialogRef.current?.close()}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
