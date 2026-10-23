import type { Habit } from '@/types/habit';
import { Button } from '@/components/ui/button';
import { habitQuantityGoal } from '@/utils/habitGoal';

export function HabitGoalRing({ habit, date, onClick }: { habit: Habit; date: Date; onClick: () => void }) {
  const goal = habitQuantityGoal(habit, date);
  if (!goal) return null;
  const label = `${goal.current}/${goal.target}`;
  return <Button variant="ghost" size="icon" className="habit-goal-ring" aria-label={`Goal progress ${label} for ${habit.name}`} onClick={onClick}>
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r="19" fill="none" className="habit-goal-track" strokeWidth="3" />
      <circle cx="22" cy="22" r="19" fill="none" stroke="currentColor" strokeWidth="3" pathLength="100" strokeDasharray={`${Math.min(100, goal.current / goal.target * 100)} 100`} transform="rotate(-90 22 22)" />
      <text x="22" y="22" dy=".35em" textAnchor="middle" fill="currentColor" fontSize="12" fontWeight="600" textLength={label.length > 5 ? 31 : undefined} lengthAdjust="spacingAndGlyphs">{label}</text>
    </svg>
  </Button>;
}