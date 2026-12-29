import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import onboarding from './onboarding.html?raw';
import { launchText as displayText } from './translations';
import { buildLaunchDocument } from './launchDocument';
import { requestOnboardingNotifications, saveOnboardingResult, type OnboardingResult } from '@/lib/onboardingResult';

interface Props { step: 'welcome' | 'focus'; signedIn: boolean; startAuth: () => void; continueOffline: () => void; backToWelcome: () => void; complete: () => Promise<void>; }
export default function FirstLaunchScreens({ step, signedIn, startAuth, continueOffline, backToWelcome, complete }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const busy = useRef(false);
  const finished = useRef(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const document = useMemo(() => buildLaunchDocument(onboarding, step, (text) => displayText(text), !signedIn, window.document.documentElement.lang || i18n.language), [step, signedIn, i18n.language]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const receive = async (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== 'flowist-first-launch') return;
      const action = event.data.action;
      if (action === 'notifications') {
        const result = await requestOnboardingNotifications();
        frame.current?.contentWindow?.postMessage({ type: 'flowist-first-launch-reply', result }, '*');
        return;
      }
      if (action === 'complete' && step === 'focus') {
        if (finished.current) return;
        finished.current = true;
        await saveOnboardingResult(event.data.detail as OnboardingResult).catch(() => {});
        // Let the closing "You're all set" message be read before the app opens.
        timer = setTimeout(async () => { await complete(); navigate('/', { replace: true }); }, 2200);
        return;
      }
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
        if (message !== '__OAUTH_REDIRECT__' && !/cancel/i.test(message)) toast.error(displayText('Sign-in failed. Please try again.'));
      } finally { busy.current = false; setLoading(false); }
    };
    window.addEventListener('message', receive);
    return () => { window.removeEventListener('message', receive); if (timer && !finished.current) clearTimeout(timer); };
  }, [step, signedIn, startAuth, continueOffline, backToWelcome, complete, navigate]);
  return <div className="fixed inset-0 z-[100] bg-white" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'var(--safe-bottom, env(safe-area-inset-bottom))' }}>
    <iframe ref={frame} title={step === 'welcome' ? 'Flowist welcome' : 'Flowist onboarding'} sandbox="allow-scripts" srcDoc={document} className="h-full w-full border-0" />
    {loading && <div role="status" className="absolute inset-x-0 top-4 mx-auto w-fit rounded-full bg-white px-4 py-2 text-sm shadow">{displayText('Connecting…')}</div>}
  </div>;
}
