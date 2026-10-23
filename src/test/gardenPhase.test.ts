import { describe, expect, it } from 'vitest';
import { gardenPhase } from '@/components/focus/GrowingGardenScene';

describe('focus garden timeline', () => {
  it('starts as a seedling with no rain or sun', () => { const p = gardenPhase(0); expect([p.tree, p.rain, p.sun]).toEqual([0, 0, 0]); });
  it('rains mid-session', () => expect(gardenPhase(0.45).rain).toBe(1));
  it('rain stops and sun is out near the end', () => { const p = gardenPhase(0.9); expect(p.rain).toBe(0); expect(p.sun).toBe(1); });
  it('tree is fully grown at the end', () => expect(gardenPhase(1).tree).toBe(1));
});
