# Subsume

> A private journal of films, series and books, for Chrome.

Public scores get bought, brigaded and nudged by whoever made the thing. The only score that predicts what you will love is yours. Subsume keeps it, along with why, and uses it to tell you what to pick next.

It runs in your browser. There is no server, no account, no ads, and no record of the pages you visit.

## What it does

- **Add from any page.** Rest on a title and a small button appears. Press it and the title is on your shelf. Nothing is looked up before you press. About 20,000 well-known titles come with the extension (`npm run titles` rebuilds the list from Wikidata), so it can tell many by name alone.
- **One shelf.** Seen, Next and New in a single line of covers. Flick it, scroll it, drag the ruler or use the arrow keys.
- **Write on the back.** Turn a poster over: a score, what worked and what did not, whether you would go back, and your own words.
- **You against everyone else.** Your score beside IMDb, Rotten Tomatoes, Metacritic and TMDb, where they are known.
- **The next one, with a reason.** Unseen titles are ranked by what you have loved and hated, on your device. "Mani Ratnam directed Nayakan. You gave it 10."
- **Your own AI, if you want one.** Add a key for Claude, OpenAI or Gemini and New is filled by it. It reads your words only if you say so.
- **Never lost.** Connect Google Drive and it saves itself after every change and merges what you did on other computers.
- **Yours to take.** Save a copy as a file, or bring in a backup or a Goodreads export.

It works with no keys at all. Free TMDb and OMDb keys add sharper posters, where to watch, and fresher scores.

## Set it up

You need Node.js 20.19 or newer and Chrome, Brave or another Chromium browser, version 123 or newer.

```bash
git clone https://github.com/harshabala/Subsume.git
cd Subsume
npm install
npm run build
```

Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick the `dist/` folder.

### Google Drive OAuth (Optional)

> **Who can connect:** the OAuth client in `src/shared/googleDriveOAuth.ts` is registered for the stable extension ID from the manifest `key`. Whether it works for arbitrary users depends on the Google Cloud consent screen status (in “Testing”, only listed test users can connect); confirm this before relying on it.

The Web client ID and scopes live in:

- [`src/shared/googleDriveOAuth.ts`](./src/shared/googleDriveOAuth.ts) — `GOOGLE_CLIENT_ID`, scopes, registered redirect URI
- [`docs/GOOGLE_DRIVE_SETUP.md`](./docs/GOOGLE_DRIVE_SETUP.md) — Google Cloud console steps and troubleshooting

**Forks:** create your own **Web application** OAuth client in [Google Cloud Console](https://console.cloud.google.com/), enable the Drive API and the scopes listed in the setup doc, and set the authorized redirect URI to `https://<your-extension-id>.chromiumapp.org/` (from `chrome.identity.getRedirectURL()`). Update `GOOGLE_CLIENT_ID` (and the registered URI constant) for your fork. Do not reuse the upstream production client for a public fork with a different extension ID.

## How it is built

Preact, TypeScript and plain CSS, on Manifest V3 and IndexedDB.

```text
 web page            content script: is this a title? (nothing is sent)
    │  press
    ▼
 background          looks the title up, keeps it, ranks the shelf, syncs to Drive
    │                only this part has keys or talks to the network
    ▼
 IndexedDB           the journal            the shelf (src/ui) shows it
```

| Start with | For |
| :--- | :--- |
| [`DESIGN.md`](./DESIGN.md) and [`src/shared/tokens.css`](./src/shared/tokens.css) | How it looks and moves |
| [`src/shared/contract.ts`](./src/shared/contract.ts) | Every message between the parts, typed |
| [`src/background/taste.ts`](./src/background/taste.ts) | How a title is ranked, and how the reason is chosen |
| [`src/background/sync.ts`](./src/background/sync.ts) | How two computers never overwrite each other |
| [`src/content/spot.ts`](./src/content/spot.ts) | How a title is recognised on a page |
| [`src/ui/motion/spring.ts`](./src/ui/motion/spring.ts) | The spring everything moves on |
| [`docs/adr/`](./docs/adr/) | Decisions, and why |

### Commands

```bash
npm run dev            # rebuild on change (then reload the extension)
npm run ci             # types, lint, design check, tests and build: what CI runs
npm run smoke          # uses the built extension in a real browser, offline
npm run package        # the zip for the Chrome Web Store
```

`npm run smoke` needs the Python `playwright` package. It uses Playwright's Chromium, or your installed Chrome with an empty throwaway profile; set `CHROME_PATH` to use another.

## Privacy and security

The full policy is in [`docs/PRIVACY.md`](./docs/PRIVACY.md). The parts that matter when changing the code:

- **Keys** are encrypted in IndexedDB with AES-GCM (`src/shared/keyCrypto.ts`), using a key kept in the same browser profile. That stops a casual look, not someone with your unlocked profile. They are never sent to a web page, never exported and never synced. The journal is not encrypted.
- **Web pages** can send only the few messages in `ALLOWED_FROM_PAGES`. None returns the journal. Lookups are limited per site, and only real clicks count.
- **Anthropic** needs the header `anthropic-dangerous-direct-browser-access` for calls from a browser. The key is yours and goes only to them. Do not ship a build with a shared key in it.

## Chrome Web Store

Everything for the listing is in [`store/`](./store/), and what only the owner can do is in [`store/WHAT_YOU_STILL_DO.md`](./store/WHAT_YOU_STILL_DO.md).

## Contributing

Issues and pull requests are welcome. See [`CONTRIBUTING.md`](./CONTRIBUTING.md) and the [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).

## Thanks

Facts and posters come from [Wikipedia](https://www.wikipedia.org/), [Wikidata](https://www.wikidata.org/), [TVmaze](https://www.tvmaze.com/), [Open Library](https://openlibrary.org/), [Trakt](https://trakt.tv/), [TMDb](https://www.themoviedb.org/) and [OMDb](https://www.omdbapi.com/). This product uses the TMDb API but is not endorsed or certified by TMDb, and is not affiliated with any of the others.

Built with [Preact](https://preactjs.com/), [Vite](https://vitejs.dev/), [idb](https://github.com/jakearchibald/idb) and [Vitest](https://vitest.dev/). Set in [Courier Prime](https://fonts.google.com/specimen/Courier+Prime) and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono).

## License

MIT. See [`LICENSE`](./LICENSE).

---

## Developer Signature & Contact

**Subsume** was conceived, architected, and directed by **Harsha Balakrishnan**.

I made this because I wanted it to exist. Not for a market, not for a metric — for me, and as my thanks to cinema and the page for keeping the park alive inside of me.

Every architectural pattern, SOLID abstraction, defensive boundary, and Shadow DOM interaction was directed, reviewed, and refined by hand — AI-assisted development was the hands on the keyboard, not the eye behind the decisions.

- **GitHub:** [@harshabala](https://github.com/harshabala)
- **Email:** [harshabalakrishnan@proton.me](mailto:harshabalakrishnan@proton.me)

---

*Taste is an active pursuit — on the screen and on the page. Own it.*
