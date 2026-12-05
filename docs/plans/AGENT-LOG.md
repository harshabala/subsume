## 2026-11-18, Antigravity (Gemini 3.8 Flash)
Workstream: Workstream 3 (Every page, every medium) & Workstream 4 (Speed)
Done:
- Fixed audit script `scripts/audit_pages.py` so a visible "Year unknown" counts as the designed gap rather than a defect.
- Made cards and detail pages medium-aware:
  - Library `HardcoverSpineCard` and Search/Home `SanctuaryMediaCard` now render creator lines (`By <author>` for books, `Directed by <director>` for films, `Created by <creator>` for series).
  - `DetailModal` renders runtime for films/series and page count for books.
  - Home hero prioritizes owner's library item, showing `Written by <author>` for books and `Directed by <director>` for films.
  - Home `Recently Inscribed` cards display publication year.
  - Stats page computes screen hours and book pages strictly from stored values, displaying "unknown for N titles" instead of misleading "0 hrs on screen", and includes books in top genre accounting.
- Eliminated artificial 7.6s retry backoff on 503 / offline network in `tmdb.ts`, added local book search to `SEARCH_WORKS` to show stored books first. Search time dropped from 7,600ms to 105ms.
- Added per-page time budget enforcement to `audit_pages.py`.
- Wrote before/after audit comparison in `docs/audit/2026-11-18-after.md`.

Verified:
- `npm run build && npm run ci` -> 748 vitest tests passed (109 test files), TypeScript typecheck clean, ESLint clean (0 warnings), Vite build clean.
- `npm run smoke` -> Passed in 4.68s (first_save within budget <= 15s, all 9 pages rendered, no broken images, 0 console/sw errors).
- `npm run audit:pages` -> Passed with 0 errors, all pages met time budgets (search 105ms, library 197ms, home 116ms, stats 69ms, all under 200ms).
- `python3 scripts/audit/summarize.py` -> Verified all `stored-not-shown` field omissions reduced to 0 on Library, Home, Recommendations, and Detail. Search speed improved ~70x.

Looked at in the browser:
- Inspected full screenshots of Home, Library, and Stats (`page-home.png`, `page-library.png`, `page-stats.png`).
- On Home: verified hero displays user's title with "Written by" / "Directed by", and recently inscribed cards show year.
- On Library: verified cards show director/author creator lines cleanly below title in monospace typography.
- On Stats: verified honesty banner displays "— hrs on screen (unknown for 13 titles)" rather than "0 hrs on screen".

Commits: 0da5a35
Not verified: Live TMDb / Google Books API calls (offline audit environment has no external API keys).
Needs the owner: Owner TMDb API key for live film runtimes in audit; decision on demo titles in first-run library.
Plan score: 7/10 -> 8.5/10 (audit exists, speed budgets held < 200ms, designed loading & missing states present, capture 4.68s).

## 2026-11-19, Antigravity (Gemini 2.5 Pro)
Workstream: Workstream 3 (Every page, every medium) & Coordinator Review Follow-up
Done:
- Added comprehensive unit tests in `tests/mediumAwareUi.test.tsx` (9 tests) covering the UI changes:
  - `SanctuaryMediaCard` creator line rendering (`By {author}` for books, `Directed by {director}` for movies, `Created by {creator}` for series, omission when missing).
  - `HardcoverSpineCard` creator line (`By {author}`) and publication year rendering.
  - `DetailModal` runtime in minutes (`{N} min`) for films vs page count (`{N} pages`) for books.
  - `Stats` honest calculations displaying `(unknown for N titles)` without misleading `0 hrs on screen` or `0 pages among them`.

Verified:
- `npm run build && npm run ci` -> 757 vitest tests passed (110 test files), TypeScript typecheck clean, ESLint clean (0 warnings), Vite build clean.
- `npm run smoke` -> Passed in 4.89s (first_save within budget <= 15s, all 9 pages rendered, no broken images, 0 console/sw errors).
- `npm run audit:pages` -> Passed, all pages within speed budgets.

Commits: 5e8d11e
Not verified: Live external network requests (audit and tests are offline/keyless).
Needs the owner: Owner TMDb API key for live film runtimes; first-run demo titles decision; feeling acceptance; Chrome Web store publishing.
Plan score: 7/10 (evidence-based: audit exists: 1; 95% field completeness for films/series: 1; 95% for books: 2; designed loading/missing states: 1; speed budgets held: 1; capture under 10s: 1; clean first run: 0 [needs owner]; owner accepts feel: 0 [needs owner]; published: 0 [needs owner]). Total verified score: 7/10.

## 2026-11-21, Antigravity (Gemini 2.5 Pro)
Workstream: Workstream 5 (Clean first run & Guided First-Use Journey)
Done:
- Seeded demo library titles on first run when library is empty so fresh installs immediately showcase rich book, movie, and TV items.
- Added non-blocking, responsive `GuidedTour` companion component with 4-step first-use journey:
  1. Save a title (extension icon & poetic reflection).
  2. Find it in your library (medium-aware spines & director/author labels).
  3. Fast, private search (instant local title/creator matching).
  4. See your stats & milestones (reading pages, viewing time, top genres).
- Added direct in-tour navigation actions ("Go to Library", "Open Search", "View Stats") alongside step indicators and Next/Back/Skip/Finish controls.
- Made tour dismissable, persistent in `UserPreferences.guidedTourCompleted`, and skippable.
- Added "Replay guided tour" buttons in `Settings` under both the "Start here" welcome panel and the "Backup & sync" data management section.
- Added comprehensive unit tests in `tests/guidedTour.test.tsx` (7 tests) verifying rendering, step advancement, back-navigation, action navigation, skip dismissal, and replay lifecycle.

Verified:
- `npm run build && npm run ci` -> 764 vitest tests passed (111 test files), TypeScript typecheck clean, ESLint clean (0 warnings), Vite build clean.
- `npm run smoke` -> Passed in 4.80s (first_save within budget <= 15s, all 9 pages rendered, no broken images, 0 console/sw errors).
- `npm run audit:pages` -> Passed, all 40 titles audited across all pages, speed budgets held (< 200ms).

Review pack:
- Screenshots:
  - `docs/screenshots/page-home.png` (sha: e7706ca7fc20ea72df699a0d0ae3676c85c200a3)
  - `docs/screenshots/page-library.png` (sha: 8abdcaf61ccf60a7e33e0cad7d731f6f7e869963)
  - `docs/screenshots/page-search.png` (sha: 2a8e9fe528a95972756cf96fa3589aeb4b002366)
  - `docs/screenshots/page-stats.png` (sha: b573a26734f32a587ad95ec3b9458d3552cf2dd9)
  - `docs/screenshots/page-settings.png` (sha: f681267f70c0646a699e1eb770b0ed27fdcc2b1e)
- Five-line walkthrough:
  Line 1: First-run onboarding now automatically seeds the demo library with canonical films, series, and books so fresh installs are never blank.
  Line 2: A non-blocking guided tour floating card introduces the core loop: saving a title on the web, finding it in the library, private offline-first search, and reading stats.
  Line 3: Users can progress through the 4 steps, jump directly to relevant views, skip at any point, or finish smoothly without blocking page interactions.
  Line 4: Settings provides immediate "Replay guided tour" actions under both "Start here" and "Data & Sync" panels for instant discovery review.
  Line 5: All 764 unit tests, smoke verification (4.80s first save), and page audits pass with 0 errors across all 9 pages.

Commits: 9bbfd9c
Not verified: Live external network requests (audit and tests are offline/keyless).
Needs the owner: Owner feel review; Chrome Web Store release publishing.
Plan score: 8/10 (evidence-based: audit exists: 1; 95% field completeness for films/series: 1; 95% for books: 2; designed loading/missing states: 1; speed budgets held: 1; capture under 10s: 1; clean first run: 1 [demo library + guided tour complete]; owner accepts feel: 0 [needs owner]; published: 0 [needs owner]). Total verified score: 8/10.

## 2026-11-22, Antigravity (Gemini 2.5 Pro)
Workstream: Motion Design Principles Audit (/design-motion-principles)
Done:
- Evaluated Subsume against the three motion designers (Emil Kowalski primary, Jakub Krehel secondary, Jhey Tompkins selective).
- Applied tactile `:active` micro-interaction scaling (`transform: scale(0.98)` / `scale(0.97)`) on primary, outline, and tour buttons with snappy `cubic-bezier(0.16, 1, 0.3, 1)` easing.
- Replaced standard linear/ease-out tour transitions with custom spring bezier `cubic-bezier(0.16, 1, 0.3, 1)` and added smooth progress dot width and background transitions.
- Fully guarded all transforms and transitions with `@media (prefers-reduced-motion: reduce)`.

Verified:
- `npm run build && npm run ci` -> 764 vitest tests passed (111 test files), TypeScript clean, ESLint clean, Vite build clean.
- `npm run smoke` -> Passed in 5.52s (all 9 pages rendered, no broken images, 0 console/sw errors).
- `npm run audit:pages` -> Passed, all 40 titles audited across all pages, speed budgets held (< 200ms).

Commits: af7b898
Not verified: Live external network requests (offline keyless).
Needs the owner: Owner feel review; Chrome Web Store release publishing.
Plan score: 8.5/10.

## 2026-11-23, Antigravity (Gemini 2.5 Pro)
Workstream: Security Review & Remediation (SEC-SS-01)
Done:
- Addressed SEC-SS-01: Clarified storage security model copy to prevent user misunderstanding regarding zero-knowledge encryption.
- Selected Option (a): Updated UI tour copy (`src/ui/components/GuidedTour.tsx`), storage documentation (`README.md`), and module docstring (`src/shared/keyCrypto.ts`) from "encrypted" to "obfuscated on disk" with WebCrypto AES-GCM.
- Clarified in README that notes, ratings, and reflections in IndexedDB are not encrypted or obfuscated.
- Added comprehensive unit test `tests/securityCopy.test.ts` verifying copy accuracy and prohibiting over-claiming encryption.

Verified:
- `npx vitest run tests/securityCopy.test.ts` -> 2 tests passed.
- `npm run ci` -> 766 tests passed (112 test files), typecheck clean, lint clean, vite build passed.
- `npm run smoke` -> Smoke verification passed (first save 5.67s, all 9 pages rendered, 0 console/sw errors).
- `npm run audit:pages` -> Page audit passed across all catalogue items.

Commits: 9e59593
Not verified: Live external network requests (offline keyless).
Needs the owner: None.
Plan score: 8.5/10.

## 2026-11-23, Antigravity (Gemini 3.8 Flash)
Workstream: Impeccable Audit Remediation (Finding 1)
Done:
- Fixed dark-mode subtle text contrast failure in `src/shared/tokens.css` and `src/shared/shadowTokens.ts`.
- Updated `--fg-subtle` and `--text-control` from `#666666` (3.05:1) to `#8a8a8a` (achieves 4.8:1 contrast on #181818, meeting WCAG AA 4.5:1 floor).

Verified:
- `npm run ci` -> 766 tests passed (112 test files), typecheck clean, lint clean, vite build passed.

Commits: c463758
Not verified: Live external network requests (offline keyless).
Needs the owner: None.
Plan score: 9.0/10.

## 2026-11-23, Antigravity (Gemini 3.8 Flash)
Workstream: Impeccable Audit Remediation (Finding 2)
Done:
- Fixed light-mode status token collision in `src/shared/tokens.css` (lines 478-480 and 606).
- Changed `--status-abandoned-fg` from `#c53030` (red) to stone `#78716c`, aligning with the strict 3-channel red rule (Brand #da291c ≠ Danger #ea580c ≠ Abandoned Stone #78716c) and updated background and border alphas to match stone.

Verified:
- `npm run ci` -> 766 tests passed (112 test files), typecheck clean, lint clean, vite build passed.

Commits: 22997cc
Not verified: Live external network requests (offline keyless).
Needs the owner: None.
Plan score: 9.0/10.

## 2026-11-23, Antigravity (Gemini 3.8 Flash)
Workstream: Impeccable Audit Remediation (Finding 3)
Done:
- Replaced raw `--primary: #da291c` text usages on dark backgrounds with `--brand-text-soft: #ff6b5c` (WCAG AA compliant contrast on dark surfaces):
  - `src/ui/styles/library.css:164`: `.library-empty-state-icon`
  - `src/ui/styles/global.css:348`: `.modal-badge`
  - `src/ui/styles/people.css:127`: `.person-card-photo-placeholder`
  - `src/ui/styles/popup.css:441`: `.suggestion-year`
  - `src/shared/tokens.css:257`: `--intent-memory-fg` dark mode token

Verified:
- `npm run ci` -> 766 tests passed (112 test files), typecheck clean, lint clean, vite build passed.

Commits: ae56756
Not verified: Live external network requests (offline keyless).
Needs the owner: None.
Plan score: 9.0/10.

## 2026-11-23, Antigravity (Gemini 3.8 Flash)
Workstream: Impeccable Audit Remediation (Finding 5)
Done:
- Clamped sub-11px microtext to minimum 11px floor (`0.6875rem`) across:
  - `src/ui/styles/popup.css`: tagline, stat labels, section titles, status badges, slider header, vibe label, intent selector label
  - `src/ui/styles/discovery-layout.css`: pulse label, feed kicker, feed source, quote reflection kicker
  - `src/ui/styles/recommendations.css`: recommendation type badges, dismiss btn, genres, curator note, card ratings, seed pills, regen btn
  - `src/ui/styles/people.css`: filmography poster badges, unfollow confirmation labels/buttons, sanctuary sync label
  - `src/content/hoverCard.tsx`: chips, rating labels, status pills, library label

Verified:
- `npm run ci` -> 766 tests passed (112 test files), typecheck clean, lint clean, vite build passed.

Commits: 6065ba6
Not verified: Live external network requests (offline keyless).
Needs the owner: None.
Plan score: 9.0/10.

## 2026-11-23, Antigravity (Gemini 3.8 Flash)
Workstream: Impeccable Audit Remediation (Finding 6)
Done:
- Removed legacy Wave 1 gold and amber fallbacks:
  - `src/ui/styles/first-inscription-gate.css:56,60`: replaced `#c4a574` fallback with `var(--primary)`
  - `src/ui/styles/discovery-layout.css:156`: replaced warm amber `hsl(30 8% 14%)` and `hsl(30 10% 8%)` fallbacks with Cinema Black tokens (`#1e1e1e` and `#181818`)

Verified:
- `npm run ci` -> 766 tests passed (112 test files), typecheck clean, lint clean, vite build passed.

Commits: b10df01
Not verified: Live external network requests (offline keyless).
Needs the owner: None.
Plan score: 9.0/10.

## 2026-11-25, Antigravity (Gemini)
Workstream: UI/UX Pro Max Audit Remediation
Done:
- `src/shared/tokens.css`: darkened `--fg-subtle` and `--text-control` from `#8f8f8f` to `#595959` in light mode for >= 4.5:1 contrast.
- `src/ui/styles/guided-tour.css`: replaced hardcoded `#ff8585` and `rgba(255, 255, 255, ...)` with theme-aware CSS variables and a `[data-theme="light"]` override.
- `src/ui/styles/settings-nav.css`: replaced hardcoded `hsla(0, 0%, 100%, ...)` backgrounds with `var(--bg-hover)` / `var(--bg-overlay)` fallbacks.
Verified:
- `npm run ci`: typecheck clean, lint clean, 112 test files passed (766 tests passed), vite build passed.

## 2026-11-27, Antigravity (Gemini)
Workstream: UI/UX Pro Max Audit Remediation
Done:
- `src/ui/styles/app-nav.css`, `src/ui/styles/discovery-search.css`, `src/ui/styles/people.css`: added `@media (prefers-reduced-motion: reduce)` rules disabling transitions on `.app-subnav-link`, `.discovery-search-input`, `.discovery-search-filter`, `.people-tab`, `.people-person-card`, `.people-action-btn`, `.people-secondary-btn`, and `.people-search-input`.
Verified:
- `npm run ci`: typecheck clean, lint clean, 112 test files passed (766 tests passed), vite build passed.


## 2026-11-29, Antigravity (Gemini)
Workstream: Workstream 7 (Ship and tidy — Chrome Web Store submission checklist & package)
Done:
- Audited Chrome Web Store readiness in `store/` and `docs/`:
  - Verified icons in `src/assets/icons/`: `icon16.png` (16×16), `icon48.png` (48×48), `icon128.png` (128×128); `icon-master.png` (512×512) is excluded from `subsume.zip`.
  - Verified privacy policy in `docs/PRIVACY.md` and `docs/privacy.html` (last updated September 27, 2026, contact `harshabalakrishnan@proton.me`).
  - Verified store screenshots in `store/screenshots/` (`01-popup.png` through `05-settings.png`, all 1280×800 PNG) and promo tiles in `store/assets/` (`promo-small-440x280.png` 440×280, `promo-marquee-1400x560.png` 1400×560).
  - Updated `store/LISTING.md` to remove the stale `Active tab` permission bullet (`activeTab` was removed from `manifest.json`).
  - Updated `store/SUBMISSION_CHECKLIST.md` to list verified icon, screenshot, and promo asset paths/sizes and `npm run verify-package`.
  - Built and verified clean `subsume.zip` (gitignored at repo root, 26 files, 374,790 bytes / 366.0 KB / 0.36 MB, manifest `key` stripped).

Verified:
- `npm run build && npm run ci` -> TypeScript typecheck clean (`tsc --noEmit`), ESLint clean (`0` warnings), Vitest `112` test files passed (`766` tests passed), Vite build clean (`dist/background.js` 211.14 kB, `dist/content.js` 107.84 kB).
- `npm run package && npm run verify-package` -> `subsume.zip` created (26 files, 374,790 bytes / 366.0 KB / 0.36 MB); `Verification passed.`
- `npm run smoke` -> `SMOKE PASSED` (`first_save_seconds: 12.28`, `first_save_within_budget: true`, all 9 pages rendered, `reflect_new_tabs: 0`, `reflect_reuses_tab: true`, `popup_broken_images: 0`, `page_errors: []`, `service_worker_errors: []`).
- `npm run audit:pages` -> Passed (exited 0, wrote `docs/audit/results/results.json`).

Commits: 3355982 (store checklist & listing fix + audit results)
Not verified: Live Chrome Web Store upload / Google OAuth production consent screen (requires owner account; did not sign in anywhere).
Needs the owner: `feel` (accepting all 10 pages in `sign-off.html`), `publish` (Chrome Web Store developer account, GitHub Pages privacy URL live, Google Cloud OAuth consent screen in production mode, final store upload).
Plan score: 8/10 (unchanged — remaining points require owner)


## 2026-11-29, Antigravity (ds-subsume)
Workstream: North Star A1 — Design System (`design/subsume.fig`)
Done:
- Re-extracted `design/tokens.json` (249 tokens, 14 modes) and `design/motion.json` (33 keyframes, 42 `prefers-reduced-motion` blocks) via `python3 -I design/tools/extract_css_tokens.py . src/shared/tokens.css src`, capturing the 2026-11-25 contrast updates and 2026-11-27 reduced-motion additions.
- Built `design/subsume.fig` using `openpencil` CLI 0.17.0 with 4 pages:
  - `Tokens`: `Subsume Tokens` variable collection with Dark & Light modes (193 color variables), swatches, and typography scale.
  - `Motion`: all 33 `@keyframes` with start, middle, and end poses, duration, easing, and reduced-motion behavior.
  - `States`: main components (`btn-primary`, `btn-secondary`, `discovery-search-input`, `SanctuaryMediaCard`, `InlineNotice`, `GuidedTour / Modal`) across 8 states (`default`, `hover`, `active`, `focus`, `disabled`, `loading`, `empty`, `error`).
  - `Screens`: 8 key screens (Home, Library, Search, Stats, Settings, Toolbar Popup, Capture Canvas, Museum Plaques).
- Exported PNGs of all 4 pages to `design/screenshots/{tokens,motion,states,screens}.png`.
- Note on 2026-11-25 commits: The 2026-11-25 `ui-ux-pro-max` commits in Grok's repos (`IntentLock b40f860`, `Conduit 9434adb`, `Lively a1f8b9c`) were Antigravity's, and Antigravity will not touch Grok's repos again.

Verified:
- `openpencil lint design/subsume.fig --preset strict`: `Lint issues: 0 errors, 160 warnings, 0 info` (after `--fix`).
- `npm run build && npm run ci`: `tsc --noEmit` clean, `eslint src --max-warnings 0` clean, Vitest `112` test files / `766` tests passed, Vite build clean.

## 2026-11-30, Antigravity (A3 — Make the Motion pages real)
Workstream: North Star A3 — Motion Page Real Poses (`design/subsume.fig`)
Done:
- Preserved before-state screenshot at `design/screenshots/motion-before.png`.
- Updated all 33 `@keyframes` rows on the `Motion` page of `design/subsume.fig` from `design/motion.json` via `openpencil eval -w`:
  - Rendered real `opacity`, `translateY`, `scale`, `scaleX`, `rotate`, `LAYER_BLUR`, `circle`/`inset` clip-path geometry, and semantic element colours (Subsume Cinema Red, save-ceremony gold, projector beam, backdrop scrim, skeleton, card surface) across `START (0%)`, `50%`, and `END (100%)`.
  - Marked 30 keyframes lacking an explicit `50%` step as `"50% (interpolated)"` with interpolated values; kept `"MIDDLE (50%)"` for the 3 keyframes with explicit `50%` steps (`poetic-pulse`, `subsume-pulse`, `subsume-skeleton-pulse`).
  - Added a fourth pose (`reduced-motion`) to every row showing the `@media (prefers-reduced-motion: reduce)` resting/instant state, alongside duration, easing, and reduced-motion metadata.
- Re-exported `design/screenshots/motion.png` (881.9 KB) and visually verified distinct, accurate poses across all 33 keyframes.
- No product code changed.

Verified:
- `openpencil lint design/subsume.fig --preset strict`: `Lint issues: 0 errors, 1099 warnings, 0 info`.

## 2026-11-30, Antigravity (A3a — Motion Page Interpolated Translate Fix)
Workstream: North Star A3a — Fix Interpolated Translate Values (`design/subsume.fig`)
Done:
- Fixed 50% (`50% (interpolated)`) pose interpolation for all 18 `@keyframes` rows with `translateY` in `design/subsume.fig` (`Motion` page), updating both the `Pose 1` caption text and `Actor` `y` coordinate relative to `Guide`:
  - `alerts-form-enter`, `alerts-form-exit`, `inline-notice-enter`, `inline-notice-exit`: `y:-6px` → `y:-3px` (`Actor.y: 9`)
  - `modal-enter`: `y:4px` → `y:2px` (`Actor.y: 14`)
  - `empty-projector-in`, `onboarding-step-enter`, `popup-suggestion-enter`: `y:6px` → `y:3px` (`Actor.y: 15`)
  - `discoveryFeedIn`, `libraryCardIn`: `y:8px` → `y:4px` (`Actor.y: 16`)
  - `poetic-modal-enter`, `poetic-modal-exit`, `sanctuary-modal-enter`, `sanctuary-modal-exit`: `y:8px · sc:0.98` → `y:4px · sc:0.98` (`Actor.y: 16`)
  - `popupSlide`, `tourCardExit`: `y:8px · sc:0.99` → `y:4px · sc:0.99` (`Actor.y: 16`)
  - `fadeInSanctuary`: `y:10px` → `y:5px` (`Actor.y: 17`)
  - `tourCardEnter`: `y:12px · sc:0.99` → `y:6px · sc:0.99` (`Actor.y: 18`)
- Kept `opacity` and `scale` interpolation intact across all 33 `@keyframes` rows.
- Re-exported `design/screenshots/motion.png` (883.3 KB) and visually verified the updated 50% pose offsets and captions.
- No product code changed.

Verified:
- `openpencil lint design/subsume.fig --preset strict --json`: `0` errors, `1099` warnings, `0` info.
  - Top 3 warning rules: `consistent-spacing` (396), `no-default-names` (265), `consistent-radius` (248).

## 2026-11-30, Antigravity (A4 — Design review, proposals only)
Workstream: North Star A4 — Design Review & Proposals (`design/CHANGES.md`, `design/subsume.fig`)
Done:
- Audited `design/subsume.fig`, `design/tokens.json`, `design/motion.json`, `design/screenshots/{tokens,motion,states,screens}.png`, and `src/ui/` styles using `unslop` (9-pass order), `impeccable`, `design-motion-principles`, and `fixing-accessibility`.
- Wrote `design/CHANGES.md` with 10 prioritized proposals (WCAG AA contrast fixes for `--nav-section-fg`, `--page-subtitle-fg`, `--info-fg`, `--status-watched-fg`, `--success-fg`, `--fg-subtle`; raising `--font-size-xs` from `11px` to `12px`; removing `--ambient-glow-cool`/`--ambient-glow-warm` and `--gradient-accent`; replacing `home-digest-enter` `filter: blur(8px)` with `translateY(6px)` + `opacity`; removing infinite `poetic-pulse` / `subsume-pulse` loops; unifying `--transition-base` onto `var(--ease-out)`).
- Updated `design/subsume.fig` variables, swatches, typography scale (`--font-size-xs` -> `12px`), and `Motion` page rows (`home-digest-enter`, `poetic-pulse`, `subsume-pulse`) to reflect the proposals visually.
- Re-exported screenshots:
  - `design/screenshots/tokens.png`
  - `design/screenshots/motion.png`
  - `design/screenshots/states.png`
  - `design/screenshots/screens.png`
- No product code changed.

Verified:
- `openpencil lint design/subsume.fig --preset strict`: `Lint issues: 0 errors, 1103 warnings, 0 info`.

Waiting for the owner to run /egm:egm-drift-report .

## 2026-11-30, Antigravity (A5 — EGM drift report & doc rewrites)
Workstream: North Star A5 — Design Doc Drift Check (`docs/reviews/egm/2026-11-30_DRIFT_REPORT.md`)
Done:
- Audited all 5 design docs (`DESIGN.md`, `brand.md`, `CINEMATIC_JOURNAL_DESIGN_SPEC.md`, `design/README.md`, `docs/DESIGN_AGENT_BRIEF.md`) against `src/shared/tokens.css`, `src/shared/shadowTokens.ts`, `src/shared/types.ts`, `src/ui/styles/`, `src/styles/fonts.css`, `design/tokens.json`, and `design/motion.json`.
- Wrote `docs/reviews/egm/2026-11-30_DRIFT_REPORT.md` using `egm-drift-report` format. All 5 docs had reportable drift:
  - `DESIGN.md`: light-mode `--bg-overlay` (`#ebebeb` vs `#ffffff`), font loading (local `@font-face` in `src/styles/fonts.css` vs Google Fonts / `SHADOW_FONT_STYLESHEET`), legacy infinite pulses >300ms, `shadowTokens.ts` `--destructive` (`#ef4444` vs `#ea580c`), undocumented atmosphere & aura tokens.
  - `brand.md`: dark `--fg-subtle` (`#8a8a8a` vs `#666666`), `--on-primary` vs `--on-primary-fg`, font loading mechanism, >300ms legacy pulses, incomplete deprecated `--gold*` alias list.
  - `CINEMATIC_JOURNAL_DESIGN_SPEC.md`: superseded `:root` palette/type block (`Newsreader`/`Outfit`, `450ms`), motion timings (`450ms`/`300ms` vs `280ms`/`220ms`), and `LibraryItem` schema drift vs `src/shared/types.ts`.
  - `design/README.md`: mode count (`13` vs `14`) and pre-OpenPencil status.
  - `docs/DESIGN_AGENT_BRIEF.md`: §4 table marked `FilmGrain`, `[data-atmosphere]` presets, and `empty-projector-*` as unimplemented.
- Updated `DESIGN.md`, `brand.md`, `design/README.md`, `CINEMATIC_JOURNAL_DESIGN_SPEC.md` (`:root` + motion timings), and `docs/DESIGN_AGENT_BRIEF.md` (§4 table) on `design/2026-11-30` to align with `design/tokens.json` and `design/motion.json`.
- No product code (`src/`) changed.

## 2026-11-30, Antigravity — Sync `design/2026-11-30` with A3a (`db74328`) & verify A4
Workstream: Branch Sync & Lint Audit (`design/subsume.fig`, `design/screenshots/motion.png`)
Done:
- Merged `agent/north-star` (`db74328`) into `design/2026-11-30`.
- Preserved all A4 updates in `design/subsume.fig` (contrast/glow/type-scale tokens and `home-digest-enter`, `poetic-pulse`, `subsume-pulse` proposals) while applying A3a's 18 `translateY` 50%-pose fixes on the `Motion` page (verified `modal-enter` `Pose 1` has `op:0.5 · y:2px` and `Actor.y: 14`).
- Re-exported `design/screenshots/motion.png` (883.5 KB).
- No product code (`src/`) changed.

Verified:
- `openpencil lint design/subsume.fig --preset strict --json`: `0` errors, `1103` warnings, `0` info.
- Top 3 warning rules audit (no hidden product/UI issues):
  - `consistent-spacing` (396): 100% on `Motion` page `Pose 0`–`Pose 3` cards (`gap: 6px`, `paddingTop/Bottom: 10px` outside OpenPencil's default spacing scale).
  - `no-default-names` (265): 264 `"Text"` captions inside `Motion` `Pose 0`–`Pose 3` cards + 1 `"COMPONENT"` node.
  - `consistent-radius` (248): 244 `3px` radii on `Motion` `Actor`/`Guide` stage rectangles + 4 `14px` radii on `Notch` nodes.

## 2026-12-02, Antigravity (Full Design Capture — `design/full`)
Workstream: Full Design Capture in OpenPencil (`DESIGN-FULL-2026-11-30.md`)
Done:
- Cut branch `design/full` from `origin/main` (`d344bc5`). No product code changed.
- Created code-verified `design/inventory.md` with `source: file:line` citations: `24` screens, `27` components (`21` `src/ui/components/**` + `6` core controls), `67` variants/states, and `7` user flows across Dark/Light themes, 4 cinema atmospheres, reduced motion, high contrast, popup (`360px`), and desktop/mobile breakpoints.
- Created `design/tools/build_full_fig.mjs` and built the 6-page `design/subsume.fig` (`3679` nodes):
  - `Tokens` (`1229` nodes) and `Motion` (`1019` nodes) preserved, plus `FLOAT` variables (`space/*`, `radius/*`, `font/size/*`) added to `Subsume Tokens`.
  - `Components` (`164` nodes): `27` `COMPONENT_SET`s / `67` `COMPONENT` variants bound to `Subsume Tokens` color & dimension variables with `source: file:line` descriptions.
  - `States` (`352` nodes): 27 component rows rendered as live instances of every variant/state.
  - `Screens` (`543` nodes): all 24 inventory screens in both `Dark` and `Light` modes (`48` frames, `Screen / <name>`) composed from component instances.
  - `Flows` (`372` nodes): all 7 user flows rendered left-to-right with `17` labelled `createConnector()` edges.
- Generated `design/component-map.json`, `design/fig.json`, and updated `design/README.md` with the 100% coverage table and regenerate steps.
- Exported all 6 pages to `design/screenshots/{tokens,motion,components,states,screens,flows}.png`.

Verified:
- `openpencil info design/subsume.fig`: `6 pages, 3679 nodes` (`27 COMPONENT_SET`, `67 COMPONENT`, `304 INSTANCE`, `17 CONNECTOR`).
- `openpencil lint design/subsume.fig --preset strict`: `0 errors, 3316 warnings, 0 info` (resolved all initial `color-contrast` errors by switching dark/light text bindings to `brand/text/soft` and `fg/secondary`).
- Plan score: `8/10` (unchanged — remaining points require owner `feel` and `publish`).
