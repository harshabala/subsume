import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as icons from '@/ui/components/phosphor';

const file = (weight: string, name: string) =>
  readFileSync(`node_modules/@phosphor-icons/core/assets/${weight}/${name}.svg`, 'utf8');

describe('icons', () => {
  it.each(Object.values(icons).map((icon) => [icon.name, icon] as const))('%s is drawn as Phosphor draws it', (name, icon) => {
    expect(file('regular', name)).toContain(`d="${icon.regular}"`);
    expect(file('bold', `${name}-bold`)).toContain(`d="${icon.bold}"`);
  });

  it('come from Phosphor and nowhere else', () => {
    const sources = import.meta.glob('../src/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const drawn = Object.entries(sources).filter(([path, code]) => /<(?:svg|path)\b/.test(code) && !path.endsWith('/icons.tsx'));
    expect(drawn.map(([path]) => path)).toEqual([]);
  });
});
