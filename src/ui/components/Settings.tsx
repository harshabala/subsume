import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { getDiagnosticLogs, formatDiagnosticLogs } from '@/shared/diagnosticLog';
import { sendMessage } from '@/shared/messages';
import { regionName } from '@/shared/region';
import { MessageType, type LLMProvider, type SyncStatus, type ThemePreference, type UserPreferences } from '@/shared/types';
import type { SetPreferences } from '../hooks/usePreferences';
import type { Sync } from '../hooks/useSync';
import { bringIn, saveArchiveFile } from '../lib/files';
import { agoOf } from '../lib/voice';
import { glide } from '../motion/morph';
import { prefersStillness } from '../motion/spring';
import { Swap } from '../motion/Swap';
import { Icon } from './icons';
import { ArrowLeft, ArrowsDownUp, CaretRight, CursorClick, FilmStrip, GoogleDriveLogo, Sparkle, type Phosphor } from './phosphor';
import { useNotice } from './NoticeProvider';
import { Tabs } from './Tabs';

export type Step = 'all' | 'sync' | 'ai' | 'pages' | 'sources' | 'data';

interface SettingsProps {
  step: Step;
  onStep: (step: Step) => void;
  preferences: UserPreferences;
  onChange: SetPreferences;
  sync: Sync;
  samples: number;
}

const PROVIDERS: Record<LLMProvider, string> = { anthropic: 'Claude', openai: 'OpenAI', gemini: 'Gemini' };
const KEY_PAGES: Record<LLMProvider, string> = {
  anthropic: 'https://platform.claude.com/settings/keys',
  openai: 'https://platform.openai.com/api-keys',
  gemini: 'https://aistudio.google.com/apikey',
};

export function syncText(status: SyncStatus | null): string {
  switch (status?.state) {
    case 'syncing':
      return 'Syncing';
    case 'synced':
      return `Synced ${agoOf(status.at!)}`;
    case 'waiting':
      return 'Changes waiting';
    case 'sign-in':
      return 'Sign in again';
    case 'failed':
      return 'Sync failed';
    default:
      return 'Only on this device';
  }
}

export function Settings(props: SettingsProps) {
  const { step, onStep, preferences, sync } = props;
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef(step);

  // Going in, the next step comes from the right. Coming back, from the left.
  useLayoutEffect(() => {
    if (shown.current === step) return;
    const left = shown.current;
    shown.current = step;
    if (prefersStillness()) return;
    // The name of the row becomes the heading, and goes back to being a row.
    const name = box.current!.querySelector<HTMLElement>(`[data-name="${step === 'all' ? left : step}"]`);
    if (name && pressed.current) glide(name, pressed.current.rect, pressed.current.size);
    const from = step === 'all' ? -20 : 20;
    for (const part of box.current!.querySelectorAll('.settings > h2, .settings > .tabs, .row > :not([data-name]), .row > [data-name], .step-head > .btn, .step')) {
      if (part === name) continue;
      part.animate?.(
        [{ transform: `translateX(${from}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 300, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      );
    }
  }, [step]);
  /** Where the name is now, before it moves. */
  const pressed = useRef<{ rect: DOMRect; size: number }>();
  const go = (to: Step) => {
    const name = box.current!.querySelector(`[data-name="${to === 'all' ? step : to}"]`);
    pressed.current = name ? { rect: name.getBoundingClientRect(), size: Number.parseFloat(getComputedStyle(name).fontSize) } : undefined;
    onStep(to);
  };

  const rows: { id: Step; icon: Phosphor; label: string; now: string }[] = [
    { id: 'sync', icon: GoogleDriveLogo, label: 'Google Drive', now: syncText(sync.status) },
    { id: 'ai', icon: Sparkle, label: 'Your AI', now: preferences.llmApiKey ? PROVIDERS[preferences.llmProvider ?? 'anthropic'] : 'None' },
    { id: 'pages', icon: CursorClick, label: 'Adding from web pages', now: preferences.hoverCardsEnabled ? 'On' : 'Off' },
    { id: 'sources', icon: FilmStrip, label: 'More sources', now: preferences.tmdbApiKey || preferences.omdbApiKey ? 'Added' : 'Optional' },
    { id: 'data', icon: ArrowsDownUp, label: 'Bring in, take out', now: '' },
  ];

  const current = rows.find(({ id }) => id === step) ?? rows[0];

  return (
    <div ref={box} className="settings">
      {step === 'all' ? (
        <>
          <h2>Settings</h2>
          <ul className="rows">
            {rows.map(({ id, icon, label, now }) => (
              <li key={id}>
                <button type="button" className="row" onClick={() => go(id)}>
                  <span className="row-name" data-name={id}>
                    <Icon of={icon} size={18} />
                    {label}
                  </span>
                  <span className="row-now">{now}</span>
                  <Icon of={CaretRight} size={16} />
                </button>
              </li>
            ))}
          </ul>
          <Tabs<ThemePreference>
            label="Room"
            tabs={[
              { id: 'dark', label: 'Lights off' },
              { id: 'light', label: 'Lights on' },
              { id: 'system', label: 'As my computer' },
            ]}
            current={preferences.theme ?? 'dark'}
            onPick={(theme) => void props.onChange({ theme })}
            small
          />
        </>
      ) : (
        <>
          <header className="step-head">
            <button type="button" className="btn btn--icon" aria-label="All settings" onClick={() => go('all')}>
              <Icon of={ArrowLeft} size={18} />
            </button>
            <h2 className="row-name" data-name={step}>
              <Icon of={current.icon} />
              {current.label}
            </h2>
          </header>
          <StepBody {...props} />
        </>
      )}
    </div>
  );
}

function StepBody(props: SettingsProps): JSX.Element {
  switch (props.step) {
    case 'sync':
      return <SyncStep {...props} />;
    case 'ai':
      return <AiStep {...props} />;
    case 'pages':
      return <PagesStep {...props} />;
    case 'sources':
      return <SourcesStep {...props} />;
    default:
      return <DataStep {...props} />;
  }
}

/** A button that says how it is going. */
function Busy({ run, children, primary }: { run: () => Promise<void>; children: string; primary?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={primary ? 'btn btn--primary' : 'btn'}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void run().finally(() => setBusy(false));
      }}
    >
      {busy && <span className="working" aria-hidden="true" />}
      <Swap on={busy ? 'busy' : children}>{busy ? 'One moment' : children}</Swap>
    </button>
  );
}

function SyncStep({ sync }: SettingsProps) {
  const { status, problem, connect, disconnect, syncNow } = sync;
  const isOn = status !== null && status.state !== 'off';
  return (
    <div className="step">
      {isOn ? (
        <p>
          {syncText(status)}
          {status.email ? `, to ${status.email}.` : '.'} Every change goes up by itself, and changes from your other computers
          come down.
        </p>
      ) : (
        <p>
          Right now this shelf lives only on this device. Connect Google Drive and it is saved there after every change, in a
          folder only Subsume can open.
        </p>
      )}
      {(problem || status?.problem) && <p className="problem">{problem ?? status?.problem}</p>}
      <div className="actions">
        {!isOn && <Busy primary run={connect}>Connect Google Drive</Busy>}
        {status?.state === 'sign-in' && <Busy primary run={connect}>Sign in again</Busy>}
        {isOn && status.state !== 'sign-in' && <Busy run={syncNow}>Sync now</Busy>}
        {isOn && (
          <button type="button" className="btn btn--quiet" onClick={() => void disconnect()}>
            Disconnect
          </button>
        )}
      </div>
    </div>
  );
}

function KeyField({ label, value, onSave, children }: { label: string; value: string; onSave: (key: string) => Promise<boolean>; children?: ComponentChildren }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <form
      className="field"
      onSubmit={(event) => {
        event.preventDefault();
        if (draft !== null) void onSave(draft).then((ok) => ok && setDraft(null));
      }}
    >
      <label>
        {label}
        <input
          type="password"
          autoComplete="off"
          value={draft ?? value}
          placeholder="Paste a key"
          onFocus={(event) => event.currentTarget.select()}
          onInput={(event) => setDraft(event.currentTarget.value)}
        />
      </label>
      {children && <p className="facts">{children}</p>}
      {draft !== null && draft !== value && (
        <button type="submit" className="btn btn--primary">
          {draft ? 'Save key' : 'Remove key'}
        </button>
      )}
    </form>
  );
}

function AiStep({ preferences, onChange }: SettingsProps) {
  const provider = preferences.llmProvider ?? 'anthropic';
  const [models, setModels] = useState<string[]>([]);
  const [problem, setProblem] = useState('');

  const loadModels = async () => {
    setProblem('');
    try {
      const { data } = await sendMessage(MessageType.LIST_AI_MODELS, {});
      setModels(data);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'That key could not be checked.');
    }
  };
  useLayoutEffect(() => {
    if (preferences.llmApiKey) void loadModels();
    else setModels([]);
  }, [preferences.llmApiKey, provider]);

  return (
    <div className="step">
      <p>Subsume already ranks your shelf by itself. With a key of your own, an AI also reads your scores and suggests new titles.</p>
      <Tabs<LLMProvider>
        label="Provider"
        tabs={(Object.keys(PROVIDERS) as LLMProvider[]).map((id) => ({ id, label: PROVIDERS[id] }))}
        current={provider}
        onPick={(llmProvider) => void onChange({ llmProvider })}
        small
      />
      <KeyField label="Key" value={preferences.llmApiKey ?? ''} onSave={(llmApiKey) => onChange({ llmApiKey, llmProvider: provider })}>
        It is encrypted on this device, never synced, and sent only to {PROVIDERS[provider]}.{' '}
        <a href={KEY_PAGES[provider]} target="_blank" rel="noreferrer">
          Get a key
        </a>
      </KeyField>
      {problem && <p className="problem">{problem}</p>}
      {models.length > 0 && (
        <label className="field">
          Model
          <select value={preferences.llmModel ?? ''} onChange={(event) => void onChange({ llmModel: event.currentTarget.value })}>
            <option value="">Choose for me</option>
            {models.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
      )}
      <Switch
        label="Let it read what you wrote"
        note="Better suggestions. Your own words leave this device."
        on={preferences.llmReadsNotes ?? false}
        onFlip={(llmReadsNotes) => void onChange({ llmReadsNotes })}
      />
    </div>
  );
}

function Switch({ label, note, on, onFlip }: { label: string; note: string; on: boolean; onFlip: (on: boolean) => void }) {
  return (
    <button type="button" className="switch" role="switch" aria-checked={on} onClick={() => onFlip(!on)}>
      <span>
        {label}
        <span className="facts">{note}</span>
      </span>
      <span className="switch-track" aria-hidden="true" />
    </button>
  );
}

function PagesStep({ preferences, onChange }: SettingsProps) {
  const [sites, setSites] = useState(preferences.disabledDomains.join('\n'));
  return (
    <div className="step">
      <Switch
        label="Offer to add titles"
        note="Rest on a title and a small button appears."
        on={preferences.hoverCardsEnabled}
        onFlip={(hoverCardsEnabled) => void onChange({ hoverCardsEnabled })}
      />
      <p>
        Titles are recognised inside your browser. Nothing is looked up until you press the button, and then only the title is
        sent. Subsume never notes which page you were on.
      </p>
      <label className="field">
        Never on these sites
        <textarea
          rows={3}
          value={sites}
          placeholder="bank.example.com"
          onInput={(event) => setSites(event.currentTarget.value)}
          onBlur={() => void onChange({ disabledDomains: sites.split(/[\s,]+/).filter(Boolean) })}
        />
      </label>
    </div>
  );
}

const REGIONS = ['US', 'GB', 'IN', 'CA', 'AU', 'IE', 'NZ', 'SG', 'AE', 'DE', 'FR', 'ES', 'IT', 'NL', 'SE', 'BR', 'MX', 'JP', 'KR', 'ZA'];

function SourcesStep({ preferences, onChange }: SettingsProps) {
  const region = preferences.region;
  return (
    <div className="step">
      <p>Posters, credits and scores come from Wikipedia, Wikidata, TVmaze and Open Library. These two add more, and both are free.</p>
      <KeyField label="TMDb" value={preferences.tmdbApiKey ?? ''} onSave={(tmdbApiKey) => onChange({ tmdbApiKey })}>
        Sharper posters, and exactly which services have it where you live.{' '}
        <a href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
          Get a token
        </a>
      </KeyField>
      <KeyField label="OMDb" value={preferences.omdbApiKey ?? ''} onSave={(omdbApiKey) => onChange({ omdbApiKey })}>
        Up-to-date IMDb and Rotten Tomatoes scores.{' '}
        <a href="https://www.omdbapi.com/apikey.aspx" target="_blank" rel="noreferrer">
          Get a key
        </a>
      </KeyField>
      <label className="field">
        Where you watch
        <select value={region} onChange={(event) => void onChange({ region: event.currentTarget.value })}>
          {[...new Set([region, ...REGIONS])].map((code) => (
            <option key={code} value={code}>
              {regionName(code)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function DataStep({ samples }: SettingsProps) {
  const tell = useNotice();
  const file = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const attempt = async (work: () => Promise<string>) => {
    try {
      tell({ message: await work() });
    } catch (err) {
      tell({ message: err instanceof Error ? err.message : 'That did not work.', isError: true });
    }
  };

  return (
    <div className="step">
      <p>Your shelf is yours. Take a copy whenever you like, or bring in a Subsume backup or a Goodreads export.</p>
      <div className="actions">
        <Busy run={() => attempt(saveArchiveFile)}>Save a copy</Busy>
        <button type="button" className="btn" disabled={reading} onClick={() => file.current?.click()}>
          {reading && <span className="working" aria-hidden="true" />}
          <Swap on={String(reading)}>{reading ? 'Reading it' : 'Bring in a file'}</Swap>
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,.csv"
          hidden
          onChange={(event) => {
            const [picked] = event.currentTarget.files ?? [];
            event.currentTarget.value = '';
            if (!picked) return;
            setReading(true);
            void attempt(() => bringIn(picked)).finally(() => setReading(false));
          }}
        />
      </div>
      <div className="actions">
        {samples > 0 ? (
          <Busy run={async () => void (await sendMessage(MessageType.CLEAR_SAMPLES, {}))}>{`Clear the ${samples} samples`}</Busy>
        ) : (
          <Busy run={async () => void (await sendMessage(MessageType.ADD_SAMPLES, {}))}>Put the samples back</Busy>
        )}
        <button
          type="button"
          className="btn btn--quiet"
          onClick={() =>
            void attempt(async () => {
              await navigator.clipboard.writeText(formatDiagnosticLogs(await getDiagnosticLogs(), chrome.runtime.id));
              return 'The log is on your clipboard.';
            })
          }
        >
          Copy the error log
        </button>
      </div>
    </div>
  );
}
