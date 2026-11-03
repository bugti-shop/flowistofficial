import { describe, expect, it } from 'vitest';
import { gardenPhase } from '@/components/focus/GrowingGardenScene';

describe('focus garden timeline', () => {
  it('starts as a seedling with no rain or sun', () => { const p = gardenPhase(0); expect([p.tree, p.rain, p.sun, p.pine]).toEqual([0, 0, 0, 0]); });
  it('shows the pine in sunshine mid-session', () => { const p = gardenPhase(0.45); expect([p.pine, p.daylight, p.rain]).toEqual([1, 1, 0]); });
  it('keeps the reference pine visible through completion', () => {
    expect(gardenPhase(0.7).pine).toBe(1);
    expect(gardenPhase(1).pine).toBe(1);
  });
  it('rains after the pine stage', () => expect(gardenPhase(0.74).rain).toBe(1));
  it('rain stops and sun is out near the end', () => { const p = gardenPhase(0.95); expect(p.rain).toBe(0); expect(p.sun).toBe(1); });
  it('grows the pine throughout the timer instead of finishing early', () => {
    expect(gardenPhase(0.3).pineGrow).toBeCloseTo(0.3);
    expect(gardenPhase(0.6).pineGrow).toBeCloseTo(0.6);
    expect(gardenPhase(1).pineGrow).toBe(1);
  });
});
