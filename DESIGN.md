# Subsume design system

This describes what ships. The values live in [`src/shared/tokens.css`](./src/shared/tokens.css), and
`npm run check:design` fails when a stylesheet goes around them. If this page and the tokens
disagree, the tokens are right.

## The idea

Subsume is a private place for what a film or a book left with you. The posters and your own words
are the loudest things on every screen. Everything else is quiet, dark and typed.

**Rosso is the tally light**, the small red lamp on a film camera that is on while it is recording. It
marks two things: where you are, and the one thing to do next. If a screen has two red buttons, one of
them is wrong.

## Principles

1. **The owner's words come first.** Their writing is set larger than the facts about a title.
2. **One accent, and it means something.** Red is never text, decoration, or an error.
3. **Weight is not hierarchy.** Size, ink and space are. There are two weights.
4. **Say it plainly.** Buttons name what they do. No uppercase, no letter-spaced labels, no kickers.
5. **State is never colour alone.** Every state has a word next to it.
6. **Motion explains.** It shows where something came from, or it does not happen.

## Colour

One ink ramp, written once per colour with `light-dark()`. The theme only sets `color-scheme`.

| Token | Use |
|---|---|
| `--bg`, `--bg-2`, `--bg-3`, `--bg-4` | Page, raised, field, pressed or chosen |
| `--hair`, `--hair-2` | Rules, and borders you can act on |
| `--ink`, `--ink-2`, `--ink-3` | Text, supporting text, facts. All pass 4.5:1 |
| `--accent`, `--accent-2`, `--on-accent` | The tally light and the primary action, its hover, its label |
| `--ok`, `--warn`, `--danger` | State, always with a word. Danger is orange so it is not mistaken for Rosso |
| `--color-awe`, `-melancholy`, `-tension`, `-warmth` | The four moods. They are data, so nothing else may use them |

Themes are **Cinema Black**, **White Canvas** and **System**. An atmosphere (`data-atmosphere`) tints the
ramp and changes the lamp, and touches nothing else.

## Type

| Face | Weight | Use |
|---|---|---|
| Courier Prime | 400 | Headings, titles, and the owner's own words |
| IBM Plex Mono | 400, 500 | Everything else. 500 is for labels, buttons and names |

Eight sizes, `--fs-xs` (12px) to `--fs-4xl` (44px). Nothing is smaller than 12px. Italic means the title
of a work or something the owner wrote. The faces are bundled; nothing is fetched.

## Space and shape

Space runs `--spacing-xs` (4px) to `--spacing-4xl` (64px). Controls are `--control-h` (40px) tall. Corners
are 4px for controls and 8px for posters and windows. Depth comes from the ramp and a hairline; only
things that float have a shadow.

## Motion

| Token | Use |
|---|---|
| `--t-press` 120ms | Press, `scale(0.97)` |
| `--t-hover` 160ms | Hover and focus colour |
| `--t-move` 220ms | Something changing place or leaving |
| `--t-enter` 280ms | Something arriving |

Enter with `--ease-out`, travel with `--ease-in-out`, and leave faster than you arrived. Hover effects sit
behind `@media (hover: hover)`. With reduced motion, movement goes and short fades stay.

## Components

| Component | Rule |
|---|---|
| `.btn` | One `.btn--primary` per screen. `.btn--text` for quiet actions, `.btn--danger` only for deleting |
| `ConfirmButton` | Anything that cannot be undone asks again in place |
| `MediaCard` | Every title in every grid. Pages add to it with `details` and `children` |
| `FilterTabs` | `segmented` for a short fixed set, `chips` when it may wrap. One tab stop, arrow keys move |
| `Dialog` | Native `<dialog>`: focus, Escape and the inert background come from the browser |
| `EmptyState` | What is missing, why, and what to do about it |
| `PageHeader` | A title and at most one sentence |

Page overlays (hover card, dock, plaques) live in closed shadow roots and use the same tokens through
[`src/shared/shadowTokens.ts`](./src/shared/shadowTokens.ts). They are always Cinema Black, whatever the theme, so
they read as Subsume and never as part of someone else's page.

## What the check enforces

[`scripts/check-design.mjs`](./scripts/check-design.mjs) runs in CI. It rejects raw colours, sizes, weights,
radii, durations and curves outside `tokens.css`, uppercase text, unknown tokens, and tokens nobody uses.

## Retired

Gold and the `gold` class names, bold and semibold, uppercase labels, glass, grain and glow, hardcover
spines, the settings drawer, and the 249-token file they needed.
