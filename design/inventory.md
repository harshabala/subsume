# Subsume UI Inventory (Code-Verified)

All entries below are verified directly against `/Users/harshabalakrishnan/Developer/subsume` with exact `file:line` citations.

---

## 1. Screens (24)

### 1.1 Main App Shell Routes & Pages (`src/ui/App.tsx`, `src/ui/pages/*.tsx`)

| Screen | Route / Trigger | Key Regions & Purpose | Source |
| :--- | :--- | :--- | :--- |
| **App Shell Skeleton** | Initial `!prefs` load state | Fixed top nav skeleton + 3-card stat skeleton while `GET_FULL_PREFERENCES` resolves | `src/ui/App.tsx:292-315` |
| **Onboarding** | `!prefs.onboardingComplete` (2-step flow) | Step 1: Welcome, 3 pillars, `Begin` CTA; Step 2: TMDb Bearer token input, `Enter without keys` / `Validate & enter` | `src/ui/App.tsx:317-319`, `src/ui/pages/Onboarding.tsx:32-206` |
| **Home (Discovery)** | `?page=home` / `?page=discovery` (default land) | Act I hero poster + `catalogue-plaque-card`, optional first-inscription banner, `discovery-live-feed`, `recently-reflected-strip`, `EmotionalWeatherChart`, `Picked For You`, `Weekly selection` | `src/ui/App.tsx:66-67,382-383`, `src/ui/pages/Home.tsx:98-810` |
| **Library (Archive)** | `?page=library` / `?page=archive` | `ArchiveHeader`, `IntentNavigation`, `ArchiveControls`, `TagFilterBar`, `HardcoverSpineCard` grid, pagination (`Open more of the vault`), `EmptyStateProjection` | `src/ui/App.tsx:68,384-385`, `src/ui/pages/Library.tsx:36-497` |
| **Search** | `?page=search` | Catalogue search input, format filter chips (`All works`, `Films`, `Series`, `Books`), `SanctuaryMediaCard` results grid, empty/no-matches plaque | `src/ui/App.tsx:69,386-387`, `src/ui/pages/Search.tsx:21-211` |
| **Recommendations** | `?page=recommendations` | Medium toggle (`All`, `Screen`, `Books`, optional `Cross-medium`), ledger grouped/flat `RecommendationMediaCard` grid, collapsible `House Curator` (`<details>`) with `RecommendationAiCard` | `src/ui/App.tsx:70,392-401`, `src/ui/pages/Recommendations.tsx:42-718` |
| **NewReleases (Now Showing)** | `?page=new-releases` / `?page=now-showing` | Films / Series toggle, `programme-item` list with `PlatformChips` and TMDb score, TMDb-key-missing CTA to Settings | `src/ui/App.tsx:71,402-403`, `src/ui/pages/NewReleases.tsx:20-218` |
| **People (Creators)** | `?page=people` / `?page=creators` | Tablist (`Following (N)`, `Search catalogue`), `people-sanctuary-grid` with unfollow confirm, creator search with role `<select>` and `Follow` button | `src/ui/App.tsx:72,388-389`, `src/ui/pages/People.tsx:57-478` |
| **FilmographyView** | Clicking any creator card in `People` | Creator bio card, `Refresh filmography`, `Add all N to archive`, filter/sort bar, film-strip `filmography-card` grid, opens `DetailModal` | `src/ui/pages/People.tsx:193-205`, `src/ui/components/FilmographyView.tsx:14-477` |
| **Stats (House Stats)** | `?page=stats` | `EmotionalWeatherChart`, `stats-meta-row` (experienced, hrs on screen, books, avg rating), `stats-book-panel`, `Top genres` bars, `Screen vs page` mix bar | `src/ui/App.tsx:73,390-391`, `src/ui/pages/Stats.tsx:32-288` |
| **Alerts (Premiere Alerts)** | `?page=alerts` | Animated `Create alert` form (name, format `both`/`movie`/`tv`/`book`, genre & platform chips or book keyword/author/kinds), alert list with enable toggle & inline delete confirm | `src/ui/App.tsx:64,74,404-405`, `src/ui/pages/Alerts.tsx:115-631` |
| **Settings** | `?page=settings` / `?page=logs` (`#diagnostics`) | Optional `Start here` card + `<details>More options</details>` when incomplete; 8-category nav (`appearance`, `taste`, `discovery`, `credentials`, `ai`, `browsing`, `data`, `diagnostics`), sticky footer (`Check for updates`, `Save settings`) | `src/ui/App.tsx:65,74,159-165,406-415`, `src/ui/pages/Settings.tsx:47-1374` |

### 1.2 Popup Views (`src/ui/popup.tsx`)

| Screen | State / Trigger | Key Regions & Purpose | Source |
| :--- | :--- | :--- | :--- |
| **Popup — Overview** | `activeView === 'overview'` (default when no title detected on active tab) | Header (`Subsume`, settings & close icon buttons), 3-stat strip, marquee/rating status, `Recent entries` list (`PosterImage` + status badge) or empty pitch + `Load sample` CTA, `Log reflection` & `Open journal` actions | `src/ui/popup.tsx:104,373-494` |
| **Popup — Log View** | `activeView === 'log'` (CTA click or active tab title auto-detected) | Combobox search with keyboard-navigable suggestions (`ArrowDown`/`Up`/`Enter`/`Esc`), selected title preview card, `EmotionalSliders` (`variant="popup"`), `AuraVisualizer` (`variant="popup"`), notes `<textarea>`, 3-pill `intent-selector-group`, `Save reflection` + success overlay | `src/ui/popup.tsx:104,173-175,497-704` |

### 1.3 Modals, Dialogs, Drawers & Embedded Panels

| Screen | Trigger | Key Regions & Purpose | Source |
| :--- | :--- | :--- | :--- |
| **DetailModal** | Clicking any work card in `Home`, `Library`, `Search`, `Recommendations`, `NewReleases`, `FilmographyView` | Focus-trapped modal (`role="dialog"`, `inert` background); `ExpandableReflection`, poster + metadata, `PlatformChips`, provider links, `Related works` + `Link adaptation…` accordion, collapsible `Dossier` (status `<select>`, book reading progress, `Edition` picker, verdict slider 1–10, `rating-history`, `Watch/Read again`, `ExperienceHistory`, tags, notes/atmosphere/lingering thought, `EmotionalSliders` + `AuraVisualizer`, `ReflectionTimeline`) | `src/ui/components/DetailModal.tsx:66-1314` |
| **FirstInscriptionGate** | `!prefs.firstInscriptionComplete && !gateSoftSkipped` | Full-screen focus-trapped dialog (`role="dialog"`): `Search titles`, `Try with a practice title` (`practice-title-cta`), `Skip for now` (session soft-skip) | `src/ui/App.tsx:321-322,421-429`, `src/ui/components/FirstInscriptionGate.tsx:42-152` |
| **GuidedTour** | `prefs.onboardingComplete && (tourActive \|\| (!prefs.guidedTourCompleted && currentPage === 'home')) && !showFirstInscriptionGate` | 4-step floating guide (`role="region"`): `Save a title`, `Find it in your library`, `Fast, private search`, `See your stats & milestones`; `ArrowLeft`/`Right`/`Esc` navigation, `Skip guide`, step action CTA | `src/ui/App.tsx:430-432`, `src/ui/components/GuidedTour.tsx:60-196` |
| **PoeticCaptureCanvas** | `?act=capture&mediaId=...`, Hero `Reflect` button, `Practice title` CTA, or content-script `OPEN_CAPTURE_CANVAS` | Full-screen focus-trapped capture modal (`role="dialog"`): blurred backdrop `PosterImage`, `What stayed with you?` `<textarea>`, `EmotionalSliders` + `AuraVisualizer`, progressive disclosure (`>=40` chars or non-empty blur) revealing intent pills, Roman-numeral 1–10 rating buttons (`I`–`X`), `Atmosphere`, `Lingering Thought`; `Save reflection` ceremony | `src/ui/App.tsx:97-103,574-579`, `src/ui/components/PoeticCaptureCanvas.tsx:43-515` |
| **SettingsDiagnosticsPanel** | `Settings` -> `Diagnostics` tab (`#diagnostics` / `?page=logs`) | Device-only `ActivationMetrics` (`<dl>`), severity `<select>` + search filter, `Refresh`/`Copy full log`/`Copy selected row`/`Clear log` (`role="alertdialog"` confirm), paginated 20-row table, detail `<dl>`, collapsible Google Drive OAuth debug `<details>` | `src/ui/pages/Settings.tsx:1291`, `src/ui/components/SettingsDiagnosticsPanel.tsx:96-481` |
| **Mobile Nav Drawer** | `nav-menu-toggle` click (`<720px` viewport) | Spring-animated `<aside id="app-side-menu">` (`useSpringDrawer`) with pointer drag-to-close, focus trap, `Esc` close, 3 sections (`The house`, `Explore`, `House tools`), `inert` on `<main>` when open | `src/ui/App.tsx:137-149,221-264,482-565` |

### 1.4 Content-Script Overlays (`src/content/*`, Shadow DOM)

| Overlay | Shadow Mode & Mount | Purpose & States | Source |
| :--- | :--- | :--- | :--- |
| **AuteurScreenplayDock** | Open Shadow DOM (`data-subsume-dock`), fixed bottom-right (`24px`) | Collapsed pill (`✦ Reflection dock`) <-> expanded `320px` card (`Reflection dock` header, collapse `✕`, `<textarea>`, `Save reflection` button); persists per-URL notes to `chrome.storage.local` | `src/content/dock.ts:234-536` |
| **HoverCard** | Closed Shadow DOM (`#subsume-hover-root`) | Anchored `340px` card on detected title hover (`150ms` show delay, `50ms` prefetch): skeleton loading, metadata + IMDb/RT chips + platforms + genres + overview, archive status bar, `Add to archive` / `Remove from archive`, confirmation toast, `role="alert"` error | `src/content/hoverCard.tsx:67-673` |
| **MuseumPlaqueOverlay** | Closed Shadow DOM (`data-subsume-badge`) on `.subsume-poster-wrap` | Bottom-right poster plaque: `★ {score}` + hover-revealed `│ Reflect` button; dispatches `OPEN_CAPTURE_CANVAS` | `src/content/overlay.ts:39-295` |
| **BookPlaqueManager** | Closed Shadow DOM (`data-subsume-book-plaque` / `#subsume-book-plaque-stack`) | Anchored to book cover/heading/rect or top-right fixed stack (confidence `>= 0.85`): unarchived (`★ · Reflect` + `Title` + `Add` button) or archived (`IN ARCHIVE` + `Title` open button), inline `role="alert"` error (`3s`) | `src/content/bookOverlay.ts:269-598` |

---

## 2. Components & Controls (27)

### 2.1 Reusable UI Components (`src/ui/components/**`, 21)

| Component | Variants | Supported States | Source |
| :--- | :--- | :--- | :--- |
| **ArchiveHeader** | Default | Static header | `src/ui/components/archive/ArchiveHeader.tsx:2-11` |
| **IntentNavigation** | Medium (`all` / `screen` / `books` / `movies` / `tv`), Status (`all` / `watched` / `to-watch` / `watching` / `abandoned`), Intent (`all` / `keep_memory` / `revisit_this_month` / `wishlist`) | Active tab (`aria-selected`), secondary screen-subbar visible, `<details>` collapsed/expanded with active badge | `src/ui/components/archive/IntentNavigation.tsx:54-224` |
| **ArchiveControls** | Search input + Sort `<select>` | Empty / typed query, sort options (`added`, `rating`, `title`, `year`) | `src/ui/components/archive/ArchiveControls.tsx:10-47` |
| **TagFilterBar** | Tag chips | `All` active (`aria-pressed`), individual tag active/inactive | `src/ui/components/archive/ArchiveControls.tsx:55-91` |
| **HardcoverSpineCard** | Medium (`movie` / `tv` / `book`) via `data-medium` | Default, hover/focus, `Dossier` collapsed/expanded, status `<select>`, verdict slider (`data-unset` vs scored), remove confirm, `emotion-dots` | `src/ui/components/archive/HardcoverSpineCard.tsx:28-290` |
| **AuraVisualizer** | `variant`: `'popup'` \| `'sanctuary'` | Live CSS custom-property gradient, `ceremony` (`save-ceremony`) | `src/ui/components/AuraVisualizer.tsx:13-51` |
| **EmotionalSliders** | `variant`: `'popup'` \| `'sanctuary'` | 4 range sliders (`awe`, `melancholy`, `tension`, `warmth`, `0–100`) | `src/ui/components/EmotionalSliders.tsx:13-70` |
| **EmotionalWeatherChart** | Default | Empty state (`!averages \|\| recentLogs.length === 0`), populated 4-line SVG wave chart | `src/ui/components/EmotionalWeatherChart.tsx:28-120` |
| **EmptyStateProjection** | Single `actionLabel` vs multi-`actions` (`primary` / `secondary`) | Static projection frame + optional hint + CTA buttons | `src/ui/components/EmptyStateProjection.tsx:21-97` |
| **ExpandableReflection** | Truncated vs short | Collapsed (`Read full inscription`), expanded (`Show less`) | `src/ui/components/ExpandableReflection.tsx:15-59` |
| **ExperienceHistory** | Medium (`movie` / `tv` / `book`) | `loading`, `error` (`role="alert"`), populated pass list | `src/ui/components/ExperienceHistory.tsx:52-148` |
| **ReflectionTimeline** | Medium (`movie` / `tv` / `book`), `showAbandonPrompts` | `loading`, empty, populated (with spoiler badge & quotation), `error` (`role="alert"`), reflection form (`disabled` when empty/submitting) | `src/ui/components/ReflectionTimeline.tsx:40-284` |
| **FilmGrain** | `variant`: `'popup'` \| `'app'` | Active SVG `feTurbulence` overlay; disabled under `prefers-reduced-motion: reduce` | `src/ui/components/FilmGrain.tsx:14-48` |
| **PlatformChips** | `compact?: boolean`, `max?: number` | Populated truncated chip list | `src/ui/components/PlatformChips.tsx:11-34` |
| **PosterImage** | Default | Loaded image, `failed` / missing `src` fallback | `src/ui/components/PosterImage.tsx:11-20` |
| **DiscoveryFeedCard** | Source (`trakt` / `tvmaze` / `wikidata`) | Default, poster placeholder, optional `★` rating | `src/ui/components/DiscoveryFeedCard.tsx:23-57` |
| **SanctuaryMediaCard** | `openable` (button vs static) | Default, `openable`, `adding` (`Adding…`), `added` (`disabled`), poster fallback | `src/ui/components/SanctuaryMediaCard.tsx:24-129` |
| **RecommendationMediaCard** | Ledger card | Default, hover, with `Dismiss` action | `src/ui/components/RecommendationMediaCard.tsx:14-84` |
| **RecommendationAiCard** | `openable` (`tmdbId`), `showSeedPill` | Default, `isAdded` (`disabled`), with `Dismiss` action | `src/ui/components/RecommendationAiCard.tsx:15-111` |
| **InlineNotice / NoticeProvider** | `tone`: `'info'` \| `'success'` \| `'error'` | Visible (`role="status"` / `role="alert"`), `exiting`, dismissed | `src/ui/components/NoticeProvider.tsx:27-144` |
| **Icon / RatingStar** | 14 `IconName` glyphs | Decorative (`aria-hidden`), labeled (`role="img"`) | `src/ui/components/icons.tsx:9-164` |

### 2.2 Core Controls & Primitives (6)

| Control Type | Classes / Elements | Variants & States | Source |
| :--- | :--- | :--- | :--- |
| **Button** | `.optical-button`, `.btn-sanctuary-primary`, `.btn-sanctuary-restraint`, `.btn-sanctuary-danger`, `.popup-btn` | Variants: `primary`, `secondary`/`restraint`, `danger`, `ghost`; States: `default`, `hover`, `active`, `focus`, `disabled`, `loading` (`aria-busy`) | `src/ui/pages/Settings.tsx:1148-1164`, `src/ui/pages/Alerts.tsx:321-329,597-620`, `src/ui/popup.tsx:485-492` |
| **Input / Textarea** | `.optical-input`, `.sanctuary-input`, `.settings-input`, `.poetic-textarea`, `.dock-textarea` | Default, `focus`, `disabled`, `error` (`role="alert"`), placeholder | `src/ui/pages/Search.tsx:120-128`, `src/ui/pages/Settings.tsx:766-805`, `src/content/dock.ts:161-183` |
| **Select** | `.archive-filter-select`, `.sanctuary-detail-select`, `.people-role-select`, `.diagnostics-severity-select` | Default, `focus`, `disabled`, selected | `src/ui/components/archive/ArchiveControls.tsx:33-44`, `src/ui/components/DetailModal.tsx:931-940` |
| **Checkbox & Chip Toggle** | `.settings-toggle-checkbox`, `.alerts-toggle-checkbox`, `.settings-chip`, `.alerts-chip` | Checked (`active`), unchecked (`inactive`), `focus` | `src/ui/pages/Settings.tsx:545-584,657-681`, `src/ui/pages/Alerts.tsx:393-431` |
| **Range Slider** | `.sanctuary-detail-range`, `.hardcover-range`, `.slider-input` | Default (`data-unset`), scrubbing, committed value | `src/ui/components/DetailModal.tsx:1080-1102`, `src/ui/components/EmotionalSliders.tsx:48-63` |
| **Combobox** | `.search-wrapper` + `.suggestions-list` | Closed, `loading`, open results, `highlighted` (`aria-selected`) | `src/ui/popup.tsx:536-605` |

---

## 3. User Flows (7)

1. **First Run -> Onboarding -> First Inscription Gate -> Guided Tour**
   - `Onboarding` (Step 1 -> Step 2) -> `Home` (`!firstInscriptionComplete`) -> `FirstInscriptionGate` -> (`Search` or `PoeticCaptureCanvas`) -> `Home` + `GuidedTour` (4 steps).
   - Source: `src/ui/App.tsx:117-128,266-285,317-378,421-432`, `src/ui/pages/Onboarding.tsx:32-206`, `src/ui/components/FirstInscriptionGate.tsx:42-152`, `src/ui/components/GuidedTour.tsx:14-196`.
2. **Web Page Detection -> Content-Script Overlays -> Capture to Archive**
   - `AuteurScreenplayDock` / `HoverCard` / `MuseumPlaqueOverlay` / `BookPlaqueManager` -> `PoeticCaptureCanvas` (or `DetailModal`) -> `Library`.
   - Source: `src/content/index.ts:92-160`, `src/content/dock.ts:234-536`, `src/content/hoverCard.tsx:67-673`, `src/content/overlay.ts:39-295`, `src/content/bookOverlay.ts:269-598`.
3. **Popup Quick-Log**
   - `Popup — Overview` -> (`Log reflection` or auto-detected tab) -> `Popup — Log View` -> `Save reflection` -> `Popup — Overview`.
   - Source: `src/ui/popup.tsx:104,161-318,373-704`.
4. **Archive Browse -> Filter -> DetailModal -> Reflection & Dossier**
   - `Library` (`IntentNavigation` + `ArchiveControls` + `TagFilterBar`) -> `DetailModal` (Dossier, Verdict, `ExperienceHistory`, `ReflectionTimeline`) -> `Library`.
   - Source: `src/ui/pages/Library.tsx:36-497`, `src/ui/components/DetailModal.tsx:66-1314`.
5. **Discovery & Search -> Recommendations**
   - `Home` -> `Search` (or `NewReleases` / `People` -> `FilmographyView`) -> `Recommendations` (`House Curator`) -> `DetailModal`.
   - Source: `src/ui/pages/Home.tsx:98-810`, `src/ui/pages/Search.tsx:21-211`, `src/ui/pages/Recommendations.tsx:42-718`, `src/ui/pages/NewReleases.tsx:20-218`, `src/ui/pages/People.tsx:57-478`.
6. **Stats & Alerts**
   - `Home` -> `Stats` (`EmotionalWeatherChart`, reading & genre mix) -> `Alerts` (create/toggle/delete watch alerts).
   - Source: `src/ui/pages/Stats.tsx:32-288`, `src/ui/pages/Alerts.tsx:115-631`.
7. **Settings, Backup/Drive Sync & Error Recovery**
   - `Settings` (8 categories, Drive OAuth / JSON / Goodreads CSV) -> `SettingsDiagnosticsPanel` (`#diagnostics`, filter/copy/clear logs).
   - Source: `src/ui/pages/Settings.tsx:47-1374`, `src/ui/components/SettingsDiagnosticsPanel.tsx:96-481`.

---

## 4. Modes, Themes & Breakpoints

| Category | Mode / Token / Query | Behavior | Source |
| :--- | :--- | :--- | :--- |
| **Color Themes** | `dark` (`[data-theme="dark"]`, default `:root`), `light` (`[data-theme="light"]`), `system` | `applyThemePreference` + `watchSystemTheme` | `src/shared/theme.ts:9-41`, `src/shared/tokens.css:7-609` |
| **Cinema Atmospheres** | `default`, `sunset`, `emerald`, `french` | `data-atmosphere` overrides in dark & light | `src/shared/theme.ts:22-29`, `src/shared/tokens.css:612-725` |
| **Reduced Motion** | `@media (prefers-reduced-motion: reduce)` | Disables transitions/animations, skips `FilmGrain` & spring drawer physics | `src/ui/styles/global.css:619-646`, `src/ui/components/FilmGrain.tsx:7-32`, `src/ui/App.tsx:130-138` |
| **Reduced Transparency & High Contrast** | `@media (prefers-reduced-transparency: reduce)`, `@media (prefers-contrast: more)` | Removes backdrop blur; strengthens borders (`2px`) | `src/ui/styles/global.css:647-695` |
| **Popup Width & Breakpoints** | Popup `360px`; Desktop `max-width: 1200px`; Mobile `<=720px` | Desktop nav tabs (`>=721px`) vs `Mobile Nav Drawer` (`<=720px`) | `src/shared/tokens.css:64`, `src/ui/styles/popup.css:13`, `src/ui/styles/app-nav.css:18,123` |

---

## 5. Summary Counts

`24 screens, 27 components, 67 variants/states, 7 flows`
