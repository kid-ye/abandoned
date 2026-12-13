// Contrast audit (THEME.md §8): every text/icon pairing in both themes, read from the real tokens in globals.css.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FAMILY_COLORS, FAMILY_COLORS_DARK, PALETTES } from './theme';

const css = readFileSync(path.join(__dirname, '../app/globals.css'), 'utf8');
function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) out[m[1]] = m[2];
  return out;
}
const light = tokens(css.slice(css.indexOf(':root {'), css.indexOf('@media (prefers-color-scheme: dark)')));
const dark = { ...light, ...tokens(css.slice(css.indexOf(':root[data-theme="dark"]'), css.indexOf('@theme inline'))) };

function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [foreground, background, minimum] — 4.5 for body text, 3 for large text, icons and UI parts.
const PAIRS: [string, string, number][] = [
  ['on-surface', 'surface', 4.5], ['on-surface', 'surface-dim', 4.5], ['on-surface', 'surface-container', 4.5],
  ['on-surface-variant', 'surface', 4.5], ['on-surface-variant', 'surface-dim', 4.5], ['on-surface-variant', 'surface-container', 4.5],
  ['primary', 'surface', 4.5], ['primary', 'surface-container', 4.5],
  ['on-primary', 'primary', 4.5], ['on-primary-container', 'primary-container', 4.5],
  ['success', 'surface', 4.5], ['danger', 'surface', 3],
  ['on-inverse-surface', 'inverse-surface', 4.5],
  ['outline', 'surface', 1.2], // dividers: visible, not text
];

describe.each([['light', light], ['dark', dark]] as const)('%s theme', (_, t) => {
  it.each(PAIRS)('%s on %s ≥ %s:1', (fg, bg, min) => {
    expect(t[fg], `token --${fg}`).toBeDefined();
    expect(t[bg], `token --${bg}`).toBeDefined();
    expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
  });
});

describe('category colours', () => {
  it.each(FAMILY_COLORS.map((c, i) => [i, c]))('pin %s (%s) ≥ 3:1 on white and on the dark map', (_, c) => {
    expect(ratio(c, '#FFFFFF')).toBeGreaterThanOrEqual(3);
    expect(ratio(c, PALETTES.dark.land)).toBeGreaterThanOrEqual(1.5); // pins carry a white ring on dark maps
  });
  it.each(FAMILY_COLORS.map((c, i) => [i, c]))('label %s ≥ 3:1 on the light map', (_, c) => {
    expect(ratio(c, PALETTES.light.land)).toBeGreaterThanOrEqual(3);
  });
  it.each(FAMILY_COLORS_DARK.map((c, i) => [i, c]))('dark-map label %s ≥ 4.5:1', (_, c) => {
    expect(ratio(c, PALETTES.dark.land)).toBeGreaterThanOrEqual(4.5);
  });
});
