# 1. One contract for messages, one door to stored data

Accepted, 2026-12-22

## Context

Pages and the background talk through `chrome.runtime` messages. Each call named its own request and
response types, so the two sides could disagree and still compile. The Creators page did: it looked
for an API key in a reply that has keys removed.

`storage.ts` was 1,589 lines. Titles, archive entries and people are each stored twice, in the original
stores and in the multi-medium catalogue, and five places wrote the second copy in five ways. Restoring a
backup used the one that overwrites, which lost a book's authors, series, preferred edition and current
reading.

## Decision

**[`src/shared/contract.ts`](../../src/shared/contract.ts) says what every message carries and returns.**
`sendMessage` takes its types from the message, and the background must have a handler for every one or it
does not compile. `sendMessage` rejects on failure, so callers never check `success`.

**[`src/background/storage.ts`](../../src/background/storage.ts) is the only way in to IndexedDB.** Behind it,
[`src/background/db/`](../../src/background/db) has one file per concern:

| File | Holds |
|---|---|
| `schema.ts` | Stores, indexes, and the upgrade from every past version |
| `connection.ts` | Opening the database, the v4 copy, and `write()`, which is one transaction |
| `mirror.ts` | The only code that writes both copies of a title, entry or person |
| `media`, `library`, `people`, `catalog`, `alerts`, `preferences` | Reads and writes for each |
| `backup.ts`, `seed.ts` | Export and restore, and the demo archive |
| `validate.ts` | What a row must look like to be let in |

## Consequences

- A new message is three steps, and the compiler asks for the last two: `MessageType`, the contract, the handler.
- A write that touches two stores either happens or does not. Removing a title removes its reflections too.
- The contract is checked when we build, not when we run. Handlers that content scripts can reach still
  validate what they are sent.
- No database version change, and nothing stored is rewritten.
- The two copies remain. Dropping the original stores would need a migration, and is a separate decision.
