import { describe, expect, it } from 'vitest';
import { videoTimeForProgress } from '@/components/focus/GrowingGardenScene';

describe('focus growth video follows session time', () => {
  it('starts at the first frame', () => expect(videoTimeForProgress(0, 10)).toBe(0));
  it('is halfway through the video at half the session', () => expect(videoTimeForProgress(0.5, 10)).toBeCloseTo(4.975));
  it('reaches the end at session end and never overshoots', () => expect(videoTimeForProgress(2, 10)).toBeCloseTo(9.95));
});
