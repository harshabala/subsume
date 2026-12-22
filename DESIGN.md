# Subsume design system

This describes what ships. The values live in [`src/shared/tokens.css`](./src/shared/tokens.css), and
`npm run check:design` fails when a stylesheet goes around them. If this page and the tokens
disagree, the tokens are right.

## The idea

A dark room, a row of posters, and what you thought of each one. Turn a poster over and the back is
paper: that is where you write.

The posters are the only colour. **Rosso is the tally light**, the small red lamp on a film camera that is
on while it is recording. It marks where you are, your own score, and the one thing to do next.

## One screen

There are no pages to learn. There is the shelf, and things that open out of it.

| Place | What it is | How it opens |
|---|---|---|
| **The shelf** | One line of covers: **Seen**, then **Next**, then **New** | It is always there |
| **The two rooms** | **Screen** has films and series as posters. **Books** has books standing on a shelf, spines out | The posters turn edge on and come round as books. The up and down arrow keys do it too |
| **A title** | The poster, and everything worth knowing beside it | The cover on the shelf flies to its place |
| **The back** | Your score, what worked, what did not, and your words | The poster turns over. A book opens at its left edge |
| **The tray** | Search and add, or settings | It grows out of the button that opened it. Opening the other one changes the same tray |
| **The button on a web page** | Add this title | It appears beside a title you rest on |

The shelf says nothing about itself. Where it is saved and which titles are samples live in settings. The one
exception is saving that has stopped, which shows beside search until it is fixed.

Seen is behind you, Next is where you start, New is ahead. The left and right arrow keys, the wheel, a
drag and the ruler all walk the same line.

**Finding one thing.** The shelf can also stand in order: **A to Z** and **Year** first, then Director or Author, and Score.
Seen and Next become one run, and the ruler's ticks become letters, decades or scores. Press one to go there, or drag
through them with the place shown large over the covers. Typing a letter does it from anywhere, and typing more
narrows it. The cover in front stays in front while the rest move round it. Picking Seen, Next or New brings the
first order back.

**A spine** is the strip along the left edge of the book's own cover, carried on round the corner under a scrim. Its
thickness is the page count. There is no second set of artwork to find or fail to load.

**Where to watch or read** sits high on every title. It says only what is known: a service is "Watch on" when a source
has checked the owner's country, and "Try" when all that is known is that it has a page for the title. There is always
one link that answers for the owner's country. Nothing is sent anywhere until a link is pressed.

## Principles

1. **The posters and the owner's words come first.** Everything else is quiet.
2. **One accent, and it means something.** Red is never text, decoration, or an error.
3. **Everything comes from somewhere and goes back there.** Nothing fades in from nowhere.
4. **Never lock the hand out.** Any movement can be caught, turned round or cut short.
5. **Undo, not "are you sure".** Taking a title off happens at once, with a way back.
6. **Weight is not hierarchy.** Size, ink and space are. There are two weights.
7. **State is never colour alone.** Every state has a word next to it.

## Motion

Things you can touch run on springs ([`spring.ts`](./src/ui/motion/spring.ts)). A spring has no duration: it
starts from wherever the thing is now, at whatever speed it is going, so a new instruction bends the
movement and never restarts it.

- **Press:** controls answer when the pointer goes down, not when it comes up, then spring back.
- **Drag:** the shelf stays under the hand. Let go and it travels as far as the throw would carry it,
  then settles on a cover. Past either end it resists.
- **Bounce** is earned. Only something thrown or let go of overshoots.
- **In and out are the same path.** A title returns to the place on the shelf it came from. The tray goes back into
  its button.
- **The same thing is the same thing.** A title, its facts and its scores travel from under the shelf to their places
  beside the poster, and back. Mark both ends with one `data-morph` name and [`morph.ts`](./src/ui/motion/morph.ts)
  carries it, on the same spring as the poster. A row in settings becomes the heading of its page the same way.
- **Words that change, change in place.** A button that becomes "One moment" does not jump.
- **Keys are quick.** A tray opened from the keyboard is simply there, and arrow keys move the shelf faster than a click.
- **Reduced motion** goes straight to the end, with a short fade in place of the journey.

CSS handles the rest: `--t-press` 120ms, `--t-hover` 160ms, `--t-move` 220ms, `--t-enter` 280ms, and `--spring` over
`--t-spring` 480ms, which is the same physics sampled. Hover effects sit behind `@media (hover: hover)`.

Only `transform`, `opacity` and the dimming of a picture may change while something moves. The browser check
fails if a typical frame of scrolling takes longer than 34ms.

## Colour

One ink ramp, written once per colour with `light-dark()`. The theme only sets `color-scheme`.

| Token | Use |
|---|---|
| `--bg`, `--bg-2`, `--bg-3`, `--bg-4` | Room, raised, field, pressed or chosen |
| `--hair`, `--hair-2` | Rules, and borders you can act on |
| `--ink`, `--ink-2`, `--ink-3` | Text, supporting text, facts. All pass 4.5:1 |
| `--accent`, `--accent-2`, `--on-accent` | The tally light and the primary action, its hover, its label |
| `--paper`, `--paper-2` | The back of a poster. Warm and light, whatever the room |
| `--warn`, `--danger` | State, always with a word. Danger is orange so it is not mistaken for Rosso |

The room is **Lights off**, **Lights on**, or the same as the computer. Titles, scores and feelings have no
colours of their own.

## Type

| Face | Weight | Use |
|---|---|---|
| Courier Prime | 400 | Headings, titles, and the owner's own words |
| IBM Plex Mono | 400, 500 | Everything else. 500 is for labels, buttons and names |

Eight sizes, `--fs-xs` (12px) to `--fs-4xl` (44px). Nothing is smaller than 12px. The faces are bundled;
nothing is fetched.

## Icons

[Phosphor](https://phosphoricons.com), and only Phosphor. Regular above 16px, Bold at 16px and below, so both look the
same weight. To add one, put its name in [`scripts/phosphor.mjs`](./scripts/phosphor.mjs) and run `npm run icons`. A test
fails if an icon is drawn any other way. When an icon becomes another one, the old one shrinks away as the new one
grows in.

## Space and shape

Space runs `--spacing-xs` (4px) to `--spacing-4xl` (64px). Controls are `--control-h` (40px) tall. Corners are 5px
for covers, 10px for fields, 18px for things that float, and round for buttons. Only things that float
have a shadow.

## Voice

The person at the ticket window who has seen everything twice: short, dry, on your side. See
[`docs/CINEMA_VOICE.md`](./docs/CINEMA_VOICE.md).

## On someone else's page

The add button lives in a closed shadow root and uses the same tokens through
[`shadowTokens.ts`](./src/shared/shadowTokens.ts). It is always dark, so it reads as Subsume and never as part of the
page. It ignores clicks that the page makes up.

## What the check enforces

[`scripts/check-design.mjs`](./scripts/check-design.mjs) runs in CI. It rejects raw colours, sizes, weights, radii,
durations and curves outside `tokens.css`, uppercase text, unknown tokens, and tokens or classes nobody uses.

## Retired

The nine pages and their navigation, the four mood colours and atmospheres, the capture canvas, plaques, hover
cards and reflection dock on web pages, the creators, alerts and digest screens, confirmation windows,
gold, glass, grain and glow.
