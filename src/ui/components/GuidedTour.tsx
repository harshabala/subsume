import { useEffect, useRef, useState } from 'preact/hooks';
import '../styles/guided-tour.css';

export interface GuidedTourStep {
  id: 'save' | 'library' | 'search' | 'stats';
  title: string;
  description: string;
  action?: { label: string; page: 'search' | 'library' | 'stats' };
}

export const GUIDED_TOUR_STEPS: GuidedTourStep[] = [
  {
    id: 'save',
    title: 'Save a title',
    description:
      'Search for a film, series, or book that stayed with you, or save one from the page you are reading. Add a line about it and a rating, if you like.',
    action: { label: 'Try Search', page: 'search' },
  },
  {
    id: 'library',
    title: 'Find it in your library',
    description:
      'Everything you save goes to your archive. It stays on this device, obfuscated on disk, and you can sort it by why you kept it.',
    action: { label: 'Open Library', page: 'library' },
  },
  {
    id: 'search',
    title: 'Fast, private search',
    description:
      'Search looks through your own reflections first. New films, series, and books come from free sources, so you need no key to begin.',
  },
  {
    id: 'stats',
    title: 'See your stats',
    description:
      'Hours watched, pages read, and how it all felt, counted only from what you saved.',
    action: { label: 'View Stats', page: 'stats' },
  },
];

interface GuidedTourProps {
  onDismiss: () => void;
  onNavigate?: (page: 'search' | 'library' | 'stats') => void;
}

/** Four notes beside the app, which stays usable while they are open. */
export function GuidedTour({ onDismiss, onNavigate }: GuidedTourProps) {
  const [index, setIndex] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const { title, description, action } = GUIDED_TOUR_STEPS[index]!;
  const isLast = index === GUIDED_TOUR_STEPS.length - 1;

  useEffect(() => {
    nextRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onDismiss]);

  return (
    <section className="tour" aria-label="Guided tour" data-testid="guided-tour-dialog">
      <p className="facts">
        Step {index + 1} of {GUIDED_TOUR_STEPS.length}
      </p>
      <div key={index} className="tour-step" aria-live="polite">
        <h2 className="tour-title">{title}</h2>
        <p>{description}</p>
        {action && onNavigate && (
          <button type="button" className="btn btn--text" onClick={() => onNavigate(action.page)}>
            {action.label}
          </button>
        )}
      </div>
      <div className="form-actions">
        <button
          ref={nextRef}
          type="button"
          className="btn btn--primary"
          onClick={() => (isLast ? onDismiss() : setIndex(index + 1))}
        >
          {isLast ? 'Finish tour' : 'Next'}
        </button>
        {index > 0 && (
          <button type="button" className="btn" onClick={() => setIndex(index - 1)}>
            Back
          </button>
        )}
        {!isLast && (
          <button type="button" className="btn btn--text tour-skip" onClick={onDismiss}>
            Skip guide
          </button>
        )}
      </div>
    </section>
  );
}
