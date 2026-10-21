import { describe, expect, it } from 'vitest';
import { FREE_CAPACITY_LIMITS } from '@/contexts/SubscriptionContext';

describe('Free Plan habit allowance', () => {
  it('allows a maximum of five habits', () => {
    expect(FREE_CAPACITY_LIMITS.habits).toBe(5);
  });
});