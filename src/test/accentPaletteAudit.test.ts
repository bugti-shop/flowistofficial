import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ACCENT_THEMES } from '@/utils/accentThemes';

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const linear = (x: number) => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
const luminance = (color: number[]) => color.map(linear).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
const contrast = (a: number[], b: number[]) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
const oklab = (hex: string) => {
  const [r, g, b] = rgb(hex).map(linear);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
};
const hslRgb = (value: string) => {
  const [h, saturation, lightness] = value.split(' ').map(Number.parseFloat);
  const s = saturation / 100, l = lightness / 100;
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map(n => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
};
// User-mandated HEX swatches may sit close to each other; every other pair must stay distinct.
const REQUIRED = new Set(['#127FFF', '#00447D', '#2580B7', '#FF4256', '#00D756', '#FEC400', '#00CBA0', '#F40058', '#3A52BC', '#254655', '#FF321F', '#00C566', '#01A99A', '#008FF8']);
const css = readFileSync('src/index.css', 'utf8');

describe('cleaned accent audit', () => {
  it('has no perceptually near-duplicate swatches in either appearance', () => {
    for (const mode of [2, 3] as const) {
      for (let i = 0; i < ACCENT_THEMES.length; i++) {
        for (const other of ACCENT_THEMES.slice(i + 1)) {
          const theme = ACCENT_THEMES[i];
          if (REQUIRED.has(theme[2]) && REQUIRED.has(other[2])) continue;
          const a = oklab(theme[mode]), b = oklab(other[mode]);
          const distance = Math.hypot(...a.map((v, n) => v - b[n]));
          expect(distance, `${theme[1]} vs ${other[1]} in mode ${mode}`).toBeGreaterThanOrEqual(.05);
        }
      }
    }
  });
  it('keeps brand text and button labels at AA contrast in light and dark modes', () => {
    for (const [id] of ACCENT_THEMES) {
      for (const dark of [false, true]) {
        const selector = `html[data-accent="${id}"]${dark ? '.dark' : ''} {`;
        const start = css.indexOf(selector);
        expect(start).toBeGreaterThanOrEqual(0);
        const block = css.slice(start, css.indexOf('}', start));
        const primary = block.match(/--brand-primary: ([^;]+);/)?.[1];
        const foreground = block.match(/--brand-primary-foreground: ([^;]+);/)?.[1];
        if (!primary || !foreground) throw new Error(`Missing tokens for ${id}`);
        expect(contrast(hslRgb(primary), rgb(dark ? '#292929' : '#F1F3F5')), `${id} ink`).toBeGreaterThanOrEqual(4.49);
        expect(contrast(hslRgb(primary), hslRgb(foreground)), `${id} button label`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});