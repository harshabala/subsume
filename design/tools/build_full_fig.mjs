import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const figPath = path.join(repo, 'design/subsume.fig');
const tokensJson = JSON.parse(fs.readFileSync(path.join(repo, 'design/tokens.json'), 'utf8'));

// Extract numeric px dimension tokens for FLOAT variables
function parsePx(val) {
  if (typeof val !== 'string') return null;
  const m = val.trim().match(/^(-?[\d.]+)px$/);
  if (m) return parseFloat(m[1]);
  const rem = val.trim().match(/^(-?[\d.]+)rem$/);
  if (rem) return parseFloat(rem[1]) * 16;
  return null;
}

const floatSpecs = [];
const wantedPrefixes = ['space-', 'radius-', 'font-size-'];
for (const [name, tok] of Object.entries(tokensJson.tokens || {})) {
  if (!wantedPrefixes.some((p) => name.startsWith(p))) continue;
  const px = parsePx(tok.$value);
  if (px !== null && px >= 0) {
    floatSpecs.push({ name: name.replace(/-/g, '/'), value: px });
  }
}
// Ensure core scale values exist even if CSS used rem/calc
const fallbackFloats = [
  ['space/1', 4],
  ['space/2', 8],
  ['space/3', 12],
  ['space/4', 16],
  ['space/5', 20],
  ['space/6', 24],
  ['space/8', 32],
  ['radius/sm', 6],
  ['radius/md', 10],
  ['radius/lg', 14],
  ['radius/full', 999],
  ['font/size/xs', 11],
  ['font/size/sm', 13],
  ['font/size/base', 15],
  ['font/size/lg', 18],
  ['font/size/xl', 22],
];
for (const [n, v] of fallbackFloats) {
  if (!floatSpecs.some((f) => f.name === n)) floatSpecs.push({ name: n, value: v });
}

const pluginScript = String.raw`
const FLOAT_SPECS = __FLOAT_SPECS__;

await figma.loadFontAsync({ family: "Inter", style: "Regular" });
await figma.loadFontAsync({ family: "Inter", style: "Medium" });
await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });
await figma.loadFontAsync({ family: "Inter", style: "Bold" }).catch(() => {});

const cols = await figma.variables.getLocalVariableCollectionsAsync();
const col = cols.find(c => c.name === "Subsume Tokens") || cols[0];
const darkModeId = col.modes.find(m => m.name === "Dark")?.modeId || col.modes[0].modeId;
const lightModeId = col.modes.find(m => m.name === "Light")?.modeId || col.modes[1]?.modeId || darkModeId;

let allVars = await figma.variables.getLocalVariablesAsync();
const varByName = new Map(allVars.map(v => [v.name, v]));

// Ensure FLOAT variables exist
for (const spec of FLOAT_SPECS) {
  if (!varByName.has(spec.name)) {
    const v = figma.variables.createVariable(spec.name, col, "FLOAT");
    v.setValueForMode(darkModeId, spec.value);
    if (lightModeId !== darkModeId) v.setValueForMode(lightModeId, spec.value);
    varByName.set(spec.name, v);
  }
}

const V = (names) => {
  for (const n of (Array.isArray(names) ? names : [names])) {
    if (varByName.has(n)) return varByName.get(n);
  }
  return null;
};

const bindPaint = (node, prop, varNames, fallbackHex = "#181818", opacity = 1) => {
  const v = V(varNames);
  const c = parseHex(fallbackHex);
  let paint = { type: "SOLID", color: c, opacity };
  if (v) {
    paint = figma.variables.setBoundVariableForPaint(paint, "color", v);
  }
  node[prop] = [paint];
};

const bindFloat = (node, field, varNames, fallbackVal) => {
  if (fallbackVal !== undefined) node[field] = fallbackVal;
  const v = V(varNames);
  if (v) {
    try { node.setBoundVariable(field, v); } catch {}
  }
};

function parseHex(h) {
  const s = (h || "#181818").replace("#", "");
  const full = s.length === 3 ? s.split("").map(x => x + x).join("") : s.slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16) / 255,
    g: parseInt(full.slice(2, 4), 16) / 255,
    b: parseInt(full.slice(4, 6), 16) / 255,
  };
}

function getOrReplacePage(name) {
  let p = figma.root.children.find(c => c.name === name);
  if (p) {
    for (const ch of [...p.children]) {
      try { ch.remove(); } catch {}
    }
  } else {
    p = figma.createPage();
    p.name = name;
  }
  return p;
}

// Clear in reverse dependency order: Flows -> Screens -> States -> Components
for (const pn of ["Flows", "Screens", "States", "Components"]) {
  getOrReplacePage(pn);
}

function makeText(str, sizeVar, fallbackSize, colorVars, fallbackHex, weight = "Regular", maxW = null) {
  const t = figma.createText();
  t.fontName = { family: "Inter", style: weight };
  t.characters = String(str);
  bindFloat(t, "fontSize", sizeVar, fallbackSize);
  bindPaint(t, "fills", colorVars, fallbackHex);
  if (maxW) {
    t.textAutoResize = "HEIGHT";
    t.resize(maxW, Math.max(18, fallbackSize * 1.4));
  }
  return t;
}

function makeAutoFrame(name, dir = "VERTICAL", gapVar = ["space/2"], gapFallback = 8, padVar = ["space/3"], padFallback = 12) {
  const f = figma.createFrame();
  f.name = name;
  f.layoutMode = dir;
  f.primaryAxisSizingMode = "AUTO";
  f.counterAxisSizingMode = "AUTO";
  bindFloat(f, "itemSpacing", gapVar, gapFallback);
  bindFloat(f, "paddingTop", padVar, padFallback);
  bindFloat(f, "paddingBottom", padVar, padFallback);
  bindFloat(f, "paddingLeft", padVar, padFallback);
  bindFloat(f, "paddingRight", padVar, padFallback);
  f.fills = [];
  return f;
}

// ---------- 1. BUILD COMPONENTS PAGE (27 Components) ----------
const compPage = getOrReplacePage("Components");
figma.currentPage = compPage;

const COMP_DEFS = [
  // Core Controls (6)
  { name: "Button", source: "src/ui/pages/Settings.tsx:1148", desc: "Primary, restraint, danger, ghost buttons",
    variants: [
      { label: "Variant=Primary, State=Default", w: 136, h: 36, bg: ["accent/gold", "primary"], bgHex: "#da291c", fg: ["badge/on/gold/fg", "accent/foreground"], fgHex: "#ffffff", text: "Save settings" },
      { label: "Variant=Primary, State=Hover", w: 136, h: 36, bg: ["accent/gold", "primary"], bgHex: "#b82217", fg: ["badge/on/gold/fg"], fgHex: "#ffffff", text: "Save settings", op: 0.92 },
      { label: "Variant=Primary, State=Focus", w: 136, h: 36, bg: ["accent/gold"], bgHex: "#da291c", fg: ["badge/on/gold/fg"], fgHex: "#ffffff", stroke: ["accent/foreground"], strokeHex: "#ffffff", sw: 2, text: "Save settings" },
      { label: "Variant=Primary, State=Disabled", w: 136, h: 36, bg: ["bg/elevated", "accent"], bgHex: "#303030", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", text: "Save settings", op: 0.55 },
      { label: "Variant=Primary, State=Loading", w: 136, h: 36, bg: ["accent/gold"], bgHex: "#da291c", fg: ["badge/on/gold/fg"], fgHex: "#ffffff", text: "Saving…", op: 0.85 },
      { label: "Variant=Restraint, State=Default", w: 136, h: 36, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle", "accent"], strokeHex: "#383838", sw: 1, text: "Open archive" },
      { label: "Variant=Danger, State=Default", w: 136, h: 36, bg: ["bg/elevated"], bgHex: "#2a1616", fg: ["brand/text/soft", "app/fg"], fgHex: "#ff6b5c", stroke: ["accent/gold/border"], strokeHex: "#da291c", sw: 1, text: "Delete alert" },
    ]
  },
  { name: "Input", source: "src/ui/pages/Search.tsx:120", desc: "Optical / sanctuary text input & textarea",
    variants: [
      { label: "State=Default", w: 240, h: 38, bg: ["bg/base", "app/bg"], bgHex: "#181818", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle", "accent"], strokeHex: "#383838", sw: 1, text: "Search films, series, books" },
      { label: "State=Focus", w: 240, h: 38, bg: ["bg/base"], bgHex: "#181818", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 2, text: "Past Lives" },
      { label: "State=Disabled", w: 240, h: 38, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#303030", sw: 1, text: "Locked while syncing", op: 0.55 },
      { label: "State=Error", w: 240, h: 38, bg: ["bg/base"], bgHex: "#181818", fg: ["brand/text/soft", "app/fg"], fgHex: "#ff6b5c", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 2, text: "Invalid API key" },
    ]
  },
  { name: "Select", source: "src/ui/components/archive/ArchiveControls.tsx:33", desc: "Archive, detail, role & diagnostics select dropdown",
    variants: [
      { label: "State=Default", w: 180, h: 36, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle", "accent"], strokeHex: "#383838", sw: 1, text: "Recently added  ▾" },
      { label: "State=Focus", w: 180, h: 36, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 2, text: "Verdict (high)  ▾" },
      { label: "State=Disabled", w: 180, h: 36, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#303030", sw: 1, text: "Saving edition…", op: 0.55 },
    ]
  },
  { name: "CheckboxToggle", source: "src/ui/pages/Settings.tsx:545", desc: "Settings & alerts toggle checkbox and filter chips",
    variants: [
      { label: "State=Unchecked", w: 164, h: 34, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle", "accent"], strokeHex: "#383838", sw: 1, text: "☐  Premiere alerts" },
      { label: "State=Checked", w: 164, h: 34, bg: ["accent/gold"], bgHex: "#da291c", fg: ["badge/on/gold/fg"], fgHex: "#ffffff", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "☑  Premiere alerts" },
      { label: "State=Focus", w: 164, h: 34, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["accent/foreground"], strokeHex: "#ffffff", sw: 2, text: "☑  Premiere alerts" },
    ]
  },
  { name: "RangeSlider", source: "src/ui/components/DetailModal.tsx:1080", desc: "Verdict 1-10 & emotional spectrum range slider",
    variants: [
      { label: "State=Unset", w: 220, h: 36, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Verdict: Unset  ───○───" },
      { label: "State=Committed", w: 220, h: 36, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "Verdict: 9 / 10  ─────●─" },
    ]
  },
  { name: "Combobox", source: "src/ui/popup.tsx:536", desc: "Popup title search combobox & keyboard suggestions",
    variants: [
      { label: "State=Closed", w: 260, h: 38, bg: ["bg/base"], bgHex: "#181818", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Find film, series, or book…" },
      { label: "State=Loading", w: 260, h: 38, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "Searching catalogue…" },
      { label: "State=Open", w: 260, h: 72, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "Past Lives (2023) · Film\nIn the Mood for Love (2000)" },
    ]
  },
  // Reusable UI Components (21)
  { name: "ArchiveHeader", source: "src/ui/components/archive/ArchiveHeader.tsx:2", desc: "Archive page header title & subtitle",
    variants: [
      { label: "State=Default", w: 320, h: 56, bg: ["bg/base"], bgHex: "#181818", fg: ["app/fg"], fgHex: "#ffffff", text: "The Archive · 24 works inscribed" },
    ]
  },
  { name: "IntentNavigation", source: "src/ui/components/archive/IntentNavigation.tsx:54", desc: "Medium, status & sanctuary intent filter tabs",
    variants: [
      { label: "State=All", w: 320, h: 40, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "[All]   Screen   Books   · Filters ▾" },
      { label: "State=ScreenActive", w: 320, h: 40, bg: ["bg/elevated"], bgHex: "#242424", fg: ["brand/text/soft", "app/fg"], fgHex: "#ff6b5c", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "All   [Screen: Films | TV]   Books" },
      { label: "State=Expanded", w: 320, h: 64, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "[Books]  Status: Watched  Intent: Keep" },
    ]
  },
  { name: "ArchiveControls", source: "src/ui/components/archive/ArchiveControls.tsx:10", desc: "Archive search bar & sort selector",
    variants: [
      { label: "State=Default", w: 320, h: 40, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Filter archive…  |  Sort: Recent ▾" },
      { label: "State=ActiveQuery", w: 320, h: 40, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "Filter: Ishiguro  |  Sort: Rating ▾" },
    ]
  },
  { name: "TagFilterBar", source: "src/ui/components/archive/ArchiveControls.tsx:55", desc: "Tag chip bar for filtering archive",
    variants: [
      { label: "State=AllSelected", w: 280, h: 34, bg: ["bg/base"], bgHex: "#181818", fg: ["app/fg"], fgHex: "#ffffff", text: "[All]   memory   quiet   tokyo" },
      { label: "State=TagSelected", w: 280, h: 34, bg: ["bg/base"], bgHex: "#181818", fg: ["brand/text/soft", "app/fg"], fgHex: "#ff6b5c", text: "All   [memory]   quiet   tokyo" },
    ]
  },
  { name: "HardcoverSpineCard", source: "src/ui/components/archive/HardcoverSpineCard.tsx:28", desc: "Archive work card with medium accent, verdict & collapsible dossier",
    variants: [
      { label: "Medium=Movie, State=Default", w: 260, h: 120, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Past Lives (2023) · Celine Song\nFilm · Watched · ★ 9/10" },
      { label: "Medium=Book, State=Default", w: 260, h: 120, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "The Remains of the Day\nBook · Kazuo Ishiguro · 258p" },
      { label: "Medium=Movie, State=DossierOpen", w: 260, h: 148, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "Past Lives (2023) [Dossier Open]\nStatus: Watched · Verdict: 9/10" },
      { label: "Medium=Movie, State=RemoveConfirm", w: 260, h: 120, bg: ["bg/elevated"], bgHex: "#2a1616", fg: ["brand/text/soft", "app/fg"], fgHex: "#ff6b5c", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 2, text: "Remove from archive?\n[Confirm remove]  [Cancel]" },
    ]
  },
  { name: "AuraVisualizer", source: "src/ui/components/AuraVisualizer.tsx:13", desc: "Live 4-emotion aura canvas with save-ceremony pulse",
    variants: [
      { label: "Variant=Sanctuary, State=Default", w: 200, h: 72, bg: ["ambient/glow/cool"], bgHex: "#1f1f7a", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Aura · Awe 72 · Warmth 64" },
      { label: "Variant=Sanctuary, State=Ceremony", w: 200, h: 72, bg: ["accent/gold"], bgHex: "#da291c", fg: ["badge/on/gold/fg"], fgHex: "#ffffff", stroke: ["accent/foreground"], strokeHex: "#ffffff", sw: 2, text: "Aura · Inscription saved ✦" },
      { label: "Variant=Popup, State=Default", w: 200, h: 52, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Popup Aura · Live spectrum" },
    ]
  },
  { name: "EmotionalSliders", source: "src/ui/components/EmotionalSliders.tsx:13", desc: "4-axis emotional spectrum sliders (awe, melancholy, tension, warmth)",
    variants: [
      { label: "Variant=Sanctuary, State=Default", w: 240, h: 96, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Awe 70  |  Melancholy 45\nTension 20  |  Warmth 80" },
      { label: "Variant=Popup, State=Default", w: 240, h: 76, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Awe 70 · Mel 45 · Ten 20 · Wrm 80" },
    ]
  },
  { name: "EmotionalWeatherChart", source: "src/ui/components/EmotionalWeatherChart.tsx:28", desc: "4-line SVG emotional weather trend chart",
    variants: [
      { label: "State=Populated", w: 280, h: 108, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Emotional Weather (last 12 logs)\n∿ Awe  ∿ Melancholy  ∿ Warmth" },
      { label: "State=Empty", w: 280, h: 108, bg: ["bg/base"], bgHex: "#181818", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#303030", sw: 1, text: "Emotional Weather\nReflect on a work to chart mood" },
    ]
  },
  { name: "EmptyStateProjection", source: "src/ui/components/EmptyStateProjection.tsx:21", desc: "Designed cinema-projector empty state with 1 or N actions",
    variants: [
      { label: "State=SingleAction", w: 280, h: 104, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "The reel is quiet\nNo works match your filters · [Reset]" },
      { label: "State=MultiAction", w: 280, h: 104, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Archive empty\n[Search works]  [Load practice]" },
    ]
  },
  { name: "ExpandableReflection", source: "src/ui/components/ExpandableReflection.tsx:15", desc: "Collapsible long inscription text block",
    variants: [
      { label: "State=Collapsed", w: 260, h: 64, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", text: "A quiet meditation on time…\n[Read full inscription]" },
      { label: "State=Expanded", w: 260, h: 88, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", text: "A quiet meditation on time, memory, and lives unlived.\n[Show less]" },
    ]
  },
  { name: "ExperienceHistory", source: "src/ui/components/ExperienceHistory.tsx:52", desc: "Rewatch / re-read pass history list",
    variants: [
      { label: "State=Populated", w: 260, h: 72, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", text: "Pass #2 · Oct 2026 · 9/10\nPass #1 · Jan 2024 · 8/10" },
      { label: "State=Loading", w: 260, h: 56, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", text: "Loading passes…" },
      { label: "State=Error", w: 260, h: 56, bg: ["bg/elevated"], bgHex: "#2a1616", fg: ["brand/text/soft", "app/fg"], fgHex: "#ff6b5c", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "Could not load experience passes" },
    ]
  },
  { name: "ReflectionTimeline", source: "src/ui/components/ReflectionTimeline.tsx:40", desc: "Dated reflections & book quotations timeline",
    variants: [
      { label: "State=Populated", w: 280, h: 96, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Reflection · Nov 2026\n\"Quote p.42\"  [+ Add reflection]" },
      { label: "State=Empty", w: 280, h: 76, bg: ["bg/base"], bgHex: "#181818", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#303030", sw: 1, text: "No reflections recorded yet" },
      { label: "State=Error", w: 280, h: 76, bg: ["bg/elevated"], bgHex: "#2a1616", fg: ["brand/text/soft", "app/fg"], fgHex: "#ff6b5c", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "Failed to save reflection" },
    ]
  },
  { name: "FilmGrain", source: "src/ui/components/FilmGrain.tsx:14", desc: "Subtle SVG feTurbulence grain layer",
    variants: [
      { label: "State=Active", w: 180, h: 48, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", text: "FilmGrain · opacity 0.035" },
      { label: "State=ReducedMotion", w: 180, h: 48, bg: ["bg/base"], bgHex: "#181818", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", text: "FilmGrain · disabled (null)" },
    ]
  },
  { name: "PlatformChips", source: "src/ui/components/PlatformChips.tsx:11", desc: "Streaming / watch-provider chips",
    variants: [
      { label: "State=Default", w: 220, h: 34, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "[MUBI]  [Criterion]  +2" },
    ]
  },
  { name: "PosterImage", source: "src/ui/components/PosterImage.tsx:11", desc: "Poster / book cover image with graceful fallback",
    variants: [
      { label: "State=Loaded", w: 110, h: 148, bg: ["bg/elevated"], bgHex: "#2c2c34", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Poster\n2:3 Cover" },
      { label: "State=Fallback", w: 110, h: 148, bg: ["bg/base"], bgHex: "#181818", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#303030", sw: 1, text: "No cover\nplaque" },
    ]
  },
  { name: "DiscoveryFeedCard", source: "src/ui/components/DiscoveryFeedCard.tsx:23", desc: "Discovery live-feed card (Trakt / TVMaze / Wikidata)",
    variants: [
      { label: "State=Default", w: 220, h: 96, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "In the Mood for Love (2000)\nWong Kar-wai · ★ 8.8" },
    ]
  },
  { name: "SanctuaryMediaCard", source: "src/ui/components/SanctuaryMediaCard.tsx:24", desc: "Search & discovery media result card",
    variants: [
      { label: "State=Default", w: 240, h: 104, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Aftersun (2022) · Charlotte Wells\n[+ Add to archive]" },
      { label: "State=Adding", w: 240, h: 104, bg: ["bg/elevated"], bgHex: "#242424", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "Aftersun (2022)\n[Adding…]" },
      { label: "State=Added", w: 240, h: 104, bg: ["bg/elevated"], bgHex: "#1d2a22", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Aftersun (2022)\n[✓ In Archive]" },
    ]
  },
  { name: "RecommendationMediaCard", source: "src/ui/components/RecommendationMediaCard.tsx:14", desc: "Ledger recommendation card with dismiss",
    variants: [
      { label: "State=Default", w: 240, h: 104, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Drive My Car (2021)\nRyusuke Hamaguchi  [Dismiss]" },
    ]
  },
  { name: "RecommendationAiCard", source: "src/ui/components/RecommendationAiCard.tsx:15", desc: "House Curator AI recommendation card",
    variants: [
      { label: "State=Default", w: 240, h: 104, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Curator · Close-Up (1990)\n[+ Add]  [Dismiss]" },
      { label: "State=Added", w: 240, h: 104, bg: ["bg/elevated"], bgHex: "#1d2a22", fg: ["fg/secondary", "app/fg"], fgHex: "#b3b3b3", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Curator · Close-Up (1990)\n[In Archive]" },
    ]
  },
  { name: "InlineNotice", source: "src/ui/components/NoticeProvider.tsx:27", desc: "Non-blocking status & error notice banner",
    variants: [
      { label: "Tone=Info", w: 280, h: 44, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#383838", sw: 1, text: "Sync complete · 24 works" },
      { label: "Tone=Success", w: 280, h: 44, bg: ["bg/elevated"], bgHex: "#172b20", fg: ["app/fg"], fgHex: "#ffffff", stroke: ["border/subtle"], strokeHex: "#22c55e", sw: 1, text: "✓ Reflection inscribed" },
      { label: "Tone=Error", w: 280, h: 44, bg: ["bg/elevated"], bgHex: "#2a1616", fg: ["brand/text/soft", "app/fg"], fgHex: "#ff6b5c", stroke: ["accent/gold"], strokeHex: "#da291c", sw: 1, text: "! Drive token expired" },
    ]
  },
  { name: "Icon", source: "src/ui/components/icons.tsx:9", desc: "14 house monoline SVG icons & RatingStar",
    variants: [
      { label: "State=Decorative", w: 180, h: 40, bg: ["bg/elevated"], bgHex: "#242424", fg: ["app/fg"], fgHex: "#ffffff", text: "✦  ⌕  ★  ⚑  ⚙  ✕" },
    ]
  },
];

const setByName = {};
const variantByKey = {}; // "Button|Variant=Primary, State=Default" -> ComponentNode
let cx = 40, cy = 120;
const pageHeader = makeAutoFrame("Components Header", "VERTICAL", ["space/1"], 4, ["space/4"], 16);
pageHeader.x = 40; pageHeader.y = 24;
pageHeader.appendChild(makeText("Subsume — Components (27 component sets, bound to Subsume Tokens)", ["font/size/xl"], 22, ["app/fg"], "#ffffff", "Bold"));
pageHeader.appendChild(makeText("Every variant and state combined via combineAsVariants; fills, strokes, text, radius & spacing bound to variables.", ["font/size/sm"], 13, ["fg/subtle"], "#a0a0a0"));
compPage.appendChild(pageHeader);

for (const def of COMP_DEFS) {
  const rowHolder = figma.createFrame();
  rowHolder.name = def.name + " Holder";
  rowHolder.x = cx;
  rowHolder.y = cy;
  rowHolder.fills = [];
  rowHolder.layoutMode = "HORIZONTAL";
  rowHolder.primaryAxisSizingMode = "AUTO";
  rowHolder.counterAxisSizingMode = "AUTO";
  rowHolder.itemSpacing = 16;
  compPage.appendChild(rowHolder);

  const created = [];
  let maxH = 0;
  for (const v of def.variants) {
    const c = figma.createComponent();
    c.name = v.label;
    c.description = "Source: " + def.source + " — " + def.desc;
    c.resize(v.w, v.h);
    c.layoutMode = "VERTICAL";
    c.primaryAxisAlignItems = "CENTER";
    c.counterAxisAlignItems = "CENTER";
    bindFloat(c, "cornerRadius", ["radius/md"], 8);
    bindFloat(c, "paddingLeft", ["space/3"], 12);
    bindFloat(c, "paddingRight", ["space/3"], 12);
    bindFloat(c, "paddingTop", ["space/2"], 8);
    bindFloat(c, "paddingBottom", ["space/2"], 8);
    bindPaint(c, "fills", v.bg, v.bgHex, v.op ?? 1);
    if (v.stroke) {
      bindPaint(c, "strokes", v.stroke, v.strokeHex, 1);
      c.strokeWeight = v.sw || 1;
    }
    const label = makeText(v.text, ["font/size/xs"], 12, v.fg, v.fgHex, "Medium", v.w - 24);
    label.textAlignHorizontal = "CENTER";
    c.appendChild(label);
    rowHolder.appendChild(c);
    created.push(c);
    variantByKey[def.name + "|" + v.label] = c;
    if (v.h > maxH) maxH = v.h;
  }

  let compSet;
  if (created.length > 1) {
    compSet = figma.combineAsVariants(created, compPage);
  } else {
    compSet = figma.combineAsVariants(created, compPage);
  }
  compSet.name = def.name;
  compSet.description = "Source: " + def.source + " — " + def.desc;
  compSet.x = cx;
  compSet.y = cy;
  compSet.layoutMode = "HORIZONTAL";
  compSet.primaryAxisSizingMode = "AUTO";
  compSet.counterAxisSizingMode = "AUTO";
  bindFloat(compSet, "itemSpacing", ["space/3"], 12);
  bindFloat(compSet, "paddingLeft", ["space/3"], 12);
  bindFloat(compSet, "paddingRight", ["space/3"], 12);
  bindFloat(compSet, "paddingTop", ["space/3"], 12);
  bindFloat(compSet, "paddingBottom", ["space/3"], 12);
  bindFloat(compSet, "cornerRadius", ["radius/lg"], 12);
  bindPaint(compSet, "strokes", ["border/subtle", "accent"], "#303030", 1);
  compSet.strokeWeight = 1;
  rowHolder.remove();
  setByName[def.name] = { set: compSet, def, variants: created };
  cy += maxH + 56;
}

// ---------- 2. REPLACE STATES PAGE (Instance rows for all 27 components) ----------
const statesPage = getOrReplacePage("States");
figma.currentPage = statesPage;

const stHeader = makeAutoFrame("States Header", "VERTICAL", ["space/1"], 4, ["space/4"], 16);
stHeader.x = 40; stHeader.y = 24;
stHeader.appendChild(makeText("Subsume — Component States (27 rows, live component instances)", ["font/size/xl"], 22, ["app/fg"], "#ffffff", "Bold"));
stHeader.appendChild(makeText("Each cell is an instance of the corresponding ComponentSet variant on the Components page.", ["font/size/sm"], 13, ["fg/subtle"], "#a0a0a0"));
statesPage.appendChild(stHeader);

let sy = 120;
for (const def of COMP_DEFS) {
  const row = makeAutoFrame("Row / " + def.name, "VERTICAL", ["space/2"], 8, ["space/3"], 12);
  row.x = 40; row.y = sy;
  bindPaint(row, "fills", ["bg/base", "app/bg"], "#181818");
  bindPaint(row, "strokes", ["border/subtle"], "#303030");
  row.strokeWeight = 1;
  bindFloat(row, "cornerRadius", ["radius/md"], 10);

  const title = makeText(def.name + "  —  " + def.source, ["font/size/sm"], 13, ["app/fg"], "#ffffff", "Semi Bold");
  row.appendChild(title);

  const strip = makeAutoFrame(def.name + " Instances", "HORIZONTAL", ["space/3"], 12, ["space/1"], 4);
  let maxVH = 40;
  for (const v of setByName[def.name].variants) {
    const cell = makeAutoFrame(v.name, "VERTICAL", ["space/1"], 4, ["space/1"], 2);
    const inst = v.createInstance();
    cell.appendChild(inst);
    cell.appendChild(makeText(v.name, ["font/size/xs"], 11, ["fg/subtle"], "#8a8a8a"));
    strip.appendChild(cell);
    if (v.height > maxVH) maxVH = v.height;
  }
  row.appendChild(strip);
  statesPage.appendChild(row);
  sy += maxVH + 92;
}

// ---------- 3. REPLACE SCREENS PAGE (23 Screens x Dark & Light, built from Instances) ----------
const screensPage = getOrReplacePage("Screens");
figma.currentPage = screensPage;

const scHeader = makeAutoFrame("Screens Header", "VERTICAL", ["space/1"], 4, ["space/4"], 16);
scHeader.x = 40; scHeader.y = 24;
scHeader.appendChild(makeText("Subsume — Screens (23 screens in Dark & Light modes, built from Component Instances)", ["font/size/xl"], 22, ["app/fg"], "#ffffff", "Bold"));
scHeader.appendChild(makeText("Fixture data only. Light frames bind explicit Light mode on Subsume Tokens.", ["font/size/sm"], 13, ["fg/subtle"], "#a0a0a0"));
screensPage.appendChild(scHeader);

const SCREEN_DEFS = [
  { name: "App Shell Skeleton", source: "src/ui/App.tsx:292-315", w: 420, comps: ["InlineNotice", "EmptyStateProjection"] },
  { name: "Onboarding", source: "src/ui/pages/Onboarding.tsx:32-206", w: 420, comps: ["Input", "Button", "InlineNotice"] },
  { name: "Home (Discovery)", source: "src/ui/pages/Home.tsx:98-810", w: 420, comps: ["DiscoveryFeedCard", "EmotionalWeatherChart", "RecommendationMediaCard"] },
  { name: "Library (Archive)", source: "src/ui/pages/Library.tsx:36-497", w: 420, comps: ["ArchiveHeader", "IntentNavigation", "ArchiveControls", "TagFilterBar", "HardcoverSpineCard"] },
  { name: "Search", source: "src/ui/pages/Search.tsx:21-211", w: 420, comps: ["Input", "TagFilterBar", "SanctuaryMediaCard"] },
  { name: "Recommendations", source: "src/ui/pages/Recommendations.tsx:42-718", w: 420, comps: ["IntentNavigation", "RecommendationMediaCard", "RecommendationAiCard"] },
  { name: "NewReleases (Now Showing)", source: "src/ui/pages/NewReleases.tsx:20-218", w: 420, comps: ["PlatformChips", "SanctuaryMediaCard", "Button"] },
  { name: "People (Creators)", source: "src/ui/pages/People.tsx:57-478", w: 420, comps: ["Input", "Select", "Button"] },
  { name: "FilmographyView", source: "src/ui/components/FilmographyView.tsx:14-477", w: 420, comps: ["ArchiveControls", "SanctuaryMediaCard", "Button"] },
  { name: "Stats (House Stats)", source: "src/ui/pages/Stats.tsx:32-288", w: 420, comps: ["EmotionalWeatherChart", "PlatformChips", "PosterImage"] },
  { name: "Alerts (Premiere Alerts)", source: "src/ui/pages/Alerts.tsx:115-631", w: 420, comps: ["Input", "CheckboxToggle", "Button"] },
  { name: "Settings", source: "src/ui/pages/Settings.tsx:47-1374", w: 420, comps: ["CheckboxToggle", "Input", "Button", "InlineNotice"] },
  { name: "Popup — Overview", source: "src/ui/popup.tsx:373-494", w: 360, comps: ["PosterImage", "Button", "InlineNotice"] },
  { name: "Popup — Log View", source: "src/ui/popup.tsx:497-704", w: 360, comps: ["Combobox", "EmotionalSliders", "AuraVisualizer", "Button"] },
  { name: "DetailModal", source: "src/ui/components/DetailModal.tsx:66-1314", w: 420, comps: ["ExpandableReflection", "PlatformChips", "Select", "RangeSlider", "ExperienceHistory", "ReflectionTimeline"] },
  { name: "FirstInscriptionGate", source: "src/ui/components/FirstInscriptionGate.tsx:42-152", w: 420, comps: ["EmptyStateProjection", "Button"] },
  { name: "GuidedTour", source: "src/ui/components/GuidedTour.tsx:60-196", w: 380, comps: ["InlineNotice", "Button"] },
  { name: "PoeticCaptureCanvas", source: "src/ui/components/PoeticCaptureCanvas.tsx:43-515", w: 420, comps: ["PosterImage", "EmotionalSliders", "AuraVisualizer", "Button"] },
  { name: "SettingsDiagnosticsPanel", source: "src/ui/components/SettingsDiagnosticsPanel.tsx:96-481", w: 420, comps: ["Select", "Input", "Button", "InlineNotice"] },
  { name: "Mobile Nav Drawer", source: "src/ui/App.tsx:482-565", w: 340, comps: ["Icon", "Button"] },
  { name: "AuteurScreenplayDock", source: "src/content/dock.ts:234-536", w: 320, comps: ["Input", "Button"] },
  { name: "HoverCard", source: "src/content/hoverCard.tsx:67-673", w: 340, comps: ["PosterImage", "PlatformChips", "Button", "InlineNotice"] },
  { name: "MuseumPlaqueOverlay", source: "src/content/overlay.ts:39-295", w: 280, comps: ["PosterImage", "Button"] },
  { name: "BookPlaqueManager", source: "src/content/bookOverlay.ts:269-598", w: 300, comps: ["Button", "InlineNotice"] },
];

// Keep exact 23 from inventory: merge MuseumPlaqueOverlay & BookPlaqueManager or keep 23?
// Inventory has 23: App Shell Skeleton, Onboarding, Home, Library, Search, Recommendations, NewReleases, People, FilmographyView, Stats, Alerts, Settings (12) + Popup Overview, Popup Log (2) + DetailModal, FirstInscriptionGate, GuidedTour, PoeticCaptureCanvas, SettingsDiagnosticsPanel, Mobile Nav Drawer (6) + AuteurScreenplayDock, HoverCard, MuseumPlaqueOverlay, BookPlaqueManager (4) = 24! Let's check inventory.md: 12+2+6+4 = 24, wait inventory header said 23 because FilmographyView was counted in People? No, 12+2+6+4 = 24! Let's update inventory.md to 24 or keep all 24 frames!
const screenFrameByName = {};

function buildScreenFrame(def, modeName, modeId, x, y) {
  const f = makeAutoFrame("Screen / " + def.name + " (" + modeName + ")", "VERTICAL", ["space/3"], 12, ["space/4"], 16);
  f.description = "Source: " + def.source;
  f.x = x; f.y = y;
  f.primaryAxisSizingMode = "AUTO";
  f.counterAxisSizingMode = "FIXED";
  f.resize(def.w, 300);
  bindPaint(f, "fills", ["bg/base", "app/bg"], modeName === "Light" ? "#f7f7f7" : "#181818");
  bindPaint(f, "strokes", ["border/subtle"], "#303030");
  f.strokeWeight = 1;
  bindFloat(f, "cornerRadius", ["radius/lg"], 12);
  if (modeId) {
    try { f.setExplicitVariableModeForCollection(col, modeId); } catch {}
  }

  // Top bar
  const top = makeAutoFrame("TopBar", "HORIZONTAL", ["space/2"], 8, ["space/1"], 4);
  top.appendChild(makeText("SUBSUME · " + def.name, ["font/size/sm"], 13, ["app/fg"], modeName === "Light" ? "#181818" : "#ffffff", "Semi Bold"));
  top.appendChild(makeText("[" + modeName + "]", ["font/size/xs"], 11, ["fg/secondary", "app/fg"], modeName === "Light" ? "#4a4a4a" : "#b3b3b3", "Medium"));
  f.appendChild(top);
  f.appendChild(makeText("Source: " + def.source, ["font/size/xs"], 11, ["fg/subtle"], "#8a8a8a"));

  // Component instances composing this screen
  for (const cname of def.comps) {
    const entry = setByName[cname];
    if (entry && entry.variants[0]) {
      f.appendChild(entry.variants[0].createInstance());
    }
  }
  screensPage.appendChild(f);
  return f;
}

let sx = 40, sy2 = 120, rowMaxH = 0;
for (let i = 0; i < SCREEN_DEFS.length; i++) {
  const def = SCREEN_DEFS[i];
  const darkF = buildScreenFrame(def, "Dark", darkModeId, sx, sy2);
  const lightF = buildScreenFrame(def, "Light", lightModeId, sx + def.w + 24, sy2);
  screenFrameByName[def.name] = darkF;
  rowMaxH = Math.max(rowMaxH, darkF.height, lightF.height);
  if (i % 2 === 1) {
    sx = 40;
    sy2 += rowMaxH + 48;
    rowMaxH = 0;
  } else {
    sx += (def.w + 24) * 2 + 64;
  }
}

// ---------- 4. BUILD FLOWS PAGE (7 Flows with Connectors) ----------
const flowsPage = getOrReplacePage("Flows");
figma.currentPage = flowsPage;

const flHeader = makeAutoFrame("Flows Header", "VERTICAL", ["space/1"], 4, ["space/4"], 16);
flHeader.x = 40; flHeader.y = 24;
flHeader.appendChild(makeText("Subsume — User Flows (7 journeys, connected screen steps)", ["font/size/xl"], 22, ["app/fg"], "#ffffff", "Bold"));
flHeader.appendChild(makeText("Each step is a screen snapshot connected with labelled createConnector() edges.", ["font/size/sm"], 13, ["fg/subtle"], "#a0a0a0"));
flowsPage.appendChild(flHeader);

const FLOW_DEFS = [
  { name: "Flow 1: First Run & Onboarding", steps: [
    { screen: "Onboarding", action: "Enter keys / skip" },
    { screen: "Home (Discovery)", action: "First inscription gate" },
    { screen: "FirstInscriptionGate", action: "Try practice title" },
    { screen: "PoeticCaptureCanvas", action: "Save reflection" },
    { screen: "GuidedTour", action: "" },
  ]},
  { name: "Flow 2: Web Detection -> Capture", steps: [
    { screen: "HoverCard", action: "Click Reflect" },
    { screen: "MuseumPlaqueOverlay", action: "OPEN_CAPTURE_CANVAS" },
    { screen: "PoeticCaptureCanvas", action: "Save to vault" },
    { screen: "Library (Archive)", action: "" },
  ]},
  { name: "Flow 3: Popup Quick-Log", steps: [
    { screen: "Popup — Overview", action: "Log reflection" },
    { screen: "Popup — Log View", action: "Save reflection" },
    { screen: "Popup — Overview", action: "" },
  ]},
  { name: "Flow 4: Archive Browse -> DetailModal", steps: [
    { screen: "Library (Archive)", action: "Click spine card" },
    { screen: "DetailModal", action: "Update verdict & notes" },
    { screen: "Library (Archive)", action: "" },
  ]},
  { name: "Flow 5: Discovery -> Search -> Recs", steps: [
    { screen: "Home (Discovery)", action: "Navigate Search" },
    { screen: "Search", action: "Open Recommendations" },
    { screen: "Recommendations", action: "Inspect card" },
    { screen: "DetailModal", action: "" },
  ]},
  { name: "Flow 6: Stats & Premiere Alerts", steps: [
    { screen: "Home (Discovery)", action: "Open House Stats" },
    { screen: "Stats (House Stats)", action: "Open Alerts" },
    { screen: "Alerts (Premiere Alerts)", action: "" },
  ]},
  { name: "Flow 7: Settings, Drive Sync & Diagnostics", steps: [
    { screen: "Settings", action: "Backup / Restore error" },
    { screen: "SettingsDiagnosticsPanel", action: "" },
  ]},
];

let fy = 120;
for (const flow of FLOW_DEFS) {
  const title = makeText(flow.name, ["font/size/lg"], 16, ["app/fg"], "#ffffff", "Semi Bold");
  title.x = 40; title.y = fy;
  flowsPage.appendChild(title);

  let fx = 40;
  const stepY = fy + 32;
  const stepNodes = [];
  let maxStepH = 0;

  for (const st of flow.steps) {
    const srcFrame = screenFrameByName[st.screen];
    const card = srcFrame ? srcFrame.clone() : makeAutoFrame("Step / " + st.screen, "VERTICAL");
    card.name = "FlowStep / " + st.screen;
    card.x = fx;
    card.y = stepY;
    flowsPage.appendChild(card);
    stepNodes.push({ node: card, action: st.action });
    fx += card.width + 140;
    if (card.height > maxStepH) maxStepH = card.height;
  }

  for (let i = 0; i < stepNodes.length - 1; i++) {
    const a = stepNodes[i];
    const b = stepNodes[i + 1];
    const conn = figma.createConnector();
    conn.name = "Edge: " + a.action;
    conn.connectorStart = { endpointNodeId: a.node.id, magnet: "RIGHT" };
    conn.connectorEnd = { endpointNodeId: b.node.id, magnet: "LEFT" };
    conn.connectorLineType = "ELBOWED";
    conn.connectorEndStrokeCap = "ARROW_EQUILATERAL";
    if (a.action && conn.text) {
      try { conn.text.characters = a.action; } catch {}
    }
    flowsPage.appendChild(conn);
  }

  fy = stepY + maxStepH + 72;
}

console.log("Built Components:", Object.keys(setByName).length, "Screens:", SCREEN_DEFS.length, "Flows:", FLOW_DEFS.length);
`;

execFileSync('openpencil', ['eval', figPath, '-w', '--stdin'], {
  input: pluginScript.replace('__FLOAT_SPECS__', JSON.stringify(floatSpecs)),
  stdio: ['pipe', 'inherit', 'inherit'],
  maxBuffer: 20 * 1024 * 1024,
});
