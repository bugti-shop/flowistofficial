import { Capacitor } from '@capacitor/core';

export function devicePlatform(platform = Capacitor.getPlatform(), userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  if (platform !== 'web') return platform;
  if (/Android/i.test(userAgent)) return 'android';
  if (/iPhone|iPad|iPod/i.test(userAgent) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return 'web';
}

export const showAppleSignIn = (platform = devicePlatform()) => platform !== 'android';
export const showLifetimeOffer = (platform = devicePlatform()) => platform !== 'ios';

// RevenueCat: only status 2 confirms eligibility; unknown/error is not a trial promise.
export const hasEligibleIntroTrial = (status: unknown) => status === 2;