import { useState } from 'preact/hooks';
import { validateTmdbKey } from '../lib/validateKeys';
import {
  FIRST_SESSION_HEADLINE,
  FIRST_SESSION_PITCH,
  FIRST_SESSION_POETRY_SUBTEXT,
  FIRST_SESSION_PILLARS,
  FIRST_SESSION_MINUTE_NOTE,
  ONBOARDING_BEGIN_LABEL,
  ONBOARDING_STEP2_HEADLINE,
  ONBOARDING_STEP2_SKIP_LABEL,
  ONBOARDING_STEP2_VALIDATE_LABEL,
} from '@/shared/productCopy';
import { ErrorNote } from '../components/Page';
import '../styles/forms.css';
import '../styles/onboarding.css';

/** Two steps only. Every other key can wait for Settings. */
export interface OnboardingPatch {
  tmdbApiKey: string;
  llmEnabled: boolean;
}

interface OnboardingProps {
  onComplete: (patch: OnboardingPatch) => void;
}

type Step = 1 | 2;

export function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState<Step>(1);
  const [tmdbApiKey, setTmdbApiKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);

  const clearError = () => setError(null);

  const goTo = (next: Step) => {
    clearError();
    setStep(next);
  };

  const finish = (key: string) => {
    onComplete({
      tmdbApiKey: key.trim(),
      llmEnabled: false,
    });
  };

  const handleTmdbContinue = async () => {
    clearError();
    const trimmed = tmdbApiKey.trim();
    if (!trimmed) {
      setError(`Paste a TMDb token, or choose “${ONBOARDING_STEP2_SKIP_LABEL}”.`);
      return;
    }
    setValidating(true);
    try {
      const result = await validateTmdbKey(trimmed);
      if (!result.valid) {
        setError(result.error || 'TMDb key could not be validated.');
        return;
      }
      finish(trimmed);
    } finally {
      setValidating(false);
    }
  };

  return (
    <main className="onboarding" aria-label={`Welcome, step ${step} of 2`}>
      <div className="onboarding-step" key={step}>
        <p className="wordmark">Subsume</p>

        {step === 1 && (
          <>
            <h1 className="onboarding-headline">{FIRST_SESSION_HEADLINE}</h1>
            <p>{FIRST_SESSION_PITCH}</p>
            <p>{FIRST_SESSION_POETRY_SUBTEXT}</p>
            <dl className="onboarding-pillars">
              {FIRST_SESSION_PILLARS.map((pillar) => (
                <div key={pillar.label}>
                  <dt>{pillar.label}</dt>
                  <dd>{pillar.description}</dd>
                </div>
              ))}
            </dl>
            <button type="button" className="btn btn--primary" onClick={() => goTo(2)}>
              {ONBOARDING_BEGIN_LABEL}
            </button>
            <p className="field-hint">{FIRST_SESSION_MINUTE_NOTE}</p>
          </>
        )}

        {step === 2 && (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void handleTmdbContinue();
            }}
          >
            <h1 className="onboarding-headline">{ONBOARDING_STEP2_HEADLINE}</h1>
            <p>
              A TMDb key brings better posters and film search. Everything else works without one,
              and you can add it later in Settings.
            </p>
            <div className="field">
              <label for="onboarding-tmdb-key">TMDb API Read Access Token</label>
              <input
                id="onboarding-tmdb-key"
                type="password"
                autoComplete="off"
                value={tmdbApiKey}
                onInput={(e) => {
                  clearError();
                  setTmdbApiKey(e.currentTarget.value);
                }}
              />
              <p className="field-hint">
                Free at{' '}
                <a
                  href="https://www.themoviedb.org/settings/api"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  themoviedb.org
                </a>
                . Use the long Read Access Token, not the short API key.
              </p>
            </div>
            <ErrorNote>{error}</ErrorNote>
            <div className="form-actions">
              <button type="submit" className="btn btn--primary" disabled={validating}>
                {validating ? 'Checking…' : ONBOARDING_STEP2_VALIDATE_LABEL}
              </button>
              <button
                type="button"
                className="btn"
                disabled={validating}
                onClick={() => finish('')}
              >
                {ONBOARDING_STEP2_SKIP_LABEL}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
