import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';

interface Reached { goal: 'daily' | 'weekly' | 'feature'; points: number }

/** A short banner when a daily or weekly goal is reached or a feature is tried for the first time; mounted once for the whole app. */
export const FlowGoalCelebration = () => {
  const { t } = useTranslation();
  const [reached, setReached] = useState<Reached | null>(null);
  useEffect(() => {
    let timer: number | undefined;
    const show = (event: Event) => {
      setReached((event as CustomEvent<Reached>).detail);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setReached(null), 4000);
    };
    window.addEventListener('flowGoalReached', show);
    return () => { window.removeEventListener('flowGoalReached', show); window.clearTimeout(timer); };
  }, []);
  if (!reached) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4" style={{ top: 'calc(var(--safe-top, 0px) + 64px)' }}>
      <div role="status" data-testid="flow-goal-celebration" className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2">
        <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-full bg-success/15"><Check className="h-5 w-5 text-success" strokeWidth={3} /></span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold leading-tight text-foreground">{reached.goal === 'daily' ? t('flow.dailyGoalReached', 'Daily goal reached!') : reached.goal === 'weekly' ? t('flow.weeklyGoalReached', 'Weekly goal reached!') : t('flow.firstUseReached', 'First time bonus!')}</span>
          <span className="block text-[13px] text-muted-foreground">{t('flow.bonusPoints', '+{{points}} Flow Points', { points: reached.points })}</span>
        </span>
      </div>
    </div>
  );
};
