/**
 * Design gate: `npm run check:design`.
 *
 * src/shared/tokens.css is the only file allowed to hold a raw colour, size,
 * weight, radius, duration or curve. This checks every other stylesheet against
 * DESIGN.md. It exits 1 and lists each break.
 */
import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

const ROOT = path.resolve(import.meta.dirname, '..');
const TOKENS = 'src/shared/tokens.css';
const FONTS = 'src/styles/fonts.css';

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const files = fs
  .readdirSync(path.join(ROOT, 'src'), { recursive: true })
  .map((file) => path.posix.join('src', file.split(path.sep).join('/')))
  .filter((file) => /\.(css|tsx?)$/.test(file));
const stylesheets = files.filter((file) => file.endsWith('.css') && file !== TOKENS && file !== FONTS);
const code = files.filter((file) => !file.endsWith('.css')).map(read).join('\n');

const tokens = new Set([...read(TOKENS).matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]));
const RAW_COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i;
const RAW_TIME = /(?<![\w-])\d*\.?\d+m?s\b/;
const COLOUR_MASK = /^(-webkit-)?mask/;

/** [property test, value test, what to do instead] */
const RULES = [
  [/^(?!(-webkit-)?mask)/, RAW_COLOUR, 'use a colour token'],
  [/^font-weight$/, /^(?!var\(--w-(regular|medium)\)$|inherit$)/, 'use --w-regular or --w-medium'],
  [/^font-size$/, /^(?!var\(--fs-|inherit$)/, 'use a --fs-* step'],
  [/^letter-spacing$/, /^(?!var\(--tr-display\)$|normal$)/, 'only headings are tracked, with --tr-display'],
  [/^text-transform$/, /uppercase|lowercase/, 'write the label in sentence case'],
  [/^color$/, /var\(--accent/, 'the accent is a light or a fill, never text'],
  [/radius$/, /\dpx/, 'use --r-sm, --r-md or --r-full'],
  [/^transition/, /\ball\b/, 'name the properties that move'],
  [/^(transition|animation)/, /cubic-bezier|(?<![\w-])ease\b/, 'use --ease-out or --ease-in-out'],
  [/^transition/, RAW_TIME, 'use a --t-* duration'],
  [/^(-webkit-)?backdrop-filter$/, /./, 'layers are opaque; no glass'],
];
const COMPOSITED = new Set(['transform', 'opacity', 'clip-path', 'translate', 'scale', 'rotate']);

const problems = [];
const used = new Set();

function inside(node, name, params) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule' && name.test(parent.name) && params.test(parent.params)) return true;
  }
  return false;
}

function check(file, root) {
  root.walkDecls((decl) => {
    const report = (why) =>
      problems.push(`${file}:${decl.source.start.line}  ${decl.prop}: ${decl.value.replace(/\s+/g, ' ').slice(0, 60)}  (${why})`);
    for (const [prop, value, why] of RULES) {
      if (prop.test(decl.prop) && value.test(decl.value) && !COLOUR_MASK.test(decl.prop)) {
        if (!inside(decl, /^media$/, /prefers-reduced-motion/)) report(why);
      }
    }
    for (const [, name] of decl.value.matchAll(/var\(\s*(--[\w-]+)/g)) {
      used.add(name);
      if (!tokens.has(name) && !local.has(name) && !code.includes(`'${name}'`)) report(`${name} is not defined`);
    }
    if (decl.important && !inside(decl, /^media$/, /prefers-reduced-motion|print/)) report('fix the cascade, not !important');
    if (inside(decl, /keyframes$/, /./) && !COMPOSITED.has(decl.prop)) report('animate transform, opacity or clip-path only');
  });
  root.walkRules(/:hover/, (rule) => {
    if (!inside(rule, /^media$/, /hover: *hover|prefers-reduced-motion/)) {
      problems.push(`${file}:${rule.source.start.line}  ${rule.selector.slice(0, 60)}  (hover needs @media (hover: hover))`);
    }
  });
}

const words = new Set(code.match(/[A-Za-z_][\w-]*/g));
const dynamicPrefixes = [...new Set([...code.matchAll(/([A-Za-z][\w-]*-)\$\{/g)].map((m) => m[1]))];

// Set in one stylesheet and read in another, such as a mood's colour on a slider's thumb.
const local = new Set();
const roots = new Map(stylesheets.map((file) => [file, postcss.parse(read(file))]));
for (const root of roots.values()) root.walkDecls(/^--/, (decl) => void local.add(decl.prop));

for (const [file, root] of roots) {
  check(file, root);
  root.walkRules((rule) => {
    for (const [, name] of rule.selector.replace(/:not\([^)]*\)/g, '').matchAll(/\.([A-Za-z_][\w-]*)/g)) {
      if (!words.has(name) && !dynamicPrefixes.some((prefix) => name.startsWith(prefix))) {
        problems.push(`${file}:${rule.source.start.line}  .${name}  (no component uses this class)`);
      }
    }
  });
}

for (const [, name] of `${read(TOKENS)}\n${code}`.matchAll(/var\(\s*(--[\w-]+)/g)) used.add(name);
for (const name of tokens) if (!used.has(name)) problems.push(`${TOKENS}  ${name}  (nothing uses this token)`);

if (problems.length > 0) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} design problem${problems.length === 1 ? '' : 's'}. See DESIGN.md.`);
  process.exit(1);
}
console.log(`Design check passed: ${stylesheets.length} stylesheets, ${tokens.size} tokens.`);
