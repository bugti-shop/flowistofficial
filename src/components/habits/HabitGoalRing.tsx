import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import type { Habit } from '@/types/habit';
import { Button } from '@/components/ui/button';
import { habitQuantityGoal } from '@/utils/habitGoal';
import { compactQuantity } from '@/utils/compactQuantity';

export function HabitGoalRing({ habit, date, onClick, onLongPress }: { habit: Habit; date: Date; onClick: () => void; onLongPress?: () => void }) {
  useTranslation();
  const goal = habitQuantityGoal(habit, date);
  if (!goal) return null;
  const label = `${goal.current}/${goal.target}`;
  const display = `${compactQuantity(goal.current)}/${compactQuantity(goal.target)}`;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let longFired = false;
  const start = () => { longFired = false; if (onLongPress) timer = setTimeout(() => { longFired = true; onLongPress(); }, 500); };
  const cancel = () => { if (timer) clearTimeout(timer); };
  return <Button variant="ghost" size="icon" className="habit-goal-ring" aria-label={i18n.t("auto.goalProgressFor_19b4c", "Goal progress {{v0}} for {{v1}}", { v0: label, v1: habit.name })}
    onPointerDown={start} onPointerUp={cancel} onPointerLeave={cancel}
    onContextMenu={e => { e.preventDefault(); }}
    onClick={() => { if (longFired) { longFired = false; return; } onClick(); }}>
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r="19" fill="none" className="habit-goal-track" strokeWidth="3" />
      <circle cx="22" cy="22" r="19" fill="none" stroke="currentColor" strokeWidth="3" pathLength="100" strokeDasharray={`${Math.min(100, goal.current / goal.target * 100)} 100`} transform="rotate(-90 22 22)" style={{ transition: 'stroke-dasharray 300ms ease' }} />
      <text x="22" y="22" dy=".35em" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="600" textLength={display.length > 4 ? 26 : undefined} lengthAdjust="spacingAndGlyphs">{display}</text>
    </svg>
  </Button>;
}