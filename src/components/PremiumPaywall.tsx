import { displayKey, displayText, exampleHint } from '@/i18n/displayText';
import i18n from '@/i18n';
import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useInRouterContext } from 'react-router-dom';

// Safe navigate — falls back to window.location when the paywall renders
// outside <BrowserRouter> (during onboarding/landing).
function useSafeNavigate() {
  const inRouter = useInRouterContext();
  const navigate = inRouter ? useNavigate() : null;
  return (to: string) => {
    if (navigate) navigate(to);
    else { try { window.location.assign(to); } catch {} }
  };
}
import { useAccentTheme } from '@/hooks/useAccentTheme';
import { useDarkMode } from '@/hooks/useDarkMode';
import { themeCrownUrl } from '@/utils/themeLogo';
import { ACCENT_THEMES } from '@/utils/accentThemes';
import { useTranslation } from 'react-i18next';
import { Crown, Unlock, Bell, Gift, Check, X, Lock, CalendarDays, Clock, LayoutGrid, Blocks, Timer, BookOpen } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { useSubscription, ProductType, FREE_CAPACITY_LIMITS, SOFT_FREE_LIMITS, CAPACITY_LABELS } from '@/contexts/SubscriptionContext';
import { Capacitor } from '@capacitor/core';
import { Purchases, PurchasesPackage, PACKAGE_TYPE } from '@revenuecat/purchases-capacitor';
import { BILLING_CONFIG } from '@/lib/billing';
import { triggerTripleHeavyHaptic } from '@/utils/haptics';
import { supabase } from '@/lib/supabase';
import { getLocalLifetimeMax } from '@/utils/lifetimeCountersCloud';
import { storeTrialDays } from '@/lib/storeTrial';
import { showLifetimeOffer, hasEligibleIntroTrial } from '@/lib/platformOffers';
import { loadTasksFromDB, updateTaskInDB } from '@/utils/taskStorage';
import { formatDistanceToNow, isToday, isTomorrow } from 'date-fns';
import { format } from '@/i18n/dateFormat';




// Fallback prices (USD) used only when RevenueCat offerings aren't available (e.g. web)
const FALLBACK_PLANS: { id: ProductType; labelKey: string; price: string }[] = [
  { id: 'monthly', labelKey: 'onboarding.paywall.monthly', price: '$3.99' },
  { id: 'yearly', labelKey: 'onboarding.paywall.yearly', price: '$39.99' },
  { id: 'lifetime', labelKey: 'onboarding.paywall.lifetime', price: '$99.99' },
];

// Shared hook for plans and purchase logic
function usePaywallLogic() {
  const { t } = useTranslation();
  const { showPaywall, closePaywall, purchase, offerings, restorePurchases, isNewFreeUser, isPro, paywallFeature, getOfferings } = useSubscription();
  const [selectedPlan, setSelectedPlan] = useState<ProductType>('monthly');
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [adminError, setAdminError] = useState('');

  const [storePrices, setStorePrices] = useState<Partial<Record<ProductType, string>>>({});
  // Free-trial days the store reports per plan, and plans whose trial this buyer already used (App Store).
  const [storeTrials, setStoreTrials] = useState<Partial<Record<ProductType, number>>>({});
  const [trialUsed, setTrialUsed] = useState<Partial<Record<ProductType, boolean>>>({});
  const isNative = Capacitor.isNativePlatform();
  const lifetimeVisible = showLifetimeOffer();

  // Offerings may not contain every product. Fetch the same store products that
  // the purchase fallback uses; never show a USD estimate as an iOS price.
  // Prices are (re)requested every time the paywall opens and retried with
  // backoff while missing, so a slow or not-yet-ready store never leaves the
  // paywall stuck on "Price loading" until the app is restarted.
  const [priceAttempt, setPriceAttempt] = useState(0);
  useEffect(() => { if (!showPaywall) setPriceAttempt(0); }, [showPaywall]);
  useEffect(() => {
    if (!isNative || !showPaywall) return;
    let mounted = true;
    if (Capacitor.getPlatform() === 'ios') setTrialUsed({ monthly: true, yearly: true });
    if (priceAttempt > 0 || !offerings) void getOfferings();
    Purchases.getProducts({ productIdentifiers: (Object.keys(BILLING_CONFIG) as ProductType[]).filter(type => type !== 'lifetime' || lifetimeVisible).map(type => BILLING_CONFIG[type].productId) })
      .then(({ products }) => {
        if (!mounted) return;
        const prices: Partial<Record<ProductType, string>> = {};
        const trials: Partial<Record<ProductType, number>> = {};
        const ids: Partial<Record<ProductType, string>> = {};
        (Object.keys(BILLING_CONFIG) as ProductType[]).forEach(type => {
          const id = BILLING_CONFIG[type].productId.split(':')[0];
          const product = products.find(p => p.identifier === BILLING_CONFIG[type].productId || p.identifier === id || p.identifier?.startsWith(`${id}:`));
          if (product?.priceString) prices[type] = product.priceString;
          if (product && type !== 'lifetime') { trials[type] = storeTrialDays(product); ids[type] = product.identifier; }
        });
        setStorePrices(prev => ({ ...prev, ...prices }));
        setStoreTrials(prev => ({ ...prev, ...trials }));
        // The App Store lists an introductory offer even for people who already used it.
        if (Capacitor.getPlatform() === 'ios' && Object.keys(ids).length) {
          Purchases.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: Object.values(ids) })
            .then((result: Record<string, { status?: number }>) => {
              if (!mounted) return;
              const used: Partial<Record<ProductType, boolean>> = {};
              (Object.keys(ids) as ProductType[]).forEach(type => { used[type] = !hasEligibleIntroTrial(result?.[ids[type]!]?.status); });
              setTrialUsed(used);
            }).catch(() => {});
        }
      })
      .catch(() => { /* Offerings may still provide localized prices. */ });
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNative, showPaywall, priceAttempt]);

  const PLANS = useMemo(() => {
    const allPackages: PurchasesPackage[] = [];
    if (offerings?.current?.availablePackages) {
      allPackages.push(...offerings.current.availablePackages);
    }
    if (offerings?.all) {
      Object.values(offerings.all).forEach((offering: any) => {
        offering?.availablePackages?.forEach((p: PurchasesPackage) => {
          if (!allPackages.find(e => e.identifier === p.identifier)) {
            allPackages.push(p);
          }
        });
      });
    }

    const typeMap: Record<ProductType, PACKAGE_TYPE> = {
      monthly: PACKAGE_TYPE.MONTHLY,
      yearly: PACKAGE_TYPE.ANNUAL,
      lifetime: PACKAGE_TYPE.LIFETIME,
    };

    const findPrice = (type: ProductType): string | null => {
      const expectedId = BILLING_CONFIG[type].productId.split(':')[0];
      const pkg = allPackages.find(p => p.packageType === typeMap[type] && p.product?.identifier?.startsWith(expectedId))
        || allPackages.find(p => p.product?.identifier?.startsWith(expectedId));
      const product = pkg?.product;
      if (product?.priceString) {
        return product.priceString;
      }
      return storePrices[type] || null;
    };
    const findTrial = (type: ProductType): number => {
      if (type === 'lifetime' || (Capacitor.getPlatform() === 'ios' ? trialUsed[type] !== false : trialUsed[type])) return 0;
      const expectedId = BILLING_CONFIG[type].productId.split(':')[0];
      const pkg = allPackages.find(p => p.packageType === typeMap[type] && p.product?.identifier?.startsWith(expectedId))
        || allPackages.find(p => p.product?.identifier?.startsWith(expectedId));
      return storeTrialDays(pkg?.product) || storeTrials[type] || 0;
    };

    return FALLBACK_PLANS.filter(plan => plan.id !== 'lifetime' || lifetimeVisible).map(plan => ({
      ...plan,
      price: isNative ? findPrice(plan.id) : plan.price,
      trialDays: isNative ? findTrial(plan.id) : 0,
      period: { monthly: 'month', yearly: 'year', lifetime: 'one-time' }[plan.id],
    }));
  }, [offerings, storePrices, storeTrials, trialUsed, isNative, lifetimeVisible]);

  // The paywall that ends onboarding opens on a plan with a free trial when the store offers one.
  const trialPlan = PLANS.find(plan => plan.id === 'yearly' && plan.trialDays > 0) || PLANS.find(plan => plan.trialDays > 0);
  const trialPlanId = trialPlan?.id;
  useEffect(() => {
    if (showPaywall && paywallFeature === 'onboarding_complete' && trialPlanId) setSelectedPlan(trialPlanId);
  }, [showPaywall, paywallFeature, trialPlanId]);

  const currentPlan = PLANS.find(p => p.id === selectedPlan) || PLANS[0];
  const pricesMissing = isNative && PLANS.some(p => !p.price);
  const priceRetriesExhausted = pricesMissing && priceAttempt >= 6;
  useEffect(() => {
    if (!showPaywall || !pricesMissing || priceAttempt >= 6) return;
    const timer = window.setTimeout(() => setPriceAttempt(a => a + 1), Math.min(1500 * 2 ** priceAttempt, 15000));
    const onOnline = () => setPriceAttempt(a => a + 1);
    window.addEventListener('online', onOnline);
    return () => { window.clearTimeout(timer); window.removeEventListener('online', onOnline); };
  }, [showPaywall, pricesMissing, priceAttempt]);
  const retryPrices = () => setPriceAttempt(1);

  const purchaseNativeByProductId = async (productId: string): Promise<boolean> => {
    // Look up product via RevenueCat offerings first (preferred) then direct
    const offeringsNow = await Purchases.getOfferings();
    const allPackages: PurchasesPackage[] = [];
    if (offeringsNow?.current?.availablePackages) allPackages.push(...offeringsNow.current.availablePackages);
    if (offeringsNow?.all) {
      Object.values(offeringsNow.all).forEach((offering: any) => {
        offering?.availablePackages?.forEach((p: PurchasesPackage) => {
          if (!allPackages.find(e => e.identifier === p.identifier)) allPackages.push(p);
        });
      });
    }
    const shortId = productId.split(':')[0];
    const pkg = allPackages.find(p => p.product?.identifier === productId)
      || allPackages.find(p => p.product?.identifier === shortId)
      || allPackages.find(p => p.product?.identifier?.startsWith(shortId));
    if (pkg) {
      const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg });
      return !!customerInfo?.entitlements?.active && Object.keys(customerInfo.entitlements.active).length > 0;
    }
    // Fallback: direct store product
    const { products } = await Purchases.getProducts({ productIdentifiers: [productId, shortId] });
    const storeProduct = products.find(p => p.identifier === productId) || products.find(p => p.identifier === shortId) || products[0];
    if (!storeProduct) throw new Error(`Product ${productId} not found. Add it in App Store Connect / Play Console and RevenueCat.`);
    const { customerInfo } = await Purchases.purchaseStoreProduct({ product: storeProduct });
    return !!customerInfo?.entitlements?.active && Object.keys(customerInfo.entitlements.active).length > 0;
  };

  const handlePurchase = async (
    planOverride?: string,
    _extras?: { quantity?: number },
  ) => {
    const planType = (planOverride ?? selectedPlan) as ProductType;
    if (planType === 'lifetime' && !lifetimeVisible) return;
    setIsPurchasing(true);
    setAdminError('');
    try {
      const isNative = Capacitor.isNativePlatform();

      if (isNative) {
        const success = await purchase(planType);
        if (success) {
          closePaywall();
        } else {
          setAdminError(t('onboarding.paywall.purchaseCancelled'));
          setTimeout(() => setAdminError(''), 4000);
        }
      } else {
        // Web has no payment provider — subscriptions are sold in the mobile app only
        setAdminError(t('onboarding.paywall.webPurchaseUnavailable', 'Subscriptions are available in the Flowist mobile app'));
        setTimeout(() => setAdminError(''), 5000);
      }
    } catch (error: any) {
      if (error.code !== 'PURCHASE_CANCELLED' && !error.userCancelled) {
        console.error('Purchase failed:', error);
        setAdminError(`Purchase failed: ${error.message || 'Please try again.'}`);
        setTimeout(() => setAdminError(''), 5000);
      }
    } finally {
      setIsPurchasing(false);
    }
  };




  const handleRestore = async () => {
    setIsRestoring(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const success = await restorePurchases();
        if (success) {
          closePaywall();
        } else {
          setAdminError(t('onboarding.paywall.noActivePurchases'));
          setTimeout(() => setAdminError(''), 4000);
        }
      } else {
        // Web has no payment provider — restore happens in the mobile app
        setAdminError(t('onboarding.paywall.webRestoreUnavailable', 'Restore is available in the Flowist mobile app'));
        setTimeout(() => setAdminError(''), 5000);
      }
    } catch (error: any) {
      console.error('Restore failed:', error);
      setAdminError(error?.message || 'Restore failed.');
      setTimeout(() => setAdminError(''), 4000);
    } finally {
      setIsRestoring(false);
    }
  };

  // Soft-limit info derived from paywallFeature like "soft_limit_notes" / "soft_limit_tasks"
  // Single source of truth: SOFT_FREE_LIMITS in SubscriptionContext.
  const softLimitKind = paywallFeature?.startsWith('soft_limit_') ? paywallFeature.replace('soft_limit_', '') : null;
  const softLimitCount = softLimitKind && (SOFT_FREE_LIMITS as Record<string, number>)[softLimitKind];
  const softLimitMessage = softLimitKind && softLimitCount != null
    ? t(`onboarding.paywall.softLimit.${softLimitKind}`, { count: softLimitCount })
    : null;

  // Capacity-limit info derived from paywallFeature like "capacity_habits".
  // Single source of truth: FREE_CAPACITY_LIMITS + CAPACITY_LABELS in SubscriptionContext.
  const capacityKind = paywallFeature?.startsWith('capacity_') ? paywallFeature.replace('capacity_', '') : null;
  const capacityInfo = capacityKind && (FREE_CAPACITY_LIMITS as Record<string, number>)[capacityKind] != null
    ? {
        label: CAPACITY_LABELS[capacityKind as keyof typeof CAPACITY_LABELS]?.label ?? capacityKind,
        limit: (FREE_CAPACITY_LIMITS as Record<string, number>)[capacityKind],
        scope: (() => {
          const s = CAPACITY_LABELS[capacityKind as keyof typeof CAPACITY_LABELS]?.scope ?? '';
          return s && s !== 'total' ? ` ${s}` : '';
        })(),
      }
    : null;

  // Pro-feature dynamic message map
  const PRO_FEATURE_MESSAGES: Record<string, string> = {
    pro: i18n.t("auto.premiumUnlocksEveryAdvancedTool_aeb50", "Premium unlocks every advanced tool and higher free-plan limit."),
    daily_free_reminder: 'Upgrade to Premium for unlimited access across notes, tasks, habits, and tools.',
    onboarding_skip: 'Upgrade to Premium to start with every advanced feature unlocked.',
    onboarding_complete: trialPlan
      ? t('paywall.unlockTrial', 'Unlock your {{days}}-day free trial. Cancel any time before it ends and you pay nothing.', { days: trialPlan.trialDays })
      : 'Upgrade to Premium to keep building without limits.',
    linkedin_formatter: 'LinkedIn Text Formatter is a Premium feature. Upgrade to unlock polished posts.',
    note_templates: 'Note Templates are a Premium feature. Upgrade to save time with templates.',
    app_lock: 'App Lock is a Premium feature. Upgrade to protect your workspace.',
    notes_type_visibility: 'Note Type Visibility is a Premium feature. Upgrade to customize your notes.',
    notes_settings: 'Advanced Notes Settings are Premium. Upgrade to customize your editor.',
    tasks_settings: 'Advanced Tasks Settings are Premium. Upgrade to customize task defaults.',
    quick_add: 'Quick Add is a Premium feature. Upgrade to capture faster.',
    multiple_tasks: 'Adding multiple tasks at once is Premium. Upgrade to batch-create tasks.',
    location_reminders: 'Location Reminders are Premium. Upgrade to unlock smart reminders.',
    task_status: 'Task Status is a Premium feature. Upgrade to track work more clearly.',
    view_mode_status_board: 'Status Board view is Premium. Upgrade to unlock advanced task layouts.',
    view_mode_progress: 'Progress view is Premium. Upgrade to see deeper progress tracking.',
    view_mode_priority: 'Priority Board view is Premium. Upgrade to unlock advanced task layouts.',
    view_mode_history: 'History view is Premium. Upgrade to unlock task history.',
    dark_mode: 'Dark Mode customization is Premium. Upgrade to unlock more themes.',
    smart_lists: 'Smart Lists are Premium. Upgrade to unlock advanced task filtering.',
    time_tracking: 'Time Tracking is Premium. Upgrade to track time on tasks and notes.',
    extract_features: 'Extract features are Premium. Upgrade to extract tasks and notes faster.',
    backup: 'Backup is Premium. Upgrade to protect and export your data.',
    deadline_escalation: 'Deadline Escalation is Premium. Upgrade to unlock stronger reminders.',
    deadline: 'Deadlines are Premium. Upgrade to plan tasks with deadlines.',
    pin_feature: 'Pinning is Premium. Upgrade to keep important items on top.',
    extra_folders: 'Extra folders are Premium. Upgrade for more organization.',
    extra_sections: 'Extra sections are Premium. Upgrade for more task structure.',
    file_attachments: 'File attachments are Premium. Upgrade to attach files to tasks.',
    customize_navigation: 'Customize Navigation is Premium. Upgrade to personalize the app.',
    sketch_collab: 'Sketch collaboration is Premium. Upgrade to collaborate on sketches.',
    urgent_reminder: 'Urgent reminders are Premium. Upgrade to unlock stronger reminders.',
    team_collaboration: 'Team collaboration is Premium. Upgrade to work with others.',
    ai_dictation: 'AI Dictation is Premium. Upgrade to capture notes and tasks with AI.',
    reading_mode: 'Reading Mode is a Pro feature. Upgrade to unlock.',
    image_attachment: 'Image attachments are a Pro feature. Upgrade to attach images.',
    extract_tasks_image: 'Extracting tasks from images is a Pro feature.',
    extract_tasks_text: 'Extracting tasks from text is a Pro feature.',
    extract_note_image: 'Extracting notes from images is a Pro feature.',
    extract_pdf: 'PDF extract is a Pro feature.',
    block_image: 'Image block is a Pro feature.',
    block_file: 'File block is a Pro feature.',
    block_template: 'Template block is a Pro feature.',
    block_toggle: 'Toggle block is a Pro feature.',
    block_callout: 'Callout block is a Pro feature.',
    batch_section: 'Batch Section is a Pro feature.',
    batch_priority: 'Batch Priority is a Pro feature.',
    batch_folder: 'Batch Folder is a Pro feature.',
    batch_due_date: 'Batch Due Date is a Pro feature.',
    batch_status: 'Batch Status change is a Pro feature.',
    dark_theme_extra: 'Extra dark themes are a Pro feature.',
    calendar_view_week: 'Week view is a Pro feature.',
    calendar_view_day: 'Day view is a Pro feature.',
    calendar_view_agenda: 'Agenda view is a Pro feature.',
    calendar_view_year: 'Year view is a Pro feature.',
    calendar_view_3day: '3-Day view is a Pro feature.',
    smart_list_pro: 'Advanced Smart Lists are a Pro feature.',
    notes_settings_advanced: 'This advanced notes setting is Pro.',
    tasks_default_advanced: 'This advanced tasks setting is Pro.',
    note_type_visibility_advanced: 'Hiding more note types is a Pro feature.',
    widget_section_tasks: 'This widget requires Pro. Individual Notes, Individual Tasks, Add Notes and Notes List are free.',
    premium_widgets: 'This widget requires Pro. Individual Notes, Individual Tasks, Add Notes and Notes List are free.',
    accent_themes: 'This accent is a Pro feature. Default Crimson and Mocha Brown are free.',
    task_history: 'Task History details are a Pro feature.',
  };
  const genericFeatureMessage = paywallFeature && !paywallFeature.startsWith('capacity_') && !paywallFeature.startsWith('soft_limit_')
    ? `${paywallFeature.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())} is a Premium feature. Upgrade to unlock.`
    : null;
  const proFeatureMessage = paywallFeature && PRO_FEATURE_MESSAGES[paywallFeature]
    ? PRO_FEATURE_MESSAGES[paywallFeature]
    : genericFeatureMessage;

  const capacityMessage = capacityInfo
    ? `You've reached the Free plan limit of ${capacityInfo.limit} ${capacityInfo.label}${capacityInfo.scope}. Upgrade to Premium for unlimited.`
    : proFeatureMessage;

  // Lifetime usage counts for the always-on usage banner.
  const [usageCounts] = useState(() => ({
    notes: getLocalLifetimeMax('notes'),
    tasks: getLocalLifetimeMax('tasks'),
  }));
  const usageBanner = (usageCounts.notes > 0 || usageCounts.tasks > 0)
    ? t('paywall.usageBanner', "You've created {{notes}} notes & {{tasks}} tasks. Unlock unlimited.", {
        notes: usageCounts.notes,
        tasks: usageCounts.tasks,
      })
    : null;
  const trialExpiredMessage = paywallFeature === 'trial_expired'
    ? t('paywall.trialExpired', 'Your 3-day free trial has ended. Unlock unlimited to keep creating.')
    : null;

  return {
    t, showPaywall, closePaywall, isNewFreeUser, isPro, selectedPlan, setSelectedPlan, isPurchasing, isRestoring,
    adminError,
    PLANS, currentPlan, handlePurchase, handleRestore, priceRetriesExhausted, retryPrices,
    softLimitMessage,
    usageBanner, trialExpiredMessage, capacityMessage: capacityMessage || softLimitMessage || trialExpiredMessage || proFeatureMessage,
  };
}


// Footer: Restore + legal links (shared across variants)
function PaywallFooter({ logic }: { logic: ReturnType<typeof usePaywallLogic> }) {
  const { t, isRestoring, handleRestore, adminError } = logic;
  return (
    <div className="flex flex-col items-center gap-2 mt-3">
      {adminError && <p className="text-xs" style={{ color: 'hsl(0 84.2% 60.2%)' }}>{adminError}</p>}
      <div className="flex items-center gap-3">
        <button onClick={handleRestore} disabled={isRestoring} className="text-xs underline disabled:opacity-50" style={{ color: 'hsl(0 0% 45.1%)' }}>
          {isRestoring ? t('onboarding.paywall.restoring') : t('onboarding.paywall.restorePurchase')}
        </button>
      </div>
      <div className="flex items-center gap-3 mt-3">
        <a
          href="/terms-and-conditions"
          className="text-[11px] underline"
          style={{ color: 'hsl(0 0% 45.1%)' }}
        >
          {t('paywall.terms', 'Terms & Conditions')}
        </a>
        <span className="text-[11px]" style={{ color: 'hsl(0 0% 45.1%)' }}>•</span>
        <a
          href="/privacy-policy"
          className="text-[11px] underline"
          style={{ color: 'hsl(0 0% 45.1%)' }}
        >
          {t('paywall.privacy', 'Privacy Policy')}
        </a>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   Paywall — Black & Flowist Red (hsl(var(--primary)))
   ═══════════════════════════════════════════ */
const PRO_BLUE = 'hsl(var(--primary))';

const FEATURE_ROWS: { label: string; free: string | 'x' | 'check'; pro: string | 'check' }[] = [
  { get label() { return i18n.t("auto.eisenhowerMatrix_623ec", "Eisenhower Matrix"); }, free: 'x', pro: 'check' },
  { get label() { return i18n.t("auto.blocks_54c45", "Blocks"); }, free: 'x', pro: 'check' },
  { get label() { return i18n.t("auto.appLock_155f0", "App Lock"); }, free: 'x', pro: 'check' },
  { get label() { return i18n.t("auto.batchTasksAdd_083e7", "Batch Tasks Add"); }, free: 'x', pro: 'check' },
  { get label() { return i18n.t("auto.countdownTimer_cab73", "Countdown Timer"); }, free: 'x', pro: 'check' },
  { get label() { return i18n.t("auto.versionHistory_6974a", "Version History"); }, free: 'x', pro: 'check' },
  { get label() { return i18n.t("auto.readingMode_7f1c1", "Reading Mode"); }, free: 'x', pro: 'check' },
  { get label() { return i18n.t("auto.mention_cce2a", "@ Mention"); }, free: 'x', pro: 'check' },
];

const CAPACITY_ROWS: { label: string; free: string; pro: string }[] = [
  { get label() { return i18n.t("auto.notes_70440", "Notes"); }, free: '30', get pro() { return i18n.t("auto.unlimited_b8bef", "Unlimited"); } },
  { get label() { return i18n.t("auto.noteFolders_fc0e8", "Note Folders"); }, free: '5', get pro() { return i18n.t("auto.unlimited_b8bef", "Unlimited"); } },
  { get label() { return i18n.t("auto.taskFolders_4214a", "Task Folders"); }, free: '5', get pro() { return i18n.t("auto.unlimited_b8bef", "Unlimited"); } },
  { get label() { return i18n.t("auto.tasks_090ec", "Tasks"); }, get free() { return i18n.t("auto.38PerFolder_9610f", "38 per folder"); }, get pro() { return i18n.t("auto.unlimited_b8bef", "Unlimited"); } },
  { get label() { return i18n.t("auto.sections_7ff5a", "Sections"); }, get free() { return i18n.t("auto.3PerFolder_6c711", "3 per folder"); }, get pro() { return i18n.t("auto.unlimited_b8bef", "Unlimited"); } },
  { get label() { return i18n.t("auto.habits_45ab3", "Habits"); }, free: String(FREE_CAPACITY_LIMITS.habits), get pro() { return i18n.t("auto.unlimited_b8bef", "Unlimited"); } },
  { get label() { return i18n.t("auto.countdowns_2de64", "Countdowns"); }, free: '2', get pro() { return i18n.t("auto.unlimited_b8bef", "Unlimited"); } },
  { get label() { return i18n.t("auto.reminders_ae8c3", "Reminders"); }, get free() { return i18n.t("auto.1PerTask_10984", "1 per task"); }, get pro() { return i18n.t("auto.unlimited_b8bef", "Unlimited"); } },
  { get label() { return i18n.t("auto.widgets_bf8a6", "Widgets"); }, get free() { return i18n.t("auto.individualNoteTaskAddNotes_b7183", "Individual Note/Task, Add Notes, Notes List"); }, get pro() { return i18n.t("auto.allWidgets_54f8d", "All widgets"); } },
  { get label() { return i18n.t("auto.attachments_6771a", "Attachments"); }, get free() { return displayText('1/day'); }, get pro() { return displayText('200/day'); } },
  { get label() { return i18n.t("auto.calendarView_8b0ed", "Calendar View"); }, get free() { return i18n.t("auto.monthOnly_27d1f", "Month only"); }, get pro() { return i18n.t("auto.monthWeek3Day_6ed13", "Month/Week/3-Day"); } },
  { get label() { return i18n.t("auto.themes_94d51", "Themes"); }, get free() { return i18n.t("auto.defaultMochaBrown_9a91d", "Default + Mocha Brown"); }, get pro() { return i18n.t('localization.allAccents', 'All {{count}} accents', { count: ACCENT_THEMES.length }); } },
  { get label() { return i18n.t("auto.taskHistory_e5685", "Task History"); }, get free() { return i18n.t("auto.blurredPreview_804e6", "Blurred preview"); }, get pro() { return i18n.t("auto.fullLifetimeHistory_0a66b", "Full lifetime history"); } },
];

function Cell({ value, pro }: { value: string; pro?: boolean }) {
  if (value === 'check') {
    return (
      <div className="w-4 h-4 rounded-full flex items-center justify-center mx-auto" style={{ background: PRO_BLUE }}>
        <Check size={9} strokeWidth={3.25} color="#fff" />
      </div>
    );
  }
  if (value === 'x') {
    return <span className="block text-center text-base font-bold" style={{ color: '#5a5a5a' }}>—</span>;
  }
  return (
    <span className="block text-center text-[11.25px] font-semibold whitespace-pre-line leading-tight"
      style={{ color: pro ? PRO_BLUE : '#bdbdbd' }}>
      {displayText(value)}
    </span>
  );
}

const TABLE_COLS = 'grid-cols-[minmax(0,1.5fr)_minmax(70px,1fr)_minmax(90px,1.2fr)]';

function ComparisonTable({ rows, title, onRowClick }: { rows: { label: string; free: string; pro: string }[]; title?: string; onRowClick?: () => void }) {
  useTranslation();
  return (
    <div className="w-full">
      {title && (
        <h2 className="text-[15.5px] font-bold mb-1.5 px-1" style={{ color: PRO_BLUE, fontFamily: "'Nunito', sans-serif" }}>{title}</h2>
      )}
      <div className="rounded-xl overflow-hidden w-full" style={{ background: '#161616', border: '1px solid #262626' }}>
        <div className={`grid ${TABLE_COLS} items-center px-2.5 py-2`}>
          <span className="text-[12px] font-bold text-white">{i18n.t("auto.benefits_927f4", "Benefits")}</span>
          <span className="text-center text-[11px] font-semibold inline-flex items-center justify-center gap-1" style={{ color: '#bdbdbd' }}>
            <Crown size={10} color="#bdbdbd" /> {i18n.t("auto.free_75f52", "Free")}
          </span>
          <span className="text-center text-[11px] font-semibold inline-flex items-center justify-center gap-1" style={{ color: PRO_BLUE }}>
            <Crown size={10} fill={PRO_BLUE} color={PRO_BLUE} /> {i18n.t("auto.premium_6c2f2", "Premium")}
          </span>
        </div>
        {rows.map((row) => (
          <button
            key={row.label}
            type="button"
            onClick={onRowClick}
            className={`w-full grid ${TABLE_COLS} items-center px-2.5 py-2 text-left active:bg-white/[0.04] transition-colors`}
            style={{ borderTop: '1px solid #262626' }}>
            <span className="flex items-center gap-1.5 text-[12px] text-white font-medium leading-snug pr-2">
              <Crown size={10} fill={PRO_BLUE} color={PRO_BLUE} className="flex-shrink-0" />
              <span className="truncate">{row.label}</span>
            </span>
            <div className="flex items-center justify-center"><Cell value={row.free} /></div>
            <div className="flex items-center justify-center"><Cell value={row.pro} pro /></div>
          </button>
        ))}
      </div>
    </div>
  );
}

// Hero — single Premium Crown image (carousel disabled per design).
const HERO_SLIDES = [
  { title: 'Upgrade to Flowist Master Plan', get subtitle() { return i18n.t("auto.unlockPremiumFeaturesAcrossAll_3fbcd", "Unlock premium features across all platforms"); } },
];

const USER_COMMENTS: { tag: string; title: string; body: string }[] = [
  {
    tag: 'Notes & Tasks',
    title: 'Replaced 4 apps in one day',
    body: "I deleted my notepad, to-do app, calendar, and Pomodoro timer after installing Flowist. Everything is in one place, and it works offline. I didn't realize how much app-switching was killing my focus until I stopped doing it.",
  },
  {
    tag: 'Focus Timer',
    title: 'Finally finishing what I start',
    body: 'The Pomodoro timer changed how I study. I sit down, start a session, and actually finish my work. The session history shows me exactly how many productive hours I put in, which is weirdly motivating. Worth it just for this feature alone.',
  },
  {
    tag: 'Privacy',
    title: 'No account. No cloud. Just works.',
    body: "I've tried every productivity app and they all want my email, cloud sync, and a monthly subscription before I can even make a note. Flowist just opens and works. My data stays on my phone. That alone made me a loyal user.",
  },
  {
    tag: 'Students',
    title: 'My entire semester lives here',
    body: 'Lecture notes, assignment deadlines, exam countdowns, habit streaks, Flowist holds all of it. I used to have a separate app for each. Now I open one app in the morning and I know exactly what my day looks like.',
  },
];

function Stars() {
  useTranslation();
  return (
    <span className="inline-flex items-center gap-[2px]" aria-label={i18n.t("auto.5OutOf5Stars_daf4c", "5 out of 5 stars")}>
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} width="12" height="12" viewBox="0 0 24 24" fill="#f5a524">
          <path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.7 7-6.3-3.8L5.7 21l1.7-7L2 9.5l7.1-.6L12 2z" />
        </svg>
      ))}
    </span>
  );
}

function UserComments() {
  useTranslation();
  return (
    <div className="mt-6">
      <h2 className="text-[15.5px] font-bold mb-2 px-1" style={{ color: PRO_BLUE, fontFamily: "'Nunito', sans-serif" }}>
        {i18n.t("auto.userComments_82705", "User Comments")}
      </h2>
      <div className="flex flex-col gap-2.5">
        {USER_COMMENTS.map((c) => (
          <div key={c.title} className="rounded-xl px-3.5 py-3" style={{ background: '#161616', border: '1px solid #262626' }}>
            <span className="inline-block text-[10.5px] font-semibold px-2 py-[2px] rounded-full mb-2"
              style={{ background: 'hsl(var(--primary) / .133)', color: PRO_BLUE }}>
              {displayText(c.tag)}
            </span>
            <div className="flex items-start justify-between gap-3 mb-1.5">
              <h3 className="text-[13.5px] font-bold text-white leading-snug">{displayText(c.title)}</h3>
              <Stars />
            </div>
            <p className="text-[12.25px] leading-relaxed" style={{ color: '#c9c9c9' }}>{displayText(c.body)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}


function PaywallScreen({ logic }: { logic: ReturnType<typeof usePaywallLogic> }) {
  useTranslation();
  const { accentTheme } = useAccentTheme();
  const { isDarkMode } = useDarkMode();
  const heroCrown = themeCrownUrl(accentTheme, isDarkMode);
  const { t, selectedPlan, setSelectedPlan, isPurchasing, PLANS, currentPlan, handlePurchase, closePaywall, handleRestore, isRestoring, adminError, capacityMessage } = logic;
  const isLifetime = currentPlan.id === 'lifetime';

  const current = HERO_SLIDES[0];

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyPointer = body.style.pointerEvents;
    html.style.overflow = 'hidden';

    // One-shot neutralize on mount. Radix Dialog/Sheet leftovers can set
    // body { pointer-events: none } / data-scroll-locked, which would block
    // taps inside the paywall on Android WebView. We clear once here and let
    // RadixPointerEventsRescue's own poll keep body clean afterwards.
    // Previously a MutationObserver here was rewriting body.style on every
    // mutation, which — combined with RadixPointerEventsRescue's observer —
    // caused a chatty DOM-write loop that could starve tap-event processing
    // on Android WebView (nothing clickable, only scrollable).
    if (body.style.pointerEvents === 'none') body.style.pointerEvents = '';
    if (body.hasAttribute('data-scroll-locked')) body.removeAttribute('data-scroll-locked');
    body.style.removeProperty('margin-right');
    body.style.removeProperty('overflow');

    return () => {
      html.style.overflow = previousHtmlOverflow;
      body.removeAttribute('data-scroll-locked');
      body.style.removeProperty('margin-right');
      if (previousBodyOverflow && previousBodyOverflow !== 'hidden') body.style.overflow = previousBodyOverflow;
      else body.style.removeProperty('overflow');
      if (previousBodyPointer && previousBodyPointer !== 'none') body.style.pointerEvents = previousBodyPointer;
      else body.style.removeProperty('pointer-events');
    };
  }, []);

  return createPortal((
    <div data-flowist-paywall="open" className="premium-paywall fixed inset-0 z-[99999] flex flex-col overflow-hidden"
      style={{
        background: '#000',
        color: '#fff',
        fontFamily: "'Nunito Sans', sans-serif",
        height: '100dvh',
        maxHeight: '100dvh',
        touchAction: 'auto',
        pointerEvents: 'auto',
        // Force our own stacking context so nothing behind the paywall (Radix
        // focus guards, tour popovers, etc.) can accidentally stack over it
        // on Android WebView.
        isolation: 'isolate',
        // Eliminate the 300 ms tap delay some Android WebView versions still
        // apply inside fixed full-screen overlays.
        WebkitTapHighlightColor: 'rgba(0,0,0,0)',
      }}>

          <button onClick={closePaywall} aria-label={i18n.t("auto.close_bbfa7", "Close")}
            className="absolute z-30 h-11 w-11 rounded-full flex items-center justify-center active:scale-95"
            style={{
              top: 'calc(var(--safe-top, 0px) + 8px)',
              left: 10,
              background: 'rgba(0,0,0,0.55)',
              color: '#fff',
              backdropFilter: 'blur(8px)',
            }}>
            <X size={26} strokeWidth={2.75} />
          </button>

      <div className="flex-1 min-h-0 overflow-y-scroll overscroll-contain"
        style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', pointerEvents: 'auto', paddingBottom: 'calc(260px + var(--safe-bottom, 0px))' }}>

        {/* Hero */}
        <div
          className="relative w-full overflow-hidden select-none"
          style={{ aspectRatio: '16 / 10', background: '#05060c' }}
        >
          <img src={heroCrown} alt="" draggable={false} decoding="async" fetchPriority="high" loading="eager" width={800} height={500} className="w-full h-full object-contain pointer-events-none" style={{ padding: '8px 0 4px', contentVisibility: 'auto' }} />
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 60%, rgba(0,0,0,0.95) 100%)' }} />



          <div className="absolute left-0 right-0 bottom-0 px-4 pb-1.5 text-left z-20 pointer-events-none">
            <h2 className="text-[19px] leading-tight font-black tracking-tight text-white drop-shadow-lg" style={{ fontFamily: "'Nunito', sans-serif" }}>{displayText(current.title)}</h2>
            <p className="text-[11.5px] text-white/80 mt-0.5 drop-shadow">{displayText(current.subtitle)}</p>
          </div>
        </div>

        <div className="px-3 pt-4 pb-4">
          <h2 className="text-[15.5px] font-bold mb-1.5 px-1" style={{ color: PRO_BLUE, fontFamily: "'Nunito', sans-serif" }}>
            {i18n.t("auto.premiumBenefits_5fe6d", "Premium Benefits")}
          </h2>
          {capacityMessage && (
            <div className="mb-3 rounded-xl px-3.5 py-2.5 flex items-start gap-2"
              style={{ background: 'hsl(var(--primary) / .122)', border: `1px solid ${PRO_BLUE}66` }}>
              <Crown size={16} color={PRO_BLUE} className="mt-0.5 flex-shrink-0" />
              <p className="text-[13px] font-semibold leading-snug" style={{ color: '#fff' }}>{capacityMessage}</p>
            </div>
          )}
          <ComparisonTable rows={FEATURE_ROWS as any} onRowClick={() => triggerTripleHeavyHaptic()} />

          <div className="mt-6">
            <ComparisonTable rows={CAPACITY_ROWS} title={i18n.t("auto.10xCapacity_8d0fd", "10x Capacity")} onRowClick={() => triggerTripleHeavyHaptic()} />
          </div>

          <UserComments />

          {/* ── Plan Selector (monthly / yearly / lifetime) ── */}
          <h2 className="text-[17px] font-bold mb-2 mt-6" style={{ color: PRO_BLUE, fontFamily: "'Nunito', sans-serif" }}>
            {i18n.t("auto.selectYourPlan_0b1dc", "Select Your Plan")}
          </h2>
          <div className={`grid ${PLANS.length === 2 ? 'grid-cols-2' : 'grid-cols-3'} gap-2.5 pt-3`}>
            {PLANS.map((plan) => {
              const active = selectedPlan === plan.id;
              return (
                 <Button
                   type="button"
                   variant="ghost"
                  key={plan.id}
                  onClick={() => { triggerTripleHeavyHaptic(); setSelectedPlan(plan.id); }}
                   className="relative h-auto rounded-md px-2 py-3 flex flex-col items-center justify-center text-center transition-all active:scale-[0.97] min-h-[76px] whitespace-normal"
                  style={{
                    background: active ? 'hsl(var(--primary) / .094)' : '#141414',
                    border: `1.5px solid ${active ? PRO_BLUE : '#262626'}`,
                  }}>
                  {active && (
                    <span className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full flex items-center justify-center"
                      style={{ background: PRO_BLUE }}>
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    </span>
                  )}
                  <p className="text-[13.5px] font-black text-white leading-tight">
                    {t(plan.labelKey)}
                  </p>
                   <p className="text-[18px] font-extrabold mt-1 leading-tight text-white">
                     {plan.price ?? '—'}
                  </p>
                   <p className="text-[11px] font-medium text-white/70">
                     {displayText(plan.id === 'lifetime' ? 'one-time' : plan.id === 'yearly' ? 'per year' : 'per month')}
                   </p>
                 </Button>
              );
            })}
          </div>

           <p className="mt-4 text-[12px] leading-snug text-white/70">
             {currentPlan?.price
               ? isLifetime
                 ? i18n.t("auto.oneTimePurchaseYoursForever_d4a20", "One-time purchase. Yours forever. No auto-renewal.")
                 : i18n.t(displayKey('Auto-renews at {{price}} per {{period}} until cancelled. Cancel anytime in {{store}} subscription settings.'), { price: currentPlan.price, period: displayText(currentPlan.period), store: Capacitor.getPlatform() === 'ios' ? 'App Store' : Capacitor.getPlatform() === 'android' ? 'Google Play' : displayText('your account') })
               : logic.priceRetriesExhausted
                 ? <button type="button" onClick={logic.retryPrices} className="underline font-semibold" style={{ color: PRO_BLUE }}>{i18n.t("auto.couldnTReachTheStore_ba1f3", "Couldn't reach the store. Tap to retry.")}</button>
                 : i18n.t("auto.storePriceIsLoading_a360b", "Store price is loading.")}
           </p>

          <div className="mt-5 flex flex-col items-center gap-2">
            {Capacitor.isNativePlatform() && (
              <button onClick={handleRestore} disabled={isRestoring}
                className="w-full rounded-xl py-2.5 text-[13px] font-semibold active:opacity-80"
                style={{ background: 'transparent', border: `1.5px solid ${PRO_BLUE}`, color: PRO_BLUE }}>
                {isRestoring ? t('onboarding.paywall.restoring') : i18n.t("auto.restore_3cbe6", "Restore")}
              </button>
            )}
          </div>

          {adminError && <p className="text-xs text-center mt-3" style={{ color: '#f87171' }}>{adminError}</p>}

          <div className="flex items-center gap-3 justify-center mt-5">
            <a href="/terms-and-conditions"
              className="text-[10.5px] underline" style={{ color: '#777' }}>
              {t('paywall.terms', 'Terms & Conditions')}
            </a>
            <span className="text-[10.5px]" style={{ color: '#555' }}>•</span>
            <a href="/privacy-policy"
              className="text-[10.5px] underline" style={{ color: '#777' }}>
              {t('paywall.privacy', 'Privacy Policy')}
            </a>
          </div>
          <p className="text-center text-[11px] font-semibold mt-2" style={{ color: '#9a9a9a' }}>
            {isLifetime ? i18n.t("auto.payOnceYoursForever_3b053", "Pay Once · Yours Forever") : i18n.t("auto.noCommitmentCancelAnytime_2b886", "No Commitment, Cancel Anytime")}
          </p>
        </div>

      </div>

      {/* Sticky bottom CTA */}
       <div className="absolute left-0 right-0 px-4 pt-3 pointer-events-auto text-center"
        style={{
          bottom: 'max(var(--safe-bottom, 0px), 10px)',
          background: 'linear-gradient(to top, #000 70%, rgba(0,0,0,0))',
        }}>
         <p className="text-[11px] font-semibold text-white/70">
           {t(currentPlan.labelKey)} · {isLifetime ? i18n.t("auto.payOnce_59dca", "Pay once") : i18n.t('localization.billed', 'Billed every {{period}}', { period: displayText(currentPlan.period) })}
         </p>
         <p className="text-[30px] leading-tight font-black text-white" aria-live="polite">
           {currentPlan.price ?? i18n.t("auto.priceLoading_ce4aa", "Price loading…")}
         </p>
         <p className="text-[11px] text-white/70 mb-2">
           {isLifetime ? i18n.t("auto.oneTimePurchaseNoAuto_769db", "One-time purchase · No auto-renewal.") : currentPlan.trialDays > 0 ? t('paywall.trialThen', 'Free for {{days}} days, then this price. Auto-renews until cancelled.', { days: currentPlan.trialDays }) : i18n.t("auto.autoRenewsAtThisPrice_b7c05", "Auto-renews at this price until cancelled.")}
         </p>
        {(() => {
          const ctaLabel = isPurchasing
            ? t('onboarding.paywall.processing')
            : !isLifetime && currentPlan.trialDays > 0
              ? t('paywall.startTrial', 'Start {{days}}-day free trial', { days: currentPlan.trialDays })
            : isLifetime
              ? i18n.t('localization.buyLifetime', 'Buy Lifetime · {{price}}', { price: currentPlan.price ?? displayText('Price loading…') })
              : i18n.t('localization.subscribe', 'Subscribe · {{price}} per {{period}}', { price: currentPlan.price ?? displayText('Price loading…'), period: displayText(currentPlan.period) });


          const onCta = () => {
            triggerTripleHeavyHaptic();
            handlePurchase(selectedPlan);
          };

          return (
             <Button onClick={onCta} disabled={isPurchasing || !currentPlan.price} size="lg"
              className="w-full h-12 text-base font-semibold">
              {ctaLabel}
            </Button>
          );
        })()}
      </div>
    </div>
  ), document.body);
}

/* ═══════════════════════════════════════════
   MAIN EXPORT
   ═══════════════════════════════════════════ */
export const PremiumPaywall = () => {
  const logic = usePaywallLogic();
  if (!logic.showPaywall) return null;
  return (
    <div data-flowist-paywall="open" style={{ display: 'contents' }}>
      <PaywallScreen logic={logic} />
    </div>
  );
};
