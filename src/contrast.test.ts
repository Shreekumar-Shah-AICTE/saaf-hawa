/**
 * WCAG 2.2 contrast measured on the shipped stylesheet: 4.5:1 for text (1.4.3) and 3:1 for the focus ring
 * (1.4.11). The colours are read from styles.css itself, so a colour edit that breaks AA fails the build.
 */
import { describe, expect, it } from 'vitest';
import css from './styles.css?raw';

const tokens = new Map(
  [...css.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6})/giu)].map((match) => [match[1], match[2]]),
);

/** The hex value of a custom property in styles.css. O(1). */
function token(name: string): string {
  const value = tokens.get(name);
  if (value === undefined) throw new Error(`styles.css has no --${name}`);
  return value;
}

/** Relative luminance of a #rrggbb colour, as WCAG 2.2 defines it. O(1). */
function luminance(hex: string): number {
  const channel = (offset: number): number => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio between two colours, from 1 to 21. O(1). */
function ratio(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

/** Text colour of each AQI band badge, read from the `.band-…` rules. O(n). */
function bandText(): Map<string, string> {
  const found = new Map<string, string>();
  for (const rule of css.matchAll(/((?:\.band-[a-z-]+,?\s*)+)\{\s*color:\s*(#[0-9a-f]{6})/giu)) {
    for (const band of rule[1]?.match(/band-[a-z-]+/gu) ?? []) found.set(band, rule[2] ?? '');
  }
  return found;
}

const BANDS = ['good', 'satisfactory', 'moderate', 'poor', 'very-poor', 'severe'];

describe('colour contrast (WCAG 2.2 AA)', () => {
  it('uses the WCAG formula: black on white is 21:1, a colour on itself is 1:1', () => {
    expect(ratio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(ratio('#0b5563', '#0b5563')).toBe(1);
  });

  it('keeps every text and background pair of the theme at 4.5:1 or more', () => {
    const pairs: [string, string][] = [
      ['ink', 'paper'],
      ['ink', 'accent'],
      ['muted', 'paper'],
      ['muted', 'panel'],
      ['muted', 'sky'],
      ['brand-ink', 'brand'],
      ['brand-dark', 'paper'],
      ['alert', 'paper'],
    ];
    for (const [text, background] of pairs) {
      expect(
        ratio(token(text), token(background)),
        `${text} on ${background}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives all six CPCB band badges a text colour with 4.5:1 or more', () => {
    const text = bandText();
    for (const band of BANDS) {
      const colour = text.get(`band-${band}`);
      expect(colour, `text colour for band-${band}`).toMatch(/^#[0-9a-f]{6}$/iu);
      expect(ratio(colour ?? '', token(`band-${band}`)), band).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the focus outline at 3:1 or more against the page backgrounds', () => {
    for (const background of ['paper', 'sky', 'panel']) {
      expect(ratio(token('focus'), token(background)), background).toBeGreaterThanOrEqual(3);
    }
  });
});
