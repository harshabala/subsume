# Subsume design system (machine-readable)

Full design capture for Subsume (`design/full`), built from code (`src/shared/tokens.css`, `src/ui/**`, `src/content/**`). Do not edit `tokens.json` or `motion.json` by hand: change the source, then re-extract.

- `tokens.json`: CSS custom properties in `src/shared/tokens.css` (W3C design-token format) with `:root` values, theme/atmosphere overrides under `$extensions.modes`, and `source: "file:line"`.
- `motion.json`: duration/easing tokens, `@keyframes` in `src/` with steps and source, and `prefers-reduced-motion` blocks.
- `inventory.md`: code-verified checklist of all screens, components, states, flows, and modes with `source: file:line`.
- `component-map.json`: mapping of all 27 `ComponentSet`s (67 variants), 24 `Screen / *` frames (48 Dark + Light), and 7 flows to their OpenPencil node IDs and source files.
- `fig.json`: machine-readable manifest of pages, modes, counts, and regenerate commands.
- `subsume.fig`: 6-page OpenPencil document (`Tokens`, `Motion`, `Components`, `States`, `Screens`, `Flows`).

> `tokens.json` and `motion.json` match the code. `subsume.fig`, `inventory.md`, `component-map.json` and
> `screenshots/` show the interface before the December 2026 rework and need regenerating.

## Coverage Table

| Category | Inventory (`design/inventory.md`) | `.fig` (`design/subsume.fig`) | Coverage | Notes |
|---|---|---|---|---|
| **Screens** | 24 | 24 (48 frames: Dark + Light) | 100% | Every route, popup view, modal/drawer, and content-script overlay |
| **Components** | 27 | 27 (`COMPONENT_SET`s) | 100% | 21 reusable `src/ui/components/**` + 6 core control primitives |
| **States / Variants** | 67 | 67 (`COMPONENT`s, 304 instances) | 100% | Every variant/state rendered as instances on `States` and `Screens` |
| **Flows** | 7 | 7 (`17` connectors) | 100% | All user journeys from onboarding to settings/diagnostics |

## Regenerate

1. Re-extract tokens and motion from code:

    python3 -I design/tools/extract_css_tokens.py . src/shared/tokens.css src

2. Rebuild `Components`, `States`, `Screens`, and `Flows` in `design/subsume.fig`:

    node design/tools/build_full_fig.mjs

3. Export PNGs and run strict lint:

    openpencil lint design/subsume.fig --preset strict
