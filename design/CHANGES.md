# Subsume Design Review — Proposed Changes (A4)

> **Scope:** Design review and proposals only (`unslop` 9-pass audit + `impeccable` + `design-motion-principles` + `fixing-accessibility`). No product code was modified.
> **Target:** `design/subsume.fig`, `design/tokens.json`, `design/motion.json`, and `src/ui/` styles.

## Direction (Unslop)

- **Product.** A private, local-first cultural archive and reflection journal for films, series, and books.
- **Character.** Quiet, literary, archival, with scarce red voltage.
- **World.** Cinema Black screening room (`#181818`), screenplay typescript (`Courier Prime`), and archival index cards (`IBM Plex Mono`).
- **Moments.** The physical plaque / hardcover spine artifact and the emotional aura reflection canvas.
- **Signature.** Single Ferrari Rosso (`#da291c`) accent reserved for primary actions and active memory markers.

---

## Top 10 Proposed Changes (Most Important First)

### 1. `--nav-section-fg` — Fix Dark-Mode Navigation Section Label Contrast
- **Token / Component:** `--nav-section-fg` (sidebar & drawer section headers)
- **Old value:** `hsl(240, 8%, 40%)` (~`#5e5e6e`, **2.79:1** on `#181818`; **1.89:1** on `--nav-drawer-bg`)
- **New value:** `#8f8f8f` (`var(--text-meta)`, **5.49:1** on `#181818`; **6.18:1** on `#08080c`)
- **Source:** `design/tokens.json:1334` (`src/shared/tokens.css:165`)
- **Why:** Fails WCAG 2.1 AA 4.5:1 contrast for small text in dark mode (`fixing-accessibility` #7) and introduces a stray blue-grey HSL tint outside the neutral ramp (`unslop` Color).

### 2. `--page-subtitle-fg` — Fix Dark-Mode Page Subtitle Contrast
- **Token / Component:** `--page-subtitle-fg` (page header subtitles on Home, Archive, Search, Stats, Settings)
- **Old value:** `hsl(240, 8%, 46%)` (~`#6e6e7d`, **3.54:1** on `#181818`)
- **New value:** `#969696` (`var(--fg-muted)`, **6.00:1** on `#181818`)
- **Source:** `design/tokens.json:1564` (`src/shared/tokens.css:290`)
- **Why:** Fails WCAG AA 4.5:1 normal-text contrast directly on `--bg-base` (`#181818`) and drifts from the Cinema Black neutral ramp (`fixing-accessibility` #7, `unslop` Color).

### 3. `--info-fg`, `--status-watched-fg`, `--success-fg` — Fix Semantic Status Contrast
- **Token / Component:** `--info-fg`, `--status-watched-fg`, `--success-fg` (status badges, inline notices, library status pills)
- **Old value:** Light `--info-fg: #4c98b9` (**3.02:1**), light `--status-watched-fg: #16a34a` (**3.08:1**), `--success-fg: #03904a` (**3.85:1** light / **4.31:1** dark)
- **New value:** Light `--info-fg: #1d6f91` (**5.25:1**), light `--status-watched-fg: #15803d` (**4.68:1**), `--success-fg: #04783e` light (**5.21:1**) / `#22c55e` dark (**7.79:1**)
- **Source:** `design/tokens.json:1067` (`src/shared/tokens.css:237`), `design/tokens.json:2269` (`src/shared/tokens.css:246`), `design/tokens.json:2341` (`src/shared/tokens.css:226`)
- **Why:** Semantic status and info labels fail WCAG AA 4.5:1 text contrast on `#f7f7f7` light surfaces (and `--success-fg` on `#181818` dark surfaces).

### 4. `--fg-subtle` — Raise Subtle Text Contrast on Elevated & Overlay Surfaces
- **Token / Component:** `--fg-subtle` (secondary captions, metadata, muted controls)
- **Old value:** `#8a8a8a` (**3.82:1** on `--bg-overlay: #303030`, **4.39:1** on `--bg-elevated: #242424`)
- **New value:** `#9a9a9a` (**4.69:1** on `#303030`, **5.52:1** on `#242424`)
- **Source:** `design/tokens.json:832` (`src/shared/tokens.css:16`)
- **Why:** Subtle text placed inside elevated cards (`#242424`) and overlays (`#303030`) falls below 4.5:1 WCAG AA contrast (`fixing-accessibility` #7).

### 5. `--font-size-xs` — Raise Minimum Type Floor from `11px` to `12px`
- **Token / Component:** `--font-size-xs` (metadata, status labels, reduced-motion & badge captions)
- **Old value:** `11px`
- **New value:** `12px`
- **Source:** `design/tokens.json:911` (`src/shared/tokens.css:131`)
- **Why:** `openpencil lint --preset strict` (`min-text-size`) and `unslop` Layout/Type flag `< 12px` copy as below the minimum readable floor, particularly for monospace (`IBM Plex Mono`).

### 6. `--ambient-glow-cool` & `--ambient-glow-warm` — Remove Ambient Color Washes
- **Token / Component:** `--ambient-glow-cool`, `--ambient-glow-warm` (background radial washes)
- **Old value:** `--ambient-glow-cool: hsla(240, 60%, 30%, 0.18)`, `--ambient-glow-warm: rgba(218, 41, 28, 0.10)`
- **New value:** `transparent` (depth carried by surface steps and `--border-hero` hairlines)
- **Source:** `design/tokens.json:61` (`src/shared/tokens.css:271`), `design/tokens.json:71` (`src/shared/tokens.css:272`)
- **Why:** `unslop` Color bans radial color washes and ambient blobs behind app surfaces; keeping Cinema Black flat lets poster artwork and plaques carry the color.

### 7. `--gradient-accent` — Replace Multi-Stop Accent Gradient with Solid Rosso
- **Token / Component:** `--gradient-accent` (accent buttons, highlights)
- **Old value:** `linear-gradient(to right, #da291c 0%, #9d2211 100%)`
- **New value:** `#da291c` (`var(--primary)`)
- **Source:** `design/tokens.json:985` (`src/shared/tokens.css:111`)
- **Why:** `unslop` Color bans hue/tone gradients on chrome controls; solid `#da291c` with `#ffffff` text maintains uniform **4.87:1** contrast across the entire button width.

### 8. `home-digest-enter` — Replace `filter: blur(8px)` Animation with Transform + Opacity
- **Token / Component:** `@keyframes home-digest-enter` (Home Discovery Digest entrance)
- **Old value:** `from { opacity: 0; filter: blur(8px); } to { opacity: 1; filter: blur(0); }`
- **New value:** `from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); }` (`220ms var(--ease-out)`)
- **Source:** `design/motion.json:78` (`src/ui/styles/discovery-layout.css:539`)
- **Why:** `unslop` Motion and `design-motion-principles` flag `filter: blur()` animations as non-composited GPU bottlenecks that stutter on lower-power devices; `opacity` + `translateY` matches `modal-enter` and `discoveryFeedIn`.

### 9. `poetic-pulse` & `subsume-pulse` — Remove Infinite Looping Pulse on Non-Live UI
- **Token / Component:** `@keyframes poetic-pulse`, `@keyframes subsume-pulse`
- **Old value:** `poetic-pulse` (`1.8s infinite` scale/opacity loop) and `subsume-pulse` (`1.5s infinite` opacity loop)
- **New value:** Static resting state (or one-shot `220ms var(--ease-out)` opacity transition on state change; keep infinite motion strictly for active loading spinners/skeletons)
- **Source:** `design/motion.json:168` (`src/ui/styles/poetic-sanctuary.css:136`), `design/motion.json:260` (`src/ui/styles/recommendations.css:1`)
- **Why:** `unslop` Motion and `design-motion-principles` (Emil Kowalski) ban looping `pulse` animations on non-live decorative elements.

### 10. `--transition-base` — Unify Transition Easing onto `--ease-out`
- **Token / Component:** `--transition-base` (base hover/state transitions)
- **Old value:** `var(--duration-normal) ease`
- **New value:** `var(--duration-normal) var(--ease-out)` (`220ms cubic-bezier(0.16, 1, 0.3, 1)`)
- **Source:** `design/tokens.json:2468` (`src/shared/tokens.css:78`)
- **Why:** `unslop` Motion requires one consistent easing curve across the interface rather than mixing generic CSS `ease` with `--ease-out`.
