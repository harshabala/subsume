# Permissions, and why

For Chrome Web Store review. It matches `manifest.json`; `tests/manifestPermissions.test.ts` fails on a permission nothing uses.

**Version:** 0.7.0
**Privacy policy:** `https://harshabala.github.io/Subsume/privacy.html` (source: `docs/privacy.html`)

## Single purpose

Subsume keeps a private journal of films, series and books: add a title from any web page, record what you thought, and see what to watch or read next.

## Permissions

| Permission | Why |
| :--- | :--- |
| **storage** | Keeps small state on the device: the encryption key, the encrypted Google token, sync status, suggestions, dismissed titles and a local diagnostic log. The journal is in IndexedDB. API keys are encrypted with AES-GCM using a key in the same profile |
| **alarms** | Syncs to the user's own Google Drive about half a minute after a change and every three hours, only when connected |
| **identity** | Google sign-in with `launchWebAuthFlow`, only when the user connects Drive. There is no Subsume account |
| **contextMenus** | "Add to Subsume" on selected text, for pages where resting on a title finds nothing |
| **activeTab** | When the toolbar popup is opened, reads the title of the current tab to offer to add it |

There is no `tabs`, `history`, `webNavigation` or `scripting` permission.

## Hosts

All are called from the background, never from a web page.

| Host pattern | Service | Why | What is sent |
| :--- | :--- | :--- | :--- |
| `https://en.wikipedia.org/*` | Wikipedia | Search, descriptions and posters with no key | Search words, page titles |
| `https://query.wikidata.org/*` | Wikidata | Credits, public scores, and other work by the same people | Public identifiers of titles |
| `https://api.tvmaze.com/*` | TVmaze | Series search | Search words |
| `https://openlibrary.org/*` | Open Library | Book search and details | Title, author or ISBN |
| `https://api.trakt.tv/*` | Trakt | What is popular, for New | Nothing about the user; the extension's own application key |
| `https://api.themoviedb.org/*` | TMDb, optional | Sharper posters, where to watch | The user's key, search words or identifier |
| `https://www.omdbapi.com/*` | OMDb, optional | Current IMDb and Rotten Tomatoes scores | The user's key, title or identifier |
| `https://api.anthropic.com/*` | Anthropic, optional | Suggestions from the user's own AI | The user's key, titles with scores and what worked. The user's own words only if they turn that on |
| `https://api.openai.com/*` | OpenAI, optional | The same | The same |
| `https://generativelanguage.googleapis.com/*` | Google Gemini, optional | The same | The same |
| `https://www.googleapis.com/*` | Google, optional | Drive app folder, account email, and Google Books with a key added in an older version | Sign-in token and the journal, without keys |

Posters load as ordinary images from TMDb, Wikimedia, TVmaze and Open Library.

## Content script

Matches `http://*/*` and `https://*/*`, at `document_idle`.

> Films, series and books are mentioned everywhere: reviews, news, shops, lists, blogs. A fixed list of sites would defeat the purpose, which is adding a title from the page you are on. When the pointer rests on something, the script checks inside the browser whether it is a title, and if so shows one small button in a closed shadow root. Nothing is sent anywhere until the user presses it, and then only the title, with its year, kind, author or ISBN, goes to the background. The page address is not saved or sent. The user can turn this off or name sites to stay away from.

| Risk | What prevents it |
| :--- | :--- |
| A page reads the journal or keys | The script can send only the messages in `ALLOWED_FROM_PAGES`. None returns the journal or a key |
| A page presses the button itself | Only real clicks count, and the shadow root is closed |
| A page floods the lookup services | Requests are limited per site in the background |
| A page takes a title off the shelf | Undo works only for a title added in the last minute that has no score |

## Privacy practices

| Practice | Answer |
| :--- | :--- |
| Sells data | No |
| Ads or analytics | No |
| Remote code | No. Everything runs from the package; replies from services are data |
| Encryption at rest | Keys and the Google token only, with the unlocking key in the same profile. The journal and the copy in Drive are not encrypted by Subsume |
| Records browsing | No |
| Contact | harshabalakrishnan@proton.me |

When a permission changes, change this file, `store/LISTING.md`, `docs/PRIVACY.md`, `docs/privacy.html` and the version.
