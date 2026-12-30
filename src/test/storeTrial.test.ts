import { describe, expect, it } from 'vitest';
import { storeTrialDays } from '@/lib/storeTrial';

describe('free trial shown on the paywall comes from the store only', () => {
  it('reads a 7-day Google Play free phase', () => {
    expect(storeTrialDays({ defaultOption: { freePhase: { billingPeriod: { unit: 'DAY', value: 7 } } } })).toBe(7);
    expect(storeTrialDays({ defaultOption: { freePhase: { billingPeriod: { unit: 'WEEK', value: 1 } } } })).toBe(7);
  });
  it('reads a 7-day App Store free introductory offer', () => {
    expect(storeTrialDays({ introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 } })).toBe(7);
    expect(storeTrialDays({ introPrice: { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1, cycles: 1 } })).toBe(7);
  });
  it('promises no trial when the store has none, the intro price is paid, or the buyer already used it', () => {
    expect(storeTrialDays({ priceString: '$39.99' })).toBe(0);
    expect(storeTrialDays({ introPrice: { price: 0.99, periodUnit: 'WEEK', periodNumberOfUnits: 1, cycles: 1 } })).toBe(0);
    expect(storeTrialDays({ introPrice: { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 } }, false)).toBe(0);
    expect(storeTrialDays(null)).toBe(0);
  });
});
