# 2. Sync brings the cloud copy in before it sends anything

Accepted, 2026-12-22

## Context

Backup to Google Drive was a button. Pressing it wrote over the last copy, so a second computer could erase the
first, and forgetting to press it meant losing everything since. The archive should always be safe without
anyone thinking about it.

## Decision

[`src/background/sync.ts`](../../src/background/sync.ts) runs about half a minute after a change, when the browser
starts, and every three hours. Each run:

1. downloads the copy in Drive and checks it can be read,
2. merges it into this device title by title, the later edit winning,
3. compares the result with what Drive has, and uploads only if they differ.

Taking a title off leaves a dated note that it was removed, so the removal travels too and an older copy does
not bring the title back.

## Consequences

- Two devices can change different titles at the same time and keep both.
- Two devices changing the same title keep the later edit of that title, not a mix of the two.
- A copy that cannot be read stops the sync before anything is written over it.
- Google's sign-in here lasts about an hour. When it cannot be renewed quietly, the shelf says "Sign in again"
  and changes wait on the device until then.
- The file holds the journal unencrypted, in a folder only Subsume can open. Keys are never in it.
