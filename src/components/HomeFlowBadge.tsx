import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useFlowPoints } from '@/hooks/useFlowPoints';
import { FLOW_LEVEL_ICONS } from '@/components/flow/FlowPointsCard';
import { prefetchRoute } from '@/utils/routePrefetch';

/** Small Flow Points count in the Home header; opens Progress. */
export const HomeFlowBadge = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { settings, summary } = useFlowPoints();
  if (!settings.enabled) return null;
  const Icon = FLOW_LEVEL_ICONS[summary.level.key];
  return (
    <button
      type="button"
      data-testid="home-flow-badge"
      aria-label={t('flow.openProgress', '{{points}} Flow Points. Open Progress', { points: summary.points })}
      onPointerDown={() => { void prefetchRoute('/todo/progress'); }}
      onClick={() => navigate('/todo/progress')}
      className="mr-1.5 inline-flex h-9 items-center gap-1 rounded-full bg-primary/10 px-2.5 text-[15px] font-bold tabular-nums text-primary active:opacity-60"
    >
      <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />{summary.points.toLocaleString()}
    </button>
  );
};
