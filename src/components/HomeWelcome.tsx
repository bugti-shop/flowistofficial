import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { greetingKey } from '@/lib/retention';

/** The pine planted during first launch, so the empty Home continues that moment. */
export const PlantedPine = ({ idPrefix = "home", className = "h-28 w-auto" }: { idPrefix?: string; className?: string }) => (
  <svg viewBox="0 0 180 300" className={className} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id={`${idPrefix}-PineCrown`} x1="20%" y1="0%" x2="80%" y2="100%"><stop offset="0%" stopColor="#86EFAC" /><stop offset="50%" stopColor="#22C55E" /><stop offset="100%" stopColor="#16A34A" /></linearGradient>
      <linearGradient id={`${idPrefix}-PineUpper`} x1="15%" y1="0%" x2="85%" y2="100%"><stop offset="0%" stopColor="#4ADE80" /><stop offset="55%" stopColor="#16A34A" /><stop offset="100%" stopColor="#15803D" /></linearGradient>
      <linearGradient id={`${idPrefix}-PineMid`} x1="15%" y1="0%" x2="85%" y2="100%"><stop offset="0%" stopColor="#22C55E" /><stop offset="55%" stopColor="#15803D" /><stop offset="100%" stopColor="#166534" /></linearGradient>
      <linearGradient id={`${idPrefix}-PineBase`} x1="15%" y1="0%" x2="85%" y2="100%"><stop offset="0%" stopColor="#16A34A" /><stop offset="55%" stopColor="#15803D" /><stop offset="100%" stopColor="#14532D" /></linearGradient>
      <linearGradient id={`${idPrefix}-PineTrunk`} x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stopColor="#45220E" /><stop offset="50%" stopColor="#6B3719" /><stop offset="100%" stopColor="#2E1608" /></linearGradient>
    </defs>
    <ellipse cx="90" cy="291" rx="34" ry="6" fill="#472202" opacity="0.3" />
    <path d="M 83 232 L 97 232 L 101 291 C 94 294, 86 294, 79 291 Z" fill={`url(#${idPrefix}-PineTrunk)`} />
    <path d="M 90 184 L 22 252 C 32 255, 44 252, 52 246 C 58 254, 70 255, 79 249 C 85 256, 95 256, 101 249 C 110 255, 122 254, 128 246 C 136 252, 148 255, 158 252 Z" fill={`url(#${idPrefix}-PineBase)`} />
    <path d="M 90 142 L 32 204 C 41 207, 52 204, 59 199 C 65 206, 75 207, 83 202 C 88 208, 92 208, 97 202 C 105 207, 115 206, 121 199 C 128 204, 139 207, 148 204 Z" fill={`url(#${idPrefix}-PineMid)`} />
    <path d="M 90 100 L 42 158 C 50 160, 59 158, 65 153 C 71 160, 79 160, 86 155 C 90 160, 90 160, 94 155 C 101 160, 109 160, 115 153 C 121 158, 130 160, 138 158 Z" fill={`url(#${idPrefix}-PineUpper)`} />
    <path d="M 90 60 L 52 114 C 59 116, 67 114, 72 109 C 77 116, 85 116, 90 111 C 95 116, 103 116, 108 109 C 113 114, 121 116, 128 114 Z" fill={`url(#${idPrefix}-PineCrown)`} />
    <path d="M 90 22 L 64 72 C 70 74, 77 72, 81 68 C 85 73, 95 73, 99 68 C 103 72, 110 74, 116 72 Z" fill={`url(#${idPrefix}-PineCrown)`} />
  </svg>
);

/** Empty Home: a greeting, the planted tree, today's one small goal and a real button to add a task. */
export const HomeWelcome = ({ onAddTask }: { onAddTask: () => void }) => {
  const { t } = useTranslation();
  const now = new Date();
  const fallback = { goodMorning: 'Good morning', goodAfternoon: 'Good afternoon', goodEvening: 'Good evening' };
  const key = greetingKey(now.getHours());
  return (
    <section className="flex flex-col items-center px-6 pb-10 pt-10 text-center" data-testid="home-welcome">
      <PlantedPine />
      <h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground">{t(`retention.${key}`, fallback[key])}</h2>
      <p className="mt-2 max-w-[17rem] text-[15px] leading-snug text-muted-foreground">
        {t('flow.homeLine', 'Finish one small task today to earn your first Flow Points.')}
      </p>
      <Button onClick={onAddTask} className="mt-6 h-12 gap-2 rounded-full px-6 text-[15px] font-semibold">
        <Plus className="h-5 w-5" strokeWidth={2.6} />{t('retention.addFirstTask', 'Add your first task')}
      </Button>
    </section>
  );
};
