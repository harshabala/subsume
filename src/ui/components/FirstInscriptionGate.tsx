import { useRef, useState } from 'preact/hooks';
import {
  FIRST_REFLECTION_HEADLINE,
  FIRST_REFLECTION_BODY,
  FIRST_GATE_SEARCH_CTA,
  FIRST_GATE_PRACTICE_CTA,
  FIRST_GATE_SKIP_CTA,
} from '@/shared/productCopy';
import { Dialog } from './Dialog';
import '../styles/onboarding.css';

export const FIRST_INSCRIPTION_GATE_SESSION_KEY = 'subsume_first_inscription_gate_skipped';

/** Pure: Discovery first-inscription banner when incomplete and library empty. */
export function shouldShowDiscoveryFirstInscriptionBanner(
  firstInscriptionComplete: boolean | undefined,
  libraryCount: number,
  loading = false,
): boolean {
  return !loading && !firstInscriptionComplete && libraryCount === 0;
}

interface FirstInscriptionGateProps {
  /** Navigate primary shell (e.g. Search). */
  onNavigate: (page: 'search') => void;
  /** Soft-skip: persist firstInscriptionSkippedAt + dismiss full-screen for this session. */
  onSkipLater: () => void;
  /**
   * One-tap practice title: seed demo library if empty, then open capture/search.
   * Optional so unit tests can omit it.
   */
  onPracticeTitle?: () => void | Promise<void>;
}

/**
 * After onboarding, until something is in the archive. Skipping hides it for this session;
 * the reminder on Discovery stays.
 */
export function FirstInscriptionGate({
  onNavigate,
  onSkipLater,
  onPracticeTitle,
}: FirstInscriptionGateProps) {
  const [practiceBusy, setPracticeBusy] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const handlePractice = async () => {
    if (!onPracticeTitle || practiceBusy) return;
    setPracticeBusy(true);
    try {
      await onPracticeTitle();
    } finally {
      setPracticeBusy(false);
    }
  };

  return (
    <Dialog
      dialogRef={dialogRef}
      labelledBy="first-inscription-gate-title"
      className="dialog--full onboarding"
      testId="first-inscription-gate"
      onClose={onSkipLater}
    >
      <div className="onboarding-step">
        <p className="wordmark">Subsume</p>
        <h1 id="first-inscription-gate-title" className="onboarding-headline">
          {FIRST_REFLECTION_HEADLINE}
        </h1>
        <p>
          {FIRST_REFLECTION_BODY}
        </p>
        <div className="form-actions">
          <button
            autoFocus
            type="button"
            className="btn btn--primary"
            onClick={() => onNavigate('search')}
          >
            {FIRST_GATE_SEARCH_CTA}
          </button>
          {onPracticeTitle && (
            <button
              type="button"
              className="btn"
              data-testid="practice-title-cta"
              disabled={practiceBusy}
              onClick={() => {
                void handlePractice();
              }}
            >
              {practiceBusy ? 'Preparing…' : FIRST_GATE_PRACTICE_CTA}
            </button>
          )}
          <button
            type="button"
            className="btn btn--text"
            onClick={() => dialogRef.current?.close()}
          >
            {FIRST_GATE_SKIP_CTA}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
