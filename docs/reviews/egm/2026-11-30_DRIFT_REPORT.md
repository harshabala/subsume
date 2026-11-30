# EGM Drift Report — Subsume (2026-11-30)

Scope: Design documents (`DESIGN.md`, `brand.md`, `CINEMATIC_JOURNAL_DESIGN_SPEC.md`, `design/README.md`, `docs/DESIGN_AGENT_BRIEF.md`) compared against live code (`src/shared/tokens.css`, `src/shared/shadowTokens.ts`, `src/shared/types.ts`, `src/ui/styles/`, `src/styles/fonts.css`, `design/tokens.json`, `design/motion.json`).

## DESIGN.md

- **Light-mode `--bg-overlay` mismatch (§2):** Lists `Card / overlay | --bg-overlay / --card | #303030 | #ffffff`, but `[data-theme="light"]` in `src/shared/tokens.css:348` and `design/tokens.json` sets `--bg-overlay: #ebebeb` (only `--card` is `#ffffff` at line 386).
- **Font loading mechanism (§3):** Claims `Google Fonts in src/ui/index.html, src/ui/popup.html, and SHADOW_FONT_STYLESHEET in shadowTokens.ts`, but `src/ui/index.html` and `src/ui/popup.html` contain no Google Fonts links; fonts load locally via `@font-face` in `src/styles/fonts.css`, and `src/shared/shadowTokens.ts` has no `SHADOW_FONT_STYLESHEET` export and explicitly uses local fonts only (`src/shared/shadowTokens.ts:43-44`).
- **Motion duration cap (§4):** States `user-facing ≤ 300ms`, but live styles include multi-second infinite animations: `poetic-pulse` (`1.8s` in `src/ui/styles/poetic-sanctuary.css:133`), `subsume-pulse` (`1.5s` in `src/ui/styles/recommendations.css:7,456`), `subsume-skeleton-pulse` (`1.5s` in `src/ui/styles/layout.css:121` and `src/content/hoverCard.tsx:732,747`), and `subsume-ui-spin` (`0.8s` in `src/ui/styles/layout.css:107`).
- **Shadow DOM `--destructive` divergence (§2):** States `--destructive` is `#ea580c` (orange-red), which holds in `src/shared/tokens.css:148`, whereas `src/shared/shadowTokens.ts:102` still defines `--destructive: #ef4444`.
- **Undocumented live tokens:** `src/shared/tokens.css:306-311` and `src/shared/tokens.css:612-725` (and `design/tokens.json`) define emotional aura/grain tokens (`--color-awe`, `--color-melancholy`, `--color-tension`, `--color-warmth`, `--grain-opacity-popup`, `--grain-opacity-app`) and three Cinema Atmosphere presets (`sunset`, `emerald`, `french` across dark/light/system) not documented in `DESIGN.md`.

## brand.md

- **Dark-mode `--fg-subtle` hex:** Lists `--fg-subtle / muted | #666666` under Dark Mode, whereas `src/shared/tokens.css:16` and `design/tokens.json` define `--fg-subtle: #8a8a8a` in `:root` (dark default) and `#595959` in `[data-theme="light"]` (`src/shared/tokens.css:353`).
- **Non-existent `--on-primary` token:** Lists `--on-primary | #ffffff`, which does not exist in `src/shared/tokens.css` or `design/tokens.json`; live tokens are `--on-primary-fg: #ffffff` (`src/shared/tokens.css:184`) and `--primary-foreground: #ffffff` (`src/shared/tokens.css:140`).
- **Font loading mechanism:** States `Loaded from Google Fonts in index.html, popup.html, and Shadow DOM via shadowTokens.ts`, whereas `src/ui/index.html` and `src/ui/popup.html` load no Google Fonts; `src/styles/fonts.css` loads local `@font-face` fonts and `src/shared/shadowTokens.ts:43-44` uses local fonts only.
- **Motion duration cap:** States `User-facing motion ≤ 300ms`, whereas `poetic-pulse` (`1.8s`), `subsume-pulse` (`1.5s`), `subsume-skeleton-pulse` (`1.5s`), and `subsume-ui-spin` (`0.8s`) exceed `300ms`.
- **Incomplete deprecated alias list:** Lists `--gold-text` and `--gold-soft-bg`, omitting `--gold`, `--accent-gold`, `--accent-gold-border`, `--accent-gold-border-strong`, and `--gold-text-soft` in `src/shared/tokens.css`.

## CINEMATIC_JOURNAL_DESIGN_SPEC.md

- **Superseded `:root` CSS block (§3.2):** Lists `--bg-sanctuary: hsl(240, 18%, 5%)`, `--bg-plaque: hsla(240, 15%, 11%, 0.85)`, `--font-editorial: 'Newsreader', 'Cormorant Garamond', Georgia, serif`, `--font-ui: 'Outfit', 'Inter', -apple-system, sans-serif`, `--text-reflection: hsl(0, 0%, 96%)`, `--text-artwork: hsl(0, 0%, 82%)`, `--text-title: hsl(240, 10%, 70%)`, `--text-meta: hsl(240, 10%, 50%)`, `--text-control: hsl(240, 10%, 32%)`, and `--duration-curtain: 450ms`. Live `src/shared/tokens.css` and `design/tokens.json` use `#181818`, `hsla(0, 0%, 12%, 0.92)`, `Courier Prime` / `IBM Plex Mono`, `#ffffff` / `#d2d2d2` / `#969696` / `#8f8f8f` / `#8a8a8a`, and `--duration-curtain: 280ms`.
- **Motion timings (§5):** Specifies `450ms` Slow Dolly arrival and `300ms` Curtain Close exit; live `src/shared/tokens.css:104-106` and `design/motion.json` define `--duration-curtain: 280ms` and `--duration-curtain-close: 220ms`, and `src/ui/styles/` also contains `1.5s`–`1.8s` infinite pulses (`poetic-pulse`, `subsume-pulse`, `subsume-skeleton-pulse`) prohibited by §5.
- **`LibraryItem` schema (§6.1):** Marks `id`, `tmdbId`, `mediaType`, `title`, `posterPath`, `releaseYear`, `directorNames`, and `sanctuaryIntent` as required fields and omits `mediaId`, `status`, `ratingHistory`, `userTags`, `notes`, `atmosphere`, `lingeringThought`, `awe`, `melancholy`, `tension`, `warmth`, and `preferredEditionId` present in `src/shared/types.ts:88-126`.

## design/README.md

- **Mode count:** States `tokens.json` has `14 contexts` under `$extensions.modes`, whereas `design/tokens.json` has `13` distinct mode keys.
- **OpenPencil status:** States `Next, once OpenPencil is installed: design/subsume.fig, with Tokens, Motion, States and Screens pages.`, whereas `design/subsume.fig` (along with `design/CHANGES.md` and `design/screenshots/`) is already generated.

## docs/DESIGN_AGENT_BRIEF.md

- **Outdated v0.1.5 feature table (§4):** Marks **Film grain shader overlay** and **Cinema atmosphere presets (sunset/emerald/french)** as `❌ No` and **Empty state "projection" card** as `⚠️ Partial (popup empty only)`. In live code, `src/ui/components/FilmGrain.tsx` is rendered in both `src/ui/App.tsx:433` and `src/ui/popup.tsx:353`; `src/shared/tokens.css:612-725` implements `sunset`, `emerald`, and `french` presets; and `src/ui/styles/emotional-components.css` implements `empty-projector-beam`, `empty-projector-frame`, and `empty-projector-in`.
