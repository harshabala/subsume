import { useEffect, useState } from 'preact/hooks';
import { getEmotionalSpectrum, type EmotionalSpectrum } from '@/shared/emotions';
import type { LibraryItem } from '@/shared/types';
import { usePendingSave } from '../../hooks/usePendingSave';
import { AuraVisualizer } from '../AuraVisualizer';
import { EmotionalSliders } from '../EmotionalSliders';

export interface ReflectionDraft {
  notes: string;
  atmosphere: string;
  lingeringThought: string;
  emotions: EmotionalSpectrum;
}

interface ReflectionFieldsProps {
  library: LibraryItem;
  onSave: (draft: ReflectionDraft) => void;
}

const draftFrom = (library: LibraryItem): ReflectionDraft => ({
  notes: library.notes ?? '',
  atmosphere: library.atmosphere ?? '',
  lingeringThought: library.lingeringThought ?? '',
  emotions: getEmotionalSpectrum(library),
});

/** What the title left behind. Saves itself, and says so. */
export function ReflectionFields({ library, onSave }: ReflectionFieldsProps) {
  const [draft, setDraft] = useState(() => draftFrom(library));
  const [saved, setSaved] = useState(false);
  const id = library.mediaId;

  useEffect(
    () => setDraft(draftFrom(library)),
    // The parent hands over a new object after every save; only new words should reset the draft.
    [
      library.notes,
      library.atmosphere,
      library.lingeringThought,
      library.awe,
      library.melancholy,
      library.tension,
      library.warmth,
    ],
  );

  const { schedule, flush } = usePendingSave((next: ReflectionDraft) => {
    onSave(next);
    setSaved(true);
  }, 500);

  const change = (edit: Partial<ReflectionDraft>) => {
    const next = { ...draft, ...edit };
    setDraft(next);
    setSaved(false);
    schedule(next);
  };

  return (
    <section className="detail-section" data-testid="detail-notes-section">
      <div className="section-header">
        <h3>
          <label for={`detail-notes-${id}`}>What stayed with you</label>
        </h3>
        <span className="facts" role="status">
          {saved && 'Saved'}
        </span>
      </div>
      <textarea
        id={`detail-notes-${id}`}
        className="own-words"
        rows={4}
        value={draft.notes}
        onInput={(e) => change({ notes: e.currentTarget.value })}
        onBlur={flush}
      />
      <div className="field-pair">
        <label className="field">
          Atmosphere
          <input
            type="text"
            placeholder="Rain, neon, a long walk home"
            value={draft.atmosphere}
            onInput={(e) => change({ atmosphere: e.currentTarget.value })}
            onBlur={flush}
          />
        </label>
        <label className="field">
          Lingering thought
          <input
            type="text"
            placeholder="What it cost them"
            value={draft.lingeringThought}
            onInput={(e) => change({ lingeringThought: e.currentTarget.value })}
            onBlur={flush}
          />
        </label>
      </div>
      <div className="mood-editor" data-testid="detail-emotions-panel">
        <EmotionalSliders
          idPrefix="detail"
          values={draft.emotions}
          onChange={(key, value) => change({ emotions: { ...draft.emotions, [key]: value } })}
        />
        <AuraVisualizer values={draft.emotions} />
      </div>
    </section>
  );
}
