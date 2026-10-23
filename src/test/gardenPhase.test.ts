import { describe, expect, it } from 'vitest';
import { gardenPhase } from '@/components/focus/GrowingGardenScene';

describe('focus garden timeline', () => {
  it('starts as barren land with no rain', () => { const p = gardenPhase(0); expect([p.stage, p.rain]).toEqual([0, 0]); });
  it('rains exactly three separate times', () => {
    let showers = 0, wet = false;
    for (let i = 0; i <= 1000; i++) { const r = gardenPhase(i / 1000).rain > 0; if (r && !wet) showers++; wet = r; }
    expect(showers).toBe(3);
  });
  it('is dry and fully grown at the end', () => { const p = gardenPhase(1); expect(p.rain).toBe(0); expect(p.stage).toBe(4); });
});
