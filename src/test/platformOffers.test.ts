import { describe, expect, it } from 'vitest';
import { devicePlatform, showAppleSignIn, showLifetimeOffer, hasEligibleIntroTrial } from '@/lib/platformOffers';

describe('platform-specific sign-in and paywall', () => {
  it('hides Apple sign-in for native and browser Android users', () => {
    expect(showAppleSignIn(devicePlatform('android', ''))).toBe(false);
    expect(showAppleSignIn(devicePlatform('web', 'Mozilla Android'))).toBe(false);
    expect(showAppleSignIn('ios')).toBe(true);
    expect(showAppleSignIn('web')).toBe(true);
  });
  it('hides the Lifetime offer only on iOS', () => {
    expect(showLifetimeOffer(devicePlatform('ios', ''))).toBe(false);
    expect(showLifetimeOffer(devicePlatform('web', 'Mozilla iPhone'))).toBe(false);
    expect(showLifetimeOffer('android')).toBe(true);
    expect(showLifetimeOffer('web')).toBe(true);
  });
  it('shows an iOS introductory trial only for confirmed eligible buyers', () => {
    expect(hasEligibleIntroTrial(2)).toBe(true);
    for (const status of [0, 1, 3, undefined, null]) expect(hasEligibleIntroTrial(status)).toBe(false);
  });
});