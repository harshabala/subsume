# Manifest notes for Chrome Web Store review

This document explains permission choices in `manifest.json` so store reviewers (and maintainers) understand why each is required. Do not narrow `content_scripts` matches without a product redesign.

## `key` (stable extension ID)

The public key in the repo `manifest.json` pins the **unpacked development** extension ID to `ehbkfdgpbemaimepgeeflenhbbpgokoj`, which the Drive OAuth redirect URI (`https://ehbkfdgpbemaimepgeeflenhbbpgokoj.chromiumapp.org/`) depends on during development.

The **store package does not contain `key`**: `scripts/package-extension.mjs` strips it, because the Chrome Web Store rejects a new item whose manifest carries `key` and assigns its own ID. The store-installed extension therefore has a different ID and a different redirect URI (`https://<store-id>.chromiumapp.org/`). After the first upload:

1. Copy the item ID from the Developer Dashboard and add `https://<store-id>.chromiumapp.org/` as an authorised redirect URI on the Google Cloud Web OAuth client (keep the dev URI too).
2. Optionally copy the dashboard's public key into `manifest.json` `key` so unpacked builds share the store ID; later uploads then use `SUBSUME_KEEP_KEY=1 npm run package`.

## `identity`

Used for optional Google Drive sync via `chrome.identity.launchWebAuthFlow` and `chrome.identity.getRedirectURL()`. Subsume does not use `getAuthToken` or a manifest `oauth2` block. See `docs/GOOGLE_DRIVE_SETUP.md`.

## `content_scripts` matches (`http://*/*`, `https://*/*`)

Resting on a title on any page offers to add it. Titles are mentioned everywhere, so a fixed list of sites would break the purpose. The script runs at `document_idle` and shows nothing until the pointer rests on a title.

## Everything else

Each permission and host, with what is sent, is in [`PERMISSIONS.md`](./PERMISSIONS.md). `openlibrary.org` covers and other posters load as ordinary images and need no host permission.

`minimum_chrome_version` is 123, for `light-dark()` in the stylesheets.

The version is **0.6.0**, kept the same as `package.json` by `tests/releaseDocs.test.ts`.
