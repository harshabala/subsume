# Icons, motion and polish, 22 December 2026

Three reviews of the 0.4.0 app: a design critique of every screen, a motion audit (production polish first, restraint
for anything done often), and a search for places that should move and do not.

## Fixed

| Found | Now |
|---|---|
| Icons were drawn by hand | Phosphor everywhere, checked by a test |
| Icon buttons sat about 6px off centre: a padding rule beat the icon-button rule | Centred |
| The Undo message covered the ruler | It sits above it |
| The room switch had dead space on its right | Its choices fill the width |
| Search results were cut off at a hard edge | They fade out |
| An open title had two controls that turn the poster over | One, on the poster |
| "Seen it", the main action, came second | It comes first |
| Bounce when a tray was opened from the keyboard, and slow arrow keys | The tray is simply there; arrows are about 40% quicker |
| Lights on and off was a hard flash | A short fade |
| Late credits and scores, key buttons and Undo on web pages blinked into place | They fade in |
| The covers snapped back when a popup search was cleared | They fade in |
| Titles and trays blinked in with reduced motion on | A short fade, nothing travels |
| The web page button grew from 60% of its size | From 88% |

## Looked at and left alone

- **Ruler ticks and scores:** you are reading them, so they move only when you move them.
- **Hovering a cover:** too frequent for more than the light that already crosses it.
- **A message replacing another:** rare, and the words matter more than how they arrive.
- **Celebrating a finished entry:** the poster turning over is already that moment.
