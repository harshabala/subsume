import { useState } from 'preact/hooks';

interface ConfirmButtonProps {
  /** What the button says, and what the second press says. */
  children: string;
  /** Names the thing being acted on, for screen readers: "Delete alert Dune". */
  label: string;
  onConfirm: () => void;
  className?: string;
}

/** Asks once, in place, before something that cannot be undone. */
export function ConfirmButton({ children, label, onConfirm, className = 'btn' }: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" className={className} aria-label={label} onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  }
  return (
    <span className="confirm" role="group" aria-label={`${label}?`}>
      <button type="button" className="btn btn--danger" onClick={onConfirm}>
        {children}
      </button>
      <button type="button" className="btn" autoFocus onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}
