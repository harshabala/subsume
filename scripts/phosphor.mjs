/**
 * Writes src/ui/components/phosphor.ts from @phosphor-icons/core.
 * To use another icon, add its Phosphor name here and run `npm run icons`.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const NAMES = [
  'arrow-left',
  'arrow-square-out',
  'arrows-clockwise',
  'arrows-down-up',
  'book-open',
  'books',
  'caret-right',
  'check',
  'cursor-click',
  'dots-three',
  'film-strip',
  'google-drive-logo',
  'headphones',
  'magnifying-glass',
  'pencil-simple-line',
  'play',
  'plus',
  'sliders-horizontal',
  'sparkle',
  'storefront',
  'television-simple',
  'x',
];

const pathOf = (weight, file) => {
  const svg = readFileSync(new URL(`../node_modules/@phosphor-icons/core/assets/${weight}/${file}.svg`, import.meta.url), 'utf8');
  const paths = [...svg.matchAll(/<path d="([^"]+)"/g)];
  if (paths.length !== 1) throw new Error(`${file} is not a single path`);
  return paths[0][1];
};
const constant = (name) => name.replace(/(^|-)(\w)/g, (_, __, letter) => letter.toUpperCase());

const icons = NAMES.map(
  (name) => `export const ${constant(name)}: Phosphor = {
  name: '${name}',
  regular: '${pathOf('regular', name)}',
  bold: '${pathOf('bold', `${name}-bold`)}',
};`,
);

writeFileSync(
  new URL('../src/ui/components/phosphor.ts', import.meta.url),
  `/* Written by scripts/phosphor.mjs. Phosphor Icons, MIT licence, https://phosphoricons.com */

export interface Phosphor {
  name: string;
  regular: string;
  bold: string;
}

${icons.join('\n')}
`,
);
