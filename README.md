# Subsume

> Private movie & book journal for Chrome. Save what stayed with you while you browse.

**Free core forever on this device.** Optional paid private backup later. Never sells your data.

> **TODO (owner):** add a screenshot or short GIF of the Poetic Capture Canvas or the museum plaque hover reveal here. Store listing frames and sizes: [`store/screenshots/README.md`](./store/screenshots/README.md).

---

## Table of Contents

- [The Philosophy](#the-philosophy-a-private-sanctuary-for-screen-and-page)
- [What Makes Subsume Unique](#what-makes-subsume-unique)
- [Three Acts of Interaction](#three-acts-of-interaction)
- [Feature Overview](#comprehensive-feature-overview)
- [Architecture](#architecture--engineering-blueprints)
- [Security](#security)
- [Setup & Local Run](#setup--local-run-guide)
- [Chrome Web Store](#chrome-web-store)
- [Attribution](#attribution--acknowledgements)
- [License](#license)

---

## The Philosophy: A Private Sanctuary for Screen and Page

Modern content discovery is built to maximize aggregate runtime, not authentic taste. Recommendations get flattened into demographic clusters — "people who watched X also watched Y" — and the individual eye that noticed the lighting, the cut, the performance, or the sentence that stopped the room, gets lost.

**Subsume** is not a tracker. It's not a notes app. It's a **private sanctuary for films, shows, and books** — built to feel like stepping into a theatre lobby or a quiet reading room: anticipation, immersion, reflection, memory.

The goal isn't feature usage or data entry. It's quality of reflection.

> *If you leave a film or a book with a deeper emotional connection to it than when you walked in, Subsume did its job.*

---

## What Makes Subsume Unique

1. **Auteur-First Discovery** — Traditional apps sort by genre (Drama, Action). Subsume treats filmmakers and key crew — directors, cinematographers, writers, actors — as the primary artistic unit. Track Roger Deakins' lighting arc or Charlie Kaufman's thematic throughline, with your own scores layered across their full body of work.

2. **Museum Catalogue Plaques** — Discovery happens everywhere you already browse. Subsume scans posters and book covers on any webpage and injects a quiet, typographically refined rating badge (`★ 8.4 │ Reflect`) with a spring-expansion hover reveal. Every injection lives in its own isolated Shadow DOM container, so it never touches or breaks host-site CSS.

3. **Poetic Capture Canvas** — Adding something to your sanctuary starts with one question: *"What stayed with you?"* Only after you write does the interface reveal intent buckets and a rating scale. Your emotional recall is the primary artifact here — not the IMDb score.

4. **Hardcover Library Archive** — Your library isn't a grid of rows. It's an editorial archive grouped by living intent — **Keep This Memory**, **Revisit This Month**, **Wishlist** — with your own `emotionalRecall` surfaced as an italicised excerpt on each spine.

5. **Auteur Screenplay Dock** — A floating reflection notepad, isolated the same way as the plaques, that stays with you on any page for recording narrative parallels and screenplay ideas in the moment they occur to you.

6. **Zero-IPC Watchlist Acceleration** — Your watchlist lives as a synchronous, in-memory O(1) Set inside the content script, so hover cards and badge states resolve instantly — no IPC round-trip, no IndexedDB read on every hover.

7. **Two-Stage Contextual AI Prompting** — A 6.5 on IMDb might be a 10 for you. Subsume builds a taste profile from your highest-rated qualitative notes, queries an LLM of your choice (OpenAI, Anthropic, Gemini) for matches, and optionally makes a second pass to cluster results by the reference seeds you loved most.

8. **Decoupled, SOLID-First Architecture** — Background logic is split into single-responsibility domain handler maps. AI providers sit behind a polymorphic adapter interface. Every boundary is typed and defensive — built the way I'd want to hand this off to another engineer, not just the way that gets a demo working.

---

## Three Acts of Interaction

### Act I — Discovery
Subsume scans any webpage for posters, titles, and books (including ISBNs) and injects a museum catalogue plaque: title, rating, and a `Reflect` trigger. Hover any detected work for an instant card — no tab switching.

### Act II — Capture
`Reflect` opens the **Poetic Capture Canvas** — full-screen, the poster art blurred softly behind a single centred prompt: *"What stayed with you?"* Only once you start writing does the canvas reveal intent selectors and a 1–10 scale. Emotion before metadata, always.

### Act III — Archive
The **Hardcover Library Archive** organizes everything you've captured — each title a spine in an editorial collection, searchable and filterable by auteur-tagged crew, sortable by recency or resonance. Click a spine for the full `DetailModal` — your complete record of that encounter.

---

## Comprehensive Feature Overview

| Feature | What It Accomplishes | Technical Implementation |
| :--- | :--- | :--- |
| **Museum Catalogue Plaques** | A quiet label on any webpage poster or cover, with details on hover | Closed Shadow DOM (`src/content/closedShadow.ts`), MutationObserver, spring CSS transitions |
| **Poetic Capture Canvas** | Emotion-first capture with progressive disclosure | Preact, URL param routing (`?act=capture`), focus-pull blur keyframes |
| **Hardcover Library Archive** | Editorial archive grouped by `sanctuaryIntent` with `emotionalRecall` excerpts; All / Screen / Books filters | Preact, `useMemo` intent filtering, medium filter, `isMountedRef` async safety |
| **Book detection & catalogue** | Notice books on any page; resolve works via Open Library (no key) with optional Google Books enrichment | Content-script stages (JSON-LD, ISBN, domain adapters), Open Library + Google Books background clients |
| **Screen + book page detection** | Structured title-page detection for films, series, documentaries, and books | JSON-LD + domain adapters; offline harness **27/30** correct medium (see `docs/detection-accuracy-report.md`) |
| **Cross-medium recommendations** | Film/TV ↔ book bridges from catalogue relations and taste (opt-in) | Pref-gated generator; every candidate resolves to a real catalogue work |
| **Weekly selection** | Opt-in weekly multi-medium picks (screen + books) | Catalog-only by default; web-grounded path only when a real search adapter is capable |
| **Book alerts & import** | Author/keyword alerts; optional translation/edition kinds; Goodreads CSV seed | Best-effort OL matching; CSV is one-shot import, not continuous sync |
| **Auteur Screenplay Dock** | Floating reflection notepad on any page | Shadow DOM, toggle collapse/expand, `destroy()` lifecycle |
| **Chronological Filmography Tracking** | Follow directors, DPs, actors, writers across their full body of work | TMDb Person API, IndexedDB people store |
| **Cross-Site Hover Cards** | Instant synopsis and status on film, show, or book titles | Isolated DOM injection, debounced pointer controllers, O(1) cache |
| **Contextual LLM Recommendations** | AI discovery from your actual taste profile and notes | Two-stage prompting pipeline, OpenAI / Anthropic / Gemini adapters; catalog validation |
| **Weekly Automated Digests** | Curated new release picks across streaming subscriptions | Chrome background alarms, dynamic rule/AI hybrid curation |
| **Google Drive Backup** | Manual, button-triggered library backup and restore to private Drive appData (one snapshot file; no scheduled backup, not live cross-device sync) | OAuth 2.0, multipart Drive API upload/download |

---

## Architecture & Engineering Blueprints

> **Design authority:** [`DESIGN.md`](./DESIGN.md) and `src/shared/tokens.css`, checked by `npm run check:design`. Messages and storage: [`docs/adr/0001`](./docs/adr/0001-one-door-to-stored-data.md).

```text
  ┌────────────────────────────────────────────────────────┐
  │              Any Website (Content Layer)               │
  │  MutationObserver → Image Scanner & Title Matcher       │
  │  Shadow DOM: Museum Plaques · Hover Cards · Dock        │
  └──────────────────────────┬─────────────────────────────┘
                             │ O(1) Sync Cache / IPC Message
  ┌──────────────────────────▼─────────────────────────────┐
  │               Background Service Worker                 │
  │  Domain Handler Maps (Library · LLM · Prefs · Sync)     │
  │  Polymorphic AI Adapters (OpenAI · Anthropic · Gemini)  │
  └──────────────────────────┬─────────────────────────────┘
                             │ Atomic Transactions
  ┌──────────────────────────▼─────────────────────────────┐
  │             Persistent Storage (IndexedDB)              │
  │   media · library · people · tmdbCache · alerts         │
  │   v2 schema: sanctuaryIntent · emotionalRecall          │
  │              scriptParallels · originalScreenplaySparks │
  └────────────────────────────────────────────────────────┘
```

### Clean Code & SOLID Standards
- **One contract for messages:** `src/shared/contract.ts` types every request and response. A message without a handler does not compile.
- **One door to stored data:** `src/background/storage.ts` fronts one module per concern in `src/background/db/`, and each write is a single transaction.
- **Open/Closed (OCP):** AI providers implement a common adapter interface — adding Ollama or DeepSeek requires zero changes to the core pipeline.
- **Strict TypeScript:** `strict` mode, and ESLint (`npm run lint`, zero warnings allowed) rejects new `any` in `src/`. Message payloads from content scripts are validated in the background before use.
- **Memory Safety:** Every Shadow DOM manager (`MuseumPlaqueManager`, `AuteurScreenplayDock`) implements an explicit `destroy()` lifecycle. Every async hook uses an `isMountedRef` cancellation flag.
- **Structured Telemetry:** All diagnostic messaging routes through a typed `logger` utility.
- **Test Coverage:** Large Vitest suite (books expansion + screen detection harness + existing flows). Run `npm test` for the live count.

---

## Security

Subsume is a client-side Chrome extension. There is no backend proxy — API keys and library data stay on your machine. Understand these tradeoffs before enabling LLM features or distributing a fork.

### API Keys & Local Storage

| Topic | Behavior |
| :--- | :--- |
| **Where keys live** | TMDb, OMDb, optional Google Books, and LLM API keys are stored in **IndexedDB** (`subsume-db`) as part of `UserPreferences`. Before being written they are obfuscated on disk with WebCrypto AES-GCM (`src/shared/keyCrypto.ts`) using a per-install key kept in `chrome.storage.local` in the **same browser profile**. This deters casual inspection of storage and other extensions reading raw values; it does **not** protect against someone with access to your unlocked profile/device or malicious code inside the extension. The Google Drive access token is protected the same way. Notes, ratings, and reflections in IndexedDB are **not encrypted or obfuscated**. |
| **Who is responsible** | You. Keys never leave your browser except when the extension calls the providers you configure. Treat your machine and Chrome profile as trusted. Diagnostic logs stay in local `chrome.storage.local`, are secret-redacted (pattern-based, best effort), record page origins only, and are never transmitted. |
| **Content-script exposure** | API keys are **never** sent to content scripts. `GET_CONTENT_PREFS` returns feature toggles only (see `buildContentPrefs()`). |
| **Export/backup** | Library export (v2 multi-medium) excludes API keys and preference secrets. Media, library, works, editions, and relationships only. The Drive backup is this same export uploaded as plaintext JSON to Drive appData (protected by your Google account only). |

### LLM Integration

LLM calls (OpenAI, Anthropic, Gemini) are made **directly from the background service worker** using **your** API keys. Prompts are built from your local library — not from arbitrary page DOM — but short note excerpts (≤100 chars) may be included in taste-profile prompts.

**Anthropic browser header:** When using Anthropic, the extension sends `anthropic-dangerous-direct-browser-access: true`, which Anthropic requires for API requests originating from a browser context (MV3 service worker). Without it, direct client calls fail. The tradeoff: your API key is used client-side and is visible to anyone with access to the extension bundle or your browser profile.

**Recommendations:**
- Use **personal API keys** for solo or portfolio use.
- Do **not** ship a public Chrome Web Store build that embeds shared or enterprise keys.
- For team or enterprise distribution, route LLM calls through a **server-side proxy** that holds keys and enforces rate limits — do not rely on client-side key storage.

### Google Drive Backup

Drive backup uses a **Web application OAuth client** (implicit grant via `chrome.identity.launchWebAuthFlow`). The client ID lives in [`src/shared/googleDriveOAuth.ts`](./src/shared/googleDriveOAuth.ts) — not in `manifest.json`. Production OAuth is registered for the **fixed extension ID** pinned by the manifest `key` (`ehbkfdgpbemaimepgeeflenhbbpgokoj`). Forks need their own Google Cloud OAuth client and redirect URI. See [Setup → Google Drive OAuth](#google-drive-oauth-optional) and [`docs/GOOGLE_DRIVE_SETUP.md`](./docs/GOOGLE_DRIVE_SETUP.md).

### Content Script Surface

Subsume injects on all `http://` and `https://` pages so discovery works on any site you browse. That broad surface is deliberate, but hostile pages must not be able to exfiltrate your full library or exhaust API quotas.

| Mitigation | What it does |
| :--- | :--- |
| **Message allowlist** | Content scripts may only call a small set of background messages (`GET_CONTENT_PREFS`, `RESOLVE_POSTER`, `CHECK_LIBRARY_STATUS`, etc.). `GET_LIBRARY`, `SET_USER_NOTES`, and settings/key messages are extension-UI only. |
| **Scoped library checks** | Hover cards call `CHECK_LIBRARY_STATUS` per `mediaId` when a card opens — never the full watchlist. |
| **Per-origin poster budget** | Max **10** `RESOLVE_POSTER` calls per origin per content-script session; additional resolves are skipped and logged. |
| **Poster query clamping** | Ancestor-text poster queries are capped at 60 characters and require ≥2 words before hitting TMDb. |
| **API key stripping** | `GET_CONTENT_PREFS` returns feature toggles only — no TMDb/OMDb/LLM keys in the content layer. |
| **Page reflection storage** | The Auteur Reflection Dock saves notes in `chrome.storage.local` keyed by `hostname + pathname`, not via fake `mediaId` library writes. |
| **Sync listener hardening** | `LIBRARY_UPDATED` handlers verify `sender.id === chrome.runtime.id` before mutating in-memory caches. |
| **Lifecycle teardown** | `HoverCardManager`, `MuseumPlaqueManager`, and `AuteurScreenplayDock` expose `destroy()`; the content entry point tears down on `pagehide`. |

You can blacklist domains in **Settings → Disabled Domains** to disable all content-script features on specific sites.

---

## Setup & Local Run Guide

### Prerequisites
- Node.js 20.19+ (22 recommended) & npm
- Google Chrome or another Chromium browser such as Brave, version 123 or newer
- **TMDb API Key** (Free at [themoviedb.org/settings/api](https://www.themoviedb.org/settings/api)) — required for film/TV catalogue features
- **Open Library** — books work out of the box with no key
- **OMDb API Key** *(Optional)* (Free at [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx))
- **Google Books API Key** *(Optional)* — cover and description enrichment
- **LLM API Key** *(Optional)* (OpenAI, Anthropic, or Google Gemini)

### Installation

```bash
git clone https://github.com/harshabala/Subsume.git
cd Subsume

npm install
npm run build
```

### Google Drive OAuth (Optional)

> **Drive backup availability:** the OAuth client in `src/shared/googleDriveOAuth.ts` is registered for the stable extension ID from the manifest `key`. Whether it works for arbitrary users depends on the Google Cloud consent screen status (in “Testing”, only listed test users can connect); confirm this before relying on Drive backup. Drive is a manual snapshot backup, not live sync.

OAuth is **not** configured via a `YOUR_CLIENT_ID_HERE` placeholder in `manifest.json`. The Web client ID and scopes live in:

- [`src/shared/googleDriveOAuth.ts`](./src/shared/googleDriveOAuth.ts) — `GOOGLE_CLIENT_ID`, scopes, registered redirect URI
- [`docs/GOOGLE_DRIVE_SETUP.md`](./docs/GOOGLE_DRIVE_SETUP.md) — Google Cloud console steps and troubleshooting

**Forks:** create your own **Web application** OAuth client in [Google Cloud Console](https://console.cloud.google.com/), enable the Drive API and the scopes listed in the setup doc, and set the authorized redirect URI to `https://<your-extension-id>.chromiumapp.org/` (from `chrome.identity.getRedirectURL()` / Settings → Data). Update `GOOGLE_CLIENT_ID` (and the registered URI constant) for your fork. Do not reuse the upstream production client for a public fork with a different extension ID.

### Develop and test

```bash
npm run dev            # vite build --watch (reload the unpacked extension after rebuilds)
npm run typecheck      # tsc --noEmit
npm test               # Vitest
npm run lint           # ESLint on src, zero warnings allowed
npm run ci             # typecheck + lint + tests + build
npm run package        # build + zip for Chrome Web Store upload
npm run smoke          # build + real-browser smoke test (needs Python playwright; see below)
```

`npm run smoke` loads `dist/` into a temporary Chromium profile with the network stubbed and checks the zero-key core loop: first saved reflection, every page rendering, Reflect reusing the open journal tab, poster fallbacks, and no page or service-worker errors. Branded Google Chrome ignores `--load-extension`, so it uses Playwright's bundled Chromium; set `CHROME_PATH` to use another Chromium or Chrome for Testing build.

### Loading into Chrome / Brave

1. Navigate to `chrome://extensions` (or `brave://extensions`).
2. Enable **Developer mode** (toggle, top right).
3. Click **Load unpacked**.
4. Select the `dist/` folder inside your project directory.
5. Click the Subsume icon → **Settings** → paste your TMDb API key.

### Screenshots for docs & store

A short GIF or still of the Poetic Capture Canvas or a museum plaque hover reveal helps readers orient in seconds (see the placeholder at the top of this README). For Chrome Web Store listing shots, use the sizes and suggested frames in [`store/screenshots/README.md`](./store/screenshots/README.md) and place finals under `store/screenshots/` (promotional tiles under [`store/assets/`](./store/assets/)). Screenshots must be captured by a human from a running extension until automated generation exists.

---

## Chrome Web Store

**Short description (paste-ready):** Private movie & book journal for Chrome. Save what stayed with you while you browse.

Subsume is prepared for Chrome Web Store packaging and review. Status and materials:

| Item | Location / command |
| :--- | :--- |
| **Package upload zip** | `npm run package` — builds `dist/`, then zips package contents to `subsume.zip` (source maps excluded; see `scripts/package-extension.mjs`) |
| **Listing copy** | [`store/LISTING.md`](./store/LISTING.md) — short + detailed description |
| **Privacy policy** | [`docs/PRIVACY.md`](./docs/PRIVACY.md) — host this URL (or a rendered copy) for the CWS privacy field |
| **Listing / review notes** | [`store/`](./store/) — `MANIFEST_NOTES.md` (permission rationale), `assets/` (promo tile sizes), `screenshots/` (required screenshot frames) |
| **Stable extension ID** | Manifest `key` pins ID `ehbkfdgpbemaimepgeeflenhbbpgokoj` for OAuth redirect URIs |

Before a store submission: run `npm run ci` (or `npm test` + `npm run build`), capture screenshots per `store/screenshots/README.md`, and confirm Drive OAuth against the fixed ID.

---

## Contributing

Issues and PRs are welcome. Please open an issue before submitting larger changes so we can align on approach first. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for setup, pre-ship checks, and process. This project follows a short [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).

---

## Attribution & Acknowledgements

Subsume stands on the shoulders of incredible open-source tools and open data providers:

- **[TMDb (The Movie Database)](https://www.themoviedb.org/):** For comprehensive cinematic metadata, cast/crew hierarchies, and high-resolution poster imagery. *(Notice: This product uses the TMDb API but is not endorsed or certified by TMDb.)*
- **[Open Library](https://openlibrary.org/):** For book works, editions, search, and covers (default book catalogue; no user key required). *(Subsume is not affiliated with the Internet Archive or Open Library.)*
- **[Google Books](https://developers.google.com/books)** *(optional):* For cover and description enrichment when the user supplies an API key.
- **[OMDb API](https://www.omdbapi.com/):** For supplementary IMDb score aggregation.
- **[Preact](https://preactjs.com/) & [Vite](https://vitejs.dev/):** For ultra-fast, lightweight UI rendering and bundle optimisation.
- **[idb](https://github.com/jakearchibald/idb):** For robust Promise-based IndexedDB transaction wrapping.
- **[Lucide Icons](https://lucide.dev/):** For crisp, modern UI iconography.
- **[Courier Prime](https://fonts.google.com/specimen/Courier+Prime) & [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) (Google Fonts):** Display/plaque type + UI mono system (Wave 2 identity — screenplay and manuscript, not dual serif/sans).
- **[Vitest](https://vitest.dev/):** For the unit test suite (run `npm test` for the current count).

---

## v0.3.0 — Multi-medium books expansion (Phase 0–3)

Subsume treats **books as first-class** alongside film and TV: Open Library catalogue, ISBN/page detection, archive filters, author follow, catalog recommendations, multi-medium weekly curation, adaptation relations, editions, reading stats, and optional Goodreads CSV import.

**Honest limits (production):**

- Web-grounded “research” claims stay **off** until a real web-search adapter is registered (`supportsWebSearch` is false by default).
- Translation / new-edition alerts are **best-effort**, not complete coverage.
- Goodreads is a **one-shot CSV import**, not continuous sync.
- Detection harness: **27/30** fixtures correct medium with **0** wrong-medium hits (precision over recall on weak prose).

Full changelog: [`RELEASE_NOTES_v0.3.0.md`](./RELEASE_NOTES_v0.3.0.md). Privacy: exports still exclude API keys ([`docs/PRIVACY.md`](./docs/PRIVACY.md)).

---

## License

MIT — see [`LICENSE`](./LICENSE) for the full text.

---

## Developer Signature & Contact

**Subsume** was conceived, architected, and directed by **Harsha Balakrishnan**.

I made this because I wanted it to exist. Not for a market, not for a metric — for me, and as my thanks to cinema and the page for keeping the park alive inside of me.

Every architectural pattern, SOLID abstraction, defensive boundary, and Shadow DOM interaction was directed, reviewed, and refined by hand — AI-assisted development was the hands on the keyboard, not the eye behind the decisions.

- **GitHub:** [@harshabala](https://github.com/harshabala)
- **Email:** [harshabalakrishnan@proton.me](mailto:harshabalakrishnan@proton.me)

---

*Taste is an active pursuit — on the screen and on the page. Own it.*
