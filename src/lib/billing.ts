// Billing Configuration - Product and entitlement identifiers for RevenueCat

import { Capacitor } from '@capacitor/core';

// Entitlement identifier - matches RevenueCat dashboard
export const ENTITLEMENT_ID = 'Pro';

// Product identifiers - matches RevenueCat dashboard and store products
const IS_IOS = Capacitor.getPlatform() === 'ios';

export const BILLING_CONFIG = IS_IOS ? {
  monthly: {
    productId: 'com.flowist.app.month',
  },
  yearly: {
    productId: 'com.flowist.app.year',
  },
  lifetime: {
    productId: 'com.flowist.app.lifetime',
  },
} as const : {
  monthly: {
    productId: 'npd_mo:npd-mo',
    basePlanId: 'npd-mo',
  },
  yearly: {
    productId: 'npd_yr:npd-yearly-plan',
    basePlanId: 'npd-yearly-plan',
  },
  lifetime: {
    productId: 'flowist_lifetime:flowist-lifetime-buy',
    purchaseOptionId: 'flowist-lifetime-buy',
  },
} as const;

export type PlanType = keyof typeof BILLING_CONFIG;

export interface SubscriptionProduct {
  productId: string;
  basePlanId?: string;
  purchaseOptionId?: string;
}

export const getSubscriptionDetails = (plan: PlanType): SubscriptionProduct => {
  return BILLING_CONFIG[plan];
};

// USD fallbacks are for web display only. Native prices always come from the store.
export const PRICING_DISPLAY = {
  monthly: {
    price: '$3.99',
    period: 'month',
    displayPrice: '$3.99/mo',
  },
  yearly: {
    price: '$39.99',
    period: 'year',
    displayPrice: '$39.99/yearly',
  },
  lifetime: {
    price: '$99.99',
    period: 'one-time',
    displayPrice: '$99.99 one-time',
  },
} as const;

export const isNativePlatform = (): boolean => {
  return Capacitor.isNativePlatform();
};
