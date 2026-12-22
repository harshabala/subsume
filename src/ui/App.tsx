import { useEffect, useState, useRef } from 'preact/hooks';
import { Home } from './pages/Home';
import { Library } from './pages/Library';
import { Recommendations } from './pages/Recommendations';
import { NewReleases } from './pages/NewReleases';
import { Settings } from './pages/Settings';
import { Onboarding, type OnboardingPatch } from './pages/Onboarding';
import { Search } from './pages/Search';
import { Stats } from './pages/Stats';
import { People } from './pages/People';
import { Alerts } from './pages/Alerts';
import { PoeticCaptureCanvas } from './components/PoeticCaptureCanvas';
import {
  FirstInscriptionGate,
  FIRST_INSCRIPTION_GATE_SESSION_KEY,
} from './components/FirstInscriptionGate';
import { GuidedTour } from './components/GuidedTour';
import { sendMessage } from '../shared/messages';
import { MessageType, UserPreferences } from '../shared/types';
import { prefetchPage, prefetchPageOnMount, type Page } from './hooks/usePrefetch';
import { pageFromSearch } from './nav';
import { applyThemePreference, applyCinemaAtmosphere, watchSystemTheme } from '../shared/theme';
import { seedPracticeLibraryIfEmpty } from './lib/ensureDemoLibrary';
import { useNotice } from './components/NoticeProvider';
import { formatUserError } from './utils/formatUserError';
import { AppNav } from './components/AppNav';
import { incrementAppOpens } from '../shared/activationMetrics';

export function App() {
  const { showNotice } = useNotice();
  const [currentPage, setCurrentPage] = useState<Page>(() => pageFromSearch(window.location.search));
  const [captureMediaId, setCaptureMediaId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('act') === 'capture') {
      return params.get('mediaId');
    }
    return null;
  });
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const initialPrefetchDone = useRef(false);
  const appOpenCounted = useRef(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [gateSoftSkipped, setGateSoftSkipped] = useState(() => {
    try {
      return sessionStorage.getItem(FIRST_INSCRIPTION_GATE_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [tourActive, setTourActive] = useState(false);

  const handleDismissTour = async () => {
    setTourActive(false);
    if (prefs && !prefs.guidedTourCompleted) {
      const updated = { ...prefs, guidedTourCompleted: true };
      setPrefs(updated);
      try {
        await sendMessage(MessageType.SET_PREFERENCES, updated);
      } catch (e) {
        console.error('[Subsume] Failed to save tour completion preference:', e);
      }
    }
  };

  const goToPage = (page: Page) => {
    setCurrentPage(page);
    prefetchPage(page);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('page') === 'logs') {
      setCurrentPage('settings');
      window.location.hash = 'diagnostics';
      const clean = new URL(window.location.href);
      clean.searchParams.set('page', 'settings');
      window.history.replaceState({}, '', clean.pathname + clean.search + '#diagnostics');
    }
  }, []);

  useEffect(() => {
    // Full prefs so heal runs (startup + options shell); keys are masked unless Settings reveals
    sendMessage<Record<string, unknown>, UserPreferences>(MessageType.GET_FULL_PREFERENCES, {}).then((res) => {
      if (res.success && res.data) {
        setPrefs(res.data);
        const theme = res.data.theme ?? 'dark';
        applyThemePreference(theme);
        watchSystemTheme(theme);
        applyCinemaAtmosphere(res.data.cinemaAtmosphere ?? 'default');
        // Device-only activation: one app open per options-page session
        if (!appOpenCounted.current) {
          appOpenCounted.current = true;
          void incrementAppOpens().catch(() => {});
        }
      }
    }).catch(() => {});
  }, []);

  // After first archive add, refresh prefs so the first-inscription gate can dismiss
  useEffect(() => {
    if (!prefs || prefs.firstInscriptionComplete) return;

    const refreshPrefs = () => {
      sendMessage<Record<string, unknown>, UserPreferences>(MessageType.GET_FULL_PREFERENCES, {})
        .then((res) => {
          if (res.success && res.data) setPrefs(res.data);
        })
        .catch(() => {});
    };

    const handleMessage = (message: unknown) => {
      if (
        message &&
        typeof message === 'object' &&
        'type' in message &&
        (message as { type: string }).type === 'LIBRARY_UPDATED' &&
        (message as { action?: string }).action === 'add'
      ) {
        refreshPrefs();
      }
    };
    chrome.runtime.onMessage.addListener(handleMessage);
    return () => chrome.runtime.onMessage.removeListener(handleMessage);
  }, [prefs]);

  useEffect(() => {
    if (!initialPrefetchDone.current) {
      initialPrefetchDone.current = true;
      prefetchPageOnMount(currentPage);
    }
  }, [currentPage]);

  const completeOnboarding = async (patch: OnboardingPatch) => {
    if (!prefs) return;
    const newPrefs = {
      ...prefs,
      ...patch,
      onboardingComplete: true,
    };
    try {
      await sendMessage(MessageType.RESTORE_DEMO_LIBRARY, {});
      await sendMessage(MessageType.SET_PREFERENCES, newPrefs);
      setPrefs(newPrefs);
      // Land on Discovery with first-inscription prompt — never empty Archive
      setCurrentPage('home');
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('page', 'home');
        window.history.replaceState({}, '', url.toString());
      } catch {
        /* non-fatal */
      }
    } catch (err) {
      console.error('[Subsume] Failed to save onboarding completion:', err);
      showNotice(`Onboarding could not be saved: ${formatUserError(err)}`, 'error');
    }
  };

  if (!prefs) {
    return (
      <>
        <header className="app-nav-shell">
          <div className="app-nav">
            <span className="wordmark">Subsume</span>
          </div>
        </header>
        <main>
          <div className="page-container">
            <div className="skeleton app-skeleton-header" />
            <div className="skeleton app-skeleton-body" />
          </div>
        </main>
      </>
    );
  }

  if (!prefs.onboardingComplete) {
    return <Onboarding onComplete={completeOnboarding} />;
  }

  const showFirstInscriptionGate =
    !prefs.firstInscriptionComplete && !gateSoftSkipped;

  const softDismissGateForSession = () => {
    try {
      sessionStorage.setItem(FIRST_INSCRIPTION_GATE_SESSION_KEY, '1');
    } catch {
      /* non-fatal */
    }
    setGateSoftSkipped(true);
  };

  const handleGateNavigateSearch = () => {
    // Soft-dismiss full-screen only so Search is usable; Discovery banner stays until complete
    softDismissGateForSession();
    setCurrentPage('search');
    prefetchPage('search');
  };

  const handleGatePracticeTitle = async () => {
    softDismissGateForSession();
    try {
      // Full demo seed when empty (no single-item seed API); open capture on first row.
      const library = await seedPracticeLibraryIfEmpty();
      const firstId = library[0]?.media?.id ?? library[0]?.library?.mediaId;
      // Refresh prefs so heal can mark firstInscriptionComplete when library non-empty
      const prefsRes = await sendMessage<Record<string, unknown>, UserPreferences>(
        MessageType.GET_FULL_PREFERENCES,
        {},
      );
      if (prefsRes.success && prefsRes.data) {
        setPrefs(prefsRes.data);
      }
      if (firstId) {
        setCaptureMediaId(firstId);
      } else {
        setCurrentPage('search');
        prefetchPage('search');
      }
    } catch (err) {
      console.error('[Subsume] Practice title seed failed:', err);
      setCurrentPage('search');
      prefetchPage('search');
    }
  };

  const handleGateSkipLater = async () => {
    const skippedAt = Date.now();
    const newPrefs = { ...prefs, firstInscriptionSkippedAt: skippedAt };
    try {
      await sendMessage(MessageType.RESTORE_DEMO_LIBRARY, {});
      await sendMessage(MessageType.SET_PREFERENCES, newPrefs);
      setPrefs(newPrefs);
    } catch (err) {
      console.error('[Subsume] Failed to save firstInscriptionSkippedAt:', err);
    }
    softDismissGateForSession();
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <Home onNavigate={setCurrentPage} onOpenCapture={setCaptureMediaId} />;
      case 'library':
        return <Library onNavigate={setCurrentPage} />;
      case 'search':
        return <Search />;
      case 'people':
        return <People />;
      case 'stats':
        return <Stats onNavigate={setCurrentPage} />;
      case 'recommendations':
        return (
          <Recommendations
            onNavigate={setCurrentPage}
            onOpenCuratorSettings={() => {
              window.location.hash = 'ai-curator';
              setCurrentPage('settings');
            }}
          />
        );
      case 'new-releases':
        return <NewReleases onOpenSettings={() => setCurrentPage('settings')} />;
      case 'alerts':
        return <Alerts />;
      case 'settings':
        return (
          <Settings
            onNavigate={setCurrentPage}
            onReplayTour={() => {
              setTourActive(true);
              setCurrentPage('home');
            }}
          />
        );
    }
  };

  return (
    <>
      {showFirstInscriptionGate && (
        <FirstInscriptionGate
          onNavigate={handleGateNavigateSearch}
          onSkipLater={() => {
            void handleGateSkipLater();
          }}
          onPracticeTitle={handleGatePracticeTitle}
        />
      )}
      {prefs.onboardingComplete && (tourActive || (!prefs.guidedTourCompleted && currentPage === 'home')) && !showFirstInscriptionGate && (
        <GuidedTour onDismiss={handleDismissTour} onNavigate={setCurrentPage} />
      )}
      <AppNav currentPage={currentPage} onNavigate={goToPage} onDrawerChange={setDrawerOpen} />

      <main
        // When drawer is open, take main out of the accessibility tree / tab order
        {...(drawerOpen ? ({ inert: true } as Record<string, unknown>) : {})}
        aria-hidden={drawerOpen ? true : undefined}
      >
        {renderPage()}
        {captureMediaId && (
          <PoeticCaptureCanvas
            mediaId={captureMediaId}
            onClose={() => setCaptureMediaId(null)}
          />
        )}
      </main>
    </>
  );
}
