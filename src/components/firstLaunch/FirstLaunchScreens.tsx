import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import welcome from './welcome.html?raw';
import focus from './focus.html?raw';
import css from './styles.css?raw';
import { launchText as displayText } from './translations';
import { buildLaunchDocument } from './launchDocument';

interface Props { step: 'welcome' | 'focus'; startAuth: () => void; continueOffline: () => void; complete: () => Promise<void>; }
export default function FirstLaunchScreens({ step, startAuth, continueOffline, complete }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const busy = useRef(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const document = useMemo(() => buildLaunchDocument(step === 'welcome' ? welcome : focus, css, step, (text) => displayText(text)), [step, i18n.language]);
  useEffect(() => {
    const receive = async (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== 'flowist-first-launch') return;
      const action = event.data.action;
      if (action === 'offline' && step === 'welcome') { continueOffline(); return; }
      if (action === 'done' && step === 'focus') { await complete(); navigate('/', { replace: true }); return; }
      if (action === 'terms') { navigate('/terms-and-conditions'); return; }
      if (action === 'privacy') { navigate('/privacy-policy'); return; }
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
    return () => window.removeEventListener('message', receive);
  }, [step, startAuth, continueOffline, complete, navigate]);
  return <div className="fixed inset-0 z-[100] bg-white" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'var(--safe-bottom, env(safe-area-inset-bottom))' }}>
    <iframe ref={frame} title={step === 'welcome' ? 'Flowist welcome' : 'Flowist focus onboarding'} sandbox="allow-scripts" srcDoc={document} className="h-full w-full border-0" />
    {loading && <div role="status" className="absolute inset-x-0 top-4 mx-auto w-fit rounded-full bg-white px-4 py-2 text-sm shadow">{displayText('Connecting…')}</div>}
  </div>;
}
