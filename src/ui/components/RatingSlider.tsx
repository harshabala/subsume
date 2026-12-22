import { useEffect, useState } from 'preact/hooks';
import { usePendingSave } from '../hooks/usePendingSave';

const UNRATED_START = 5;

interface RatingSliderProps {
  id?: string;
  /** Leave out when a <label> points at `id`. */
  label?: string;
  testId: string;
  rating: number | undefined;
  onCommit: (rating: number) => void;
}

/** Moves freely; saves once, when let go. Passing over an unrated title does not rate it. */
export function RatingSlider({ id, label, testId, rating, onCommit }: RatingSliderProps) {
  const [draft, setDraft] = useState(rating);
  useEffect(() => setDraft(rating), [rating]);
  const { schedule, flush } = usePendingSave((next: number) => {
    if (next !== rating) onCommit(next);
  });
  const shown = draft ? `${draft} / 10` : 'Not rated';

  return (
    <div className="rating-slider">
      <input
        id={id}
        type="range"
        min={1}
        max={10}
        step={1}
        value={draft || UNRATED_START}
        data-testid={testId}
        aria-label={label}
        aria-valuetext={shown}
        onInput={(e) => {
          const next = Number(e.currentTarget.value);
          setDraft(next);
          schedule(next);
        }}
        onPointerUp={flush}
        onKeyUp={flush}
        onBlur={flush}
      />
      <output>{shown}</output>
    </div>
  );
}
