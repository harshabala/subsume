# Google Drive sync (Web OAuth + launchWebAuthFlow)

Subsume signs in with **`chrome.identity.launchWebAuthFlow`** and the OAuth 2.0 implicit grant. Works in **Chrome, Brave, Edge, Vivaldi**, and other Chromium browsers.

The OAuth **client_id** lives in `src/shared/googleDriveOAuth.ts` (Web application client, no secret).

## Google Cloud setup

1. **Google Drive API** enabled on your project.
2. **Data access** scopes:
   - `https://www.googleapis.com/auth/drive.appdata`
   - `https://www.googleapis.com/auth/userinfo.email` (to show which account it is connected to)
3. **Credentials → OAuth client → Web application**
   - **Authorized redirect URI** (exact):

     `https://ehbkfdgpbemaimepgeeflenhbbpgokoj.chromiumapp.org/`

   - After the first Chrome Web Store upload, also add the store item's redirect URI:
     `https://<store-item-id>.chromiumapp.org/` (the store package strips `key`, so the store ID differs from the dev ID; see `store/MANIFEST_NOTES.md`).

4. OAuth consent screen: add yourself as a **test user** if the app is in Testing.

## Build & load

```bash
npm run build
```

Load **`dist/`** from `chrome://extensions`. After code changes, remove + reload for a clean service worker.

## Troubleshooting

| Symptom | Fix |
|--------|-----|
| `bad request` / `invalid_request` | OAuth client must be **Web application** (not Chrome extension type). Enable implicit grant if your project still allows it, or add yourself as a **test user** on the consent screen. Redirect URI must be exactly `https://ehbkfdgpbemaimepgeeflenhbbpgokoj.chromiumapp.org/` (stable ID from manifest `key`). In a fork, run `chrome.identity.getRedirectURL()` in the background console to see yours. |
| Sign-in tab closes with no connection | User cancelled, or wrong client_id / redirect URI |
| No email after connect | Add `userinfo.email` scope on consent screen |

We do **not** use `chrome.identity.getAuthToken()` or a manifest `oauth2` block.