import { describe, expect, it } from 'vitest';
import { isFreeAccent, isFreeFeature, isFreeWidget } from '@/utils/freeFeatures';
import { compactQuantity } from '@/utils/compactQuantity';

describe('requested free allowances', () => {
  it('keeps only Default and Mocha accents free', () => {
    expect(['crimson', 'mocha', 'cobalt', 'walnut'].filter(isFreeAccent)).toEqual(['crimson', 'mocha']);
  });
  it('keeps exactly the four named widgets free', () => {
    expect(['single-note', 'single-task', 'single-habit', 'add-note', 'add-task', 'add-habit', 'notes', 'tasks', 'habits'].filter(isFreeWidget)).toEqual(['single-note', 'single-task', 'add-note', 'notes']);
  });
  it('exempts the basic timer but not tree transformation or history', () => {
    expect(isFreeFeature('pomodoro')).toBe(true);
    expect(isFreeFeature('focus_garden')).toBe(false);
    expect(isFreeFeature('task_history')).toBe(false);
    expect(isFreeFeature('deadline_countdown')).toBe(false);
  });
});
describe('ring quantity abbreviations', () => {
  it.each([[1000, '1k'], [10000, '10k'], [1000000, '1M'], [1500, '1.5k'], [8, '8']])('formats %s as %s', (number, text) => {
    expect(compactQuantity(Number(number))).toBe(text);
  });
});