import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flame } from 'lucide-react';
import { useStreak } from '@/hooks/useStreak';
import { prefetchRoute } from '@/utils/routePrefetch';
import { cn } from '@/lib/utils';

/** Small activity-streak count in the Home header; opens Progress. */
export const HomeStreakBadge = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data } = useStreak();
  const streak = data?.currentStreak || 0;
  return (
    <button
      type="button"
      data-testid="home-streak-badge"
      aria-label={t('retention.openProgress', '{{count}} day activity streak. Open Progress', { count: streak })}
      onPointerDown={() => { void prefetchRoute('/todo/progress'); }}
      onClick={() => navigate('/todo/progress')}
      className={cn('mr-1.5 inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-[15px] font-bold tabular-nums active:opacity-60',
        streak > 0 ? 'bg-streak/10 text-streak' : 'bg-muted text-muted-foreground')}
    >
      <Flame className={cn('h-[18px] w-[18px]', streak > 0 && 'fill-current')} strokeWidth={2.2} />{streak}
    </button>
  );
};
