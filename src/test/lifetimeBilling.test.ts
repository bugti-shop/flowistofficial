import { describe, expect, it } from 'vitest';
import { BILLING_CONFIG, PRICING_DISPLAY, getSubscriptionDetails } from '@/lib/billing';

describe('Lifetime purchase', () => {
  it('uses the requested $99.99 one-time USD base price', () => {
    expect(PRICING_DISPLAY.lifetime.price).toBe('$99.99');
    expect(PRICING_DISPLAY.lifetime.period).toBe('one-time');
  });

  it('uses the configured Google Play Lifetime product and purchase option', () => {
    expect(BILLING_CONFIG.lifetime.productId).toBe('flowist_lifetime:flowist-lifetime-buy');
    expect(getSubscriptionDetails('lifetime').purchaseOptionId).toBe('flowist-lifetime-buy');
  });

  it('keeps Lifetime separate from renewing subscriptions', () => {
    expect(BILLING_CONFIG.lifetime.productId).not.toBe(BILLING_CONFIG.monthly.productId);
    expect(BILLING_CONFIG.lifetime.productId).not.toBe(BILLING_CONFIG.yearly.productId);
    expect(PRICING_DISPLAY.lifetime.displayPrice).toBe('$99.99 one-time');
  });
});
