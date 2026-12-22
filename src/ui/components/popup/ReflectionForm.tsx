import { useState } from 'preact/hooks';
import { DEFAULT_EMOTIONS, getEmotionalSpectrum } from '@/shared/emotions';
import { mediumLabel } from '@/shared/productCopy';
import { legacyStatusLabel } from '@/shared/statusLabels';
import type { LibraryItem, LibraryStatus, MediaItem, SanctuaryIntent } from '@/shared/types';
import { saveReflection } from '../../lib/saveReflection';
import { formatUserError } from '../../utils/formatUserError';
import { EmotionalSliders } from '../EmotionalSliders';
import { ErrorNote } from '../Page';
import { PosterImage } from '../PosterImage';

const INTENTS: { intent: SanctuaryIntent; status: LibraryStatus }[] = [
  { intent: 'keep_memory', status: 'watched' },
  { intent: 'revisit_this_month', status: 'watching' },
  { intent: 'wishlist', status: 'to-watch' },
];

interface ReflectionFormProps {
  media: MediaItem;
  /** What is already written, when the title is in the archive. */
  kept: LibraryItem | undefined;
  onChangeTitle: () => void;
  onSaved: () => void;
}

export function ReflectionForm({ media, kept, onChangeTitle, onSaved }: ReflectionFormProps) {
  const [notes, setNotes] = useState(kept?.notes || kept?.emotionalRecall || '');
  const [intent, setIntent] = useState<SanctuaryIntent>(kept?.sanctuaryIntent ?? 'keep_memory');
  const [emotions, setEmotions] = useState(kept ? getEmotionalSpectrum(kept) : DEFAULT_EMOTIONS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: Event) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await saveReflection(media, { recall: notes, notes, intent, emotions });
      onSaved();
    } catch (err) {
      console.error('[Subsume] Saving from the popup failed:', err);
      setError(`This could not be saved: ${formatUserError(err)}`);
      setSaving(false);
    }
  };

  return (
    <form className="reflection-form" onSubmit={save}>
      <div className="popup-title">
        <span className="popup-poster">
          <PosterImage src={media.posterUrl} alt="" fallback={null} />
        </span>
        <span className="person-text">
          <span className="person-name">{media.canonicalTitle}</span>
          <span className="facts">
            {[mediumLabel(media.type), media.year].filter(Boolean).join(', ')}
          </span>
        </span>
        <button type="button" className="btn btn--text" onClick={onChangeTitle}>
          Change
        </button>
      </div>

      <textarea
        className="own-words"
        aria-label="What stayed with you"
        placeholder="What stayed with you?"
        rows={3}
        autoFocus
        value={notes}
        onInput={(e) => setNotes(e.currentTarget.value)}
      />

      <EmotionalSliders
        idPrefix="popup"
        values={emotions}
        onChange={(key, value) => setEmotions((prev) => ({ ...prev, [key]: value }))}
      />

      <div className="segmented segmented--fill" role="group" aria-label="Status">
        {INTENTS.map((option) => (
          <button
            key={option.intent}
            type="button"
            className="segment"
            aria-pressed={intent === option.intent}
            onClick={() => setIntent(option.intent)}
          >
            {legacyStatusLabel(option.status, media.type)}
          </button>
        ))}
      </div>

      <ErrorNote>{error}</ErrorNote>
      <button type="submit" className="btn btn--primary btn--block" disabled={saving}>
        {saving ? 'Saving…' : 'Save reflection'}
      </button>
    </form>
  );
}
