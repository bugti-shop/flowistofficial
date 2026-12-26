import i18n from '@/i18n';
import { addWeeks, isSameDay } from 'date-fns';
import { format } from '@/i18n/dateFormat';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props { days: Date[]; selectedDate: Date; onSelectDate: (date: Date) => void }

export const HabitCalendarStrip = ({ days, selectedDate, onSelectDate }: Props) => (
  <section aria-label={i18n.t("auto.habitCalendar_5f595", "Habit calendar")} className="habit-calendar-section">
    <div className="flex items-center justify-between mb-1 px-1">
      <span className="text-xs font-medium text-muted-foreground">{format(selectedDate, 'MMMM yyyy')}</span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-6 w-6" aria-label={i18n.t("auto.previousWeek_c4970", "Previous week")} onClick={() => onSelectDate(addWeeks(selectedDate, -1))}><ChevronLeft className="h-3.5 w-3.5" /></Button>
        <Button variant="ghost" size="icon" className="h-6 w-6" aria-label={i18n.t("auto.nextWeek_5a207", "Next week")} onClick={() => onSelectDate(addWeeks(selectedDate, 1))}><ChevronRight className="h-3.5 w-3.5" /></Button>
      </div>
    </div>
    <div className="habit-calendar-strip">
      {days.map(day => <Button key={day.toISOString()} variant="ghost"
        aria-label={format(day, 'EEEE, MMMM d')} aria-pressed={isSameDay(day, selectedDate)}
        onClick={() => onSelectDate(day)}
        className={cn('habit-calendar-day', isSameDay(day, selectedDate) && 'habit-calendar-selected')}>
        <span className="habit-calendar-weekday">{format(day, 'EEE')}</span>
        <span className="habit-calendar-number">{format(day, 'd')}</span>
        <span className="habit-calendar-dot" />
      </Button>)}
    </div>
  </section>
);