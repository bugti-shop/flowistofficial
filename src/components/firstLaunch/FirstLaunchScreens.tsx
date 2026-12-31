import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import onboarding from './onboarding.html?raw';
import { launchText as displayText } from './translations';
import { buildLaunchDocument } from './launchDocument';
import { showAppleSignIn } from '@/lib/platformOffers';
import OnboardingTaskSheet from './OnboardingTaskSheet';
import { trackOnboarding } from '@/lib/onboardingTracking';
import type { TodoItem } from '@/types/note';
import { format } from '@/i18n/dateFormat';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { onboardingReminderLine, requestOnboardingNotifications, saveOnboardingResult, type OnboardingResult } from '@/lib/onboardingResult';

interface Props { step: 'welcome' | 'focus'; signedIn: boolean; startAuth: () => void; continueOffline: () => void; backToWelcome: () => void; complete: () => Promise<void>; }
export default function FirstLaunchScreens({ step, signedIn, startAuth, continueOffline, backToWelcome, complete }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const busy = useRef(false);
  const finished = useRef(false);
  const [loading, setLoading] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  // The paywall replaces the old closing message; the app opens once it is closed or Pro starts.
  const [offer, setOffer] = useState<'none' | 'opening' | 'shown'>('none');
  const { showPaywall, openPaywall, isPro } = useSubscription();
  const openPaywallRef = useRef(openPaywall); openPaywallRef.current = openPaywall;
  const isProRef = useRef(isPro); isProRef.current = isPro;
  const screen = useRef<string | null>(null);
  const added = useRef(0);
  const taskAdded = (task: TodoItem) => {
    added.current += 1;
    trackOnboarding({ event: 'task_added', screen: screen.current, detail: { count: added.current, priority: task.priority || 'none', has_reminder: !!task.reminderTime, has_repeat: !!(task as any).repeatType && (task as any).repeatType !== 'none', has_details: !!(task.description || (task as any).subtasks?.length), grocery: !!task.groceryCategory } });
    frame.current?.contentWindow?.postMessage({ type: 'flowist-first-launch-task', id: task.id, title: task.text, priority: task.priority || 'none', reminder: onboardingReminderLine(task.text, task.reminderTime, new Date(), displayText, (date, pattern) => format(date, pattern)) }, '*');
    setSheetOpen(false);
  };
  useEffect(() => {
    const visibility = () => trackOnboarding({ event: window.document.hidden ? 'left_app' : 'returned', screen: screen.current });
    window.document.addEventListener('visibilitychange', visibility);
    return () => window.document.removeEventListener('visibilitychange', visibility);
  }, []);
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const document = useMemo(() => buildLaunchDocument(onboarding, step, (text) => displayText(text), !signedIn, window.document.documentElement.lang || i18n.language), [step, signedIn, i18n.language]);
  useEffect(() => {
    const receive = async (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== 'flowist-first-launch') return;
      const action = event.data.action;
      if (action === 'apple' && !showAppleSignIn()) return;
      if (action === 'track') {
        const detail = event.data.detail || {};
        if (detail.event === 'screen') {
          if (detail.previous) trackOnboarding({ event: 'screen_time', name: detail.previous, ms: detail.ms });
          screen.current = String(detail.screen);
          trackOnboarding({ event: 'screen', screen: detail.screen });
        } else if (detail.event === 'click') trackOnboarding({ event: 'click', screen: detail.screen, name: detail.name, ms: detail.ms });
        return;
      }
      if (action === 'task-sheet' && step === 'focus') { trackOnboarding({ event: 'task_sheet_opened', screen: screen.current }); setSheetOpen(true); return; }
      if (action === 'notifications') {
        trackOnboarding({ event: 'notification_prompt', screen: screen.current });
        const result = await requestOnboardingNotifications();
        trackOnboarding({ event: 'notification_result', screen: screen.current, name: String(result) });
        frame.current?.contentWindow?.postMessage({ type: 'flowist-first-launch-reply', result }, '*');
        return;
      }
      if (action === 'complete' && step === 'focus') {
        if (finished.current) return;
        finished.current = true;
        const done = event.data.detail as OnboardingResult;
        trackOnboarding({ event: 'completed', screen: screen.current, detail: { goal: done?.goal || '', notifications: done?.notificationChoice || '', tasks: done?.tasks?.length || 0, ticked: done?.tasks?.filter((task) => task.completed).length || 0 } });
        await saveOnboardingResult(event.data.detail as OnboardingResult).catch(() => {});
        if (isProRef.current) { await complete(); navigate('/', { replace: true }); return; }
        trackOnboarding({ event: 'paywall_shown', screen: screen.current });
        openPaywallRef.current('onboarding_complete');
        // Accounts the paywall never opens for (already paid) still reach the app.
        setOffer('opening');
        return;
      }
      if (['google', 'apple', 'offline'].includes(action)) trackOnboarding({ event: 'sign_in_choice', screen: screen.current, name: action });
      if (action === 'back' && step === 'focus') { if (!signedIn) backToWelcome(); return; }
      if (action === 'offline' && step === 'welcome') { continueOffline(); return; }
      if (step !== 'welcome' || !['google', 'apple'].includes(action) || busy.current) return;
      busy.current = true; setLoading(true); startAuth();
      try {
        if (action === 'google') {
          const { signInWithGoogle } = await import('@/utils/googleAuth');
          await signInWithGoogle(true);
        } else {
          const { isNativeApple, signInWithAppleNative } = await import('@/utils/nativeAppleAuth');
          if (isNativeApple()) await signInWithAppleNative();
          else {
            const { lovable } = await import('@/integrations/lovable/index');
            const result = await lovable.auth.signInWithOAuth('apple', { redirect_uri: window.location.origin });
            if (result.error) throw result.error;
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message !== '__OAUTH_REDIRECT__') trackOnboarding({ event: 'sign_in_failed', screen: screen.current, name: action, detail: { cancelled: /cancel/i.test(message) } });
        if (message !== '__OAUTH_REDIRECT__' && !/cancel/i.test(message)) toast.error(displayText('Sign-in failed. Please try again.'));
      } finally { busy.current = false; setLoading(false); }
    };
    window.addEventListener('message', receive);
    return () => { window.removeEventListener('message', receive); };
  }, [step, signedIn, startAuth, continueOffline, backToWelcome, complete, navigate]);
  useEffect(() => {
    if (offer === 'none') return;
    if (offer === 'opening') {
      if (showPaywall) { setOffer('shown'); return; }
      const fallback = setTimeout(() => setOffer('shown'), 1500);
      return () => clearTimeout(fallback);
    }
    if (showPaywall) return;
    setOffer('none');
    trackOnboarding({ event: 'paywall_closed', screen: screen.current, detail: { pro: isProRef.current } });
    void complete().then(() => navigate('/', { replace: true }));
  }, [offer, showPaywall, complete, navigate]);
  return <><div className="fixed inset-0 z-[50] bg-white" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'var(--safe-bottom, env(safe-area-inset-bottom))' }}>
    <iframe ref={frame} title={step === 'welcome' ? 'Flowist welcome' : 'Flowist onboarding'} sandbox="allow-scripts" srcDoc={document} className="h-full w-full border-0" />
    {loading && <div role="status" className="absolute inset-x-0 top-4 mx-auto w-fit rounded-full bg-white px-4 py-2 text-sm shadow">{displayText('Connecting…')}</div>}
  </div>
  {step === 'focus' && <OnboardingTaskSheet open={sheetOpen} onClose={() => { setSheetOpen(false); trackOnboarding({ event: 'task_sheet_closed', screen: screen.current }); }} onAdded={taskAdded} />}
  </>;
}
