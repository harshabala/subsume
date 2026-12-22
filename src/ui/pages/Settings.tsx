import { useEffect, useState } from 'preact/hooks';
import { PLAIN_ENGLISH_PITCH } from '@/shared/productCopy';
import {
  SETTINGS_SECTIONS,
  shouldShowSettingsStartHere,
  type SettingsSectionId,
} from '@/shared/settingsCatalog';
import type { UserPreferences } from '@/shared/types';
import { useNotice } from '../components/NoticeProvider';
import { ErrorNote, Loading, PageHeader } from '../components/Page';
import { SettingsDiagnosticsPanel } from '../components/SettingsDiagnosticsPanel';
import { AiSection } from '../components/settings/AiSection';
import { AppearanceSection } from '../components/settings/AppearanceSection';
import { BrowsingSection } from '../components/settings/BrowsingSection';
import { CredentialsSection } from '../components/settings/CredentialsSection';
import { DataSection } from '../components/settings/DataSection';
import { DiscoverySection } from '../components/settings/DiscoverySection';
import { TasteSection } from '../components/settings/TasteSection';
import { usePreferences } from '../hooks/usePreferences';
import { formatUserError } from '../utils/formatUserError';
import '../styles/forms.css';
import '../styles/settings.css';

/** Other pages link to these: `#ai-curator` from Recommendations, `#diagnostics` from old Logs links. */
const HASH_SECTIONS: Record<string, SettingsSectionId> = {
  '#ai-curator': 'ai',
  '#diagnostics': 'diagnostics',
};

interface SettingsProps {
  onNavigate: (page: 'search') => void;
  onReplayTour: () => void;
}

export function Settings({ onNavigate, onReplayTour }: SettingsProps) {
  const { showNotice } = useNotice();
  const { prefs, set, save, error, changed } = usePreferences();
  const [saving, setSaving] = useState(false);
  const [section, setSection] = useState<SettingsSectionId>(
    () => HASH_SECTIONS[window.location.hash] ?? 'appearance',
  );
  const loaded = prefs !== null;

  useEffect(() => {
    if (loaded) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [loaded]);

  const keep = async (next?: UserPreferences) => {
    setSaving(true);
    try {
      await save(next);
      showNotice('Settings saved.', 'success');
    } catch (err) {
      showNotice(`Your settings could not be saved: ${formatUserError(err)}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!prefs) {
    return (
      <div className="page-container">
        <PageHeader title="Settings" />
        <ErrorNote>{error && `Your settings could not be opened: ${error}`}</ErrorNote>
        {!error && <Loading>Opening settings…</Loading>}
      </div>
    );
  }

  return (
    <div className="page-container">
      <PageHeader title="Settings" />

      {shouldShowSettingsStartHere(prefs.firstInscriptionComplete) && (
        <section className="panel settings-start">
          <h2 className="settings-group-title">New here?</h2>
          <p>{PLAIN_ENGLISH_PITCH} Nothing below has to be set up first.</p>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => onNavigate('search')}
            >
              Search for a title
            </button>
            <button
              type="button"
              className="btn"
              data-testid="replay-tour-btn"
              onClick={onReplayTour}
            >
              Take the tour
            </button>
          </div>
        </section>
      )}

      <div className="settings">
        <nav className="settings-nav" aria-label="Settings">
          {SETTINGS_SECTIONS.map(({ id, title }) => (
            <button
              key={id}
              type="button"
              className="nav-link"
              aria-current={section === id ? 'true' : undefined}
              onClick={() => setSection(id)}
            >
              {title}
            </button>
          ))}
        </nav>

        <div className="settings-body">
          <p className="settings-lead">
            {SETTINGS_SECTIONS.find(({ id }) => id === section)?.description}
          </p>
          {section === 'appearance' && <AppearanceSection prefs={prefs} set={set} />}
          {section === 'taste' && <TasteSection prefs={prefs} set={set} />}
          {section === 'discovery' && <DiscoverySection prefs={prefs} set={set} />}
          {section === 'credentials' && <CredentialsSection prefs={prefs} set={set} />}
          {section === 'ai' && <AiSection prefs={prefs} set={set} />}
          {section === 'browsing' && <BrowsingSection prefs={prefs} set={set} />}
          {section === 'data' && (
            <DataSection
              prefs={prefs}
              onSaveNow={(next) => void keep(next)}
              onReplayTour={onReplayTour}
            />
          )}
          {section === 'diagnostics' && <SettingsDiagnosticsPanel />}

          {changed && (
            <div className="settings-save">
              <p>You have unsaved changes.</p>
              <button
                type="button"
                className="btn btn--primary"
                disabled={saving}
                onClick={() => void keep()}
              >
                {saving ? 'Saving…' : 'Save settings'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
