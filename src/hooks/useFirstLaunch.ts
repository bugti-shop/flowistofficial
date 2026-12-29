import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { setSetting } from '@/utils/settingsStorage';
import { FIRST_LAUNCH_KEY, needsFocusOnboarding, type LaunchProgress, type FirstLaunchState } from '@/lib/firstLaunchRules';
function readProgress(): LaunchProgress | null {
  try { return JSON.parse(localStorage.getItem(FIRST_LAUNCH_KEY) || 'null'); } catch { return null; }
}
function writeProgress(value: LaunchProgress) {
  try { localStorage.setItem(FIRST_LAUNCH_KEY, JSON.stringify(value)); } catch {}
}
export function useFirstLaunch() {
  const [step, setStep] = useState<FirstLaunchState>('checking');
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let alive = true;
    const resolveUser = (user: { id: string; created_at?: string } | null) => {
      if (!alive) return;
      setSignedIn(!!user);
      const progress = readProgress();
      if (user) {
        if (needsFocusOnboarding(user, progress)) {
          writeProgress({ step: 'focus', accountId: user.id });
          setStep('focus');
        } else {
          writeProgress({ step: 'done', accountId: user.id });
          setStep('done');
        }
      } else if (progress?.step === 'focus' && !progress.accountId) setStep('focus');
      else if (progress?.step === 'done' && !progress.accountId) setStep('done');
      else if (!progress && (localStorage.getItem('flowist_user_engaged') === 'true' || localStorage.getItem('flowist_landing_acknowledged') === 'true' || localStorage.getItem('flowist_first_paywall_shown_v1') === 'true')) setStep('done');
      else setStep('welcome');
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        try { localStorage.removeItem(FIRST_LAUNCH_KEY); } catch {}
        if (alive) { setSignedIn(false); setStep('welcome'); }
        return;
      }
      resolveUser(session?.user || null);
    });
    supabase.auth.getSession().then(({ data }) => resolveUser(data.session?.user || null)).catch(() => resolveUser(null));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);
  const startAuth = useCallback(() => writeProgress({ step: 'auth', startedAt: Date.now() }), []);
  const continueOffline = useCallback(() => { writeProgress({ step: 'focus' }); setStep('focus'); }, []);
  const backToWelcome = useCallback(() => { try { localStorage.removeItem(FIRST_LAUNCH_KEY); } catch {} setStep('welcome'); }, []);
  const complete = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    writeProgress({ step: 'done', ...(data.session?.user ? { accountId: data.session.user.id } : {}) });
    setStep('done');
    void setSetting('onboarding_completed', true).catch(() => {});
    try {
      localStorage.setItem('onboarding_completed_flag', 'true');
      sessionStorage.removeItem('flowist_onboarding_paywall_pending_v1');
    } catch {}
  }, []);
  return { step, signedIn, startAuth, continueOffline, backToWelcome, complete };
}
