import { useId, useState } from 'preact/hooks';
import { REFLECTION_CARD_EXCERPT_MAX, needsExcerptTruncation } from '@/shared/textTruncate';

interface ExpandableTextProps {
  text: string;
  className?: string;
}

/** Long writing, a few lines at first. */
export function ExpandableText({ text, className = '' }: ExpandableTextProps) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const long = needsExcerptTruncation(text, REFLECTION_CARD_EXCERPT_MAX);

  return (
    <div className={className}>
      <p id={id} className={long && !expanded ? 'clamped' : undefined}>
        {text.trim()}
      </p>
      {long && (
        <button
          type="button"
          className="btn btn--text"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}
