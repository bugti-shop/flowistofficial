import { describe, expect, it } from 'vitest';
import { isFreeFeature } from '@/utils/freeFeatures';
describe('Task Focus access', () => {
  it('allows Pomodoro on the Free Plan', () => expect(isFreeFeature('pomodoro')).toBe(true));
  it('does not unlock unrelated Pro features', () => expect(isFreeFeature('image_attachment')).toBe(false));
});