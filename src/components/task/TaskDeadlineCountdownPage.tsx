import i18n from '@/i18n';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, CalendarDays, Clock, Hourglass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TodoItem } from '@/types/note';
import { getTaskDeadline, taskDaysPassed, taskDeadlineCountdown, type DeadlineCountdownView } from '@/utils/taskDeadlineCountdown';
import { getTaskCreationDate } from '@/utils/taskCreationDate';

export const TaskDeadlineCountdownPage = ({ task, onClose }: { task: TodoItem; onClose: () => void }) => {
  const { t, i18n } = useTranslation();
  const [view, setView] = useState<DeadlineCountdownView>('auto');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const deadline = getTaskDeadline(task.deadline);
  const countdown = deadline ? taskDeadlineCountdown(deadline, now, view) : null;
  const daysPassed = taskDaysPassed(getTaskCreationDate(task) ?? undefined, now);
  const units = {
    hours: t('taskCountdown.hours', 'Hours'), days: t('taskCountdown.days', 'Days'),
    months: t('taskCountdown.months', 'Months'), years: t('taskCountdown.years', 'Years'),
  };
  const locale = i18n.language || undefined;
  const number = countdown ? new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(countdown.amount) : '';
  const unit = countdown ? units[countdown.resolvedView] : '';
  const dateLabel = deadline ? deadline.toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';

  return createPortal(
    <section className="task-countdown-page" role="dialog" aria-modal="true" aria-labelledby="task-countdown-heading" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
      <header className="task-countdown-header">
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('common.back', 'Back')}><ArrowLeft /></Button>
        <h1 id="task-countdown-heading">{t('taskCountdown.title', 'Countdown')}</h1>
        <Hourglass className="h-5 w-5 text-primary" aria-hidden="true" />
      </header>
      <main className="task-countdown-main">
        <article className="task-countdown-calendar">
          <div className="task-countdown-calendar-top" aria-hidden="true"><span /><span /></div>
          <div className="task-countdown-paper">
            {countdown ? <>
              <p className="task-countdown-date">{t('taskDetail.deadline', 'Deadline')}<time dateTime={deadline?.toISOString()}>{dateLabel}</time></p>
              <div className="task-countdown-comparison">
              <div className="task-countdown-value" role="timer" aria-label={`${countdown.resolvedView === 'hours' ? countdown.clock : number} ${unit} ${countdown.overdue ? 'overdue' : 'left'}`}>
                <strong className={countdown.resolvedView === 'hours' ? 'task-countdown-clock' : 'task-countdown-number'}>{countdown.resolvedView === 'hours' ? countdown.clock : number}</strong>
                <span className="task-countdown-unit">{countdown.reached ? t('taskCountdown.now', 'Deadline reached') : countdown.overdue ? `${unit} ${t('taskCountdown.overdue', 'overdue')}` : countdown.resolvedView === 'days' && countdown.amount === 1 ? t('taskCountdown.oneDay', '1 day left') : `${unit} ${t('taskCountdown.left', 'left')}`}</span>
              </div>
              <div className="task-countdown-value task-countdown-elapsed" role="timer" aria-label={daysPassed === null ? i18n.t("auto.startingDayUnavailable_33d24", "Starting day unavailable") : `${daysPassed} days passed`}>
                <strong className="task-countdown-number">{daysPassed === null ? '—' : new Intl.NumberFormat('en').format(daysPassed)}</strong>
                <span className="task-countdown-unit">{i18n.t("auto.daysPassed_6047d", "Days passed")}</span>
              </div>
              </div>
            </> : <div className="task-countdown-empty"><CalendarDays className="h-8 w-8 text-primary" /><p>{t('taskCountdown.noDeadline', 'No deadline set')}</p><Button variant="outline" onClick={onClose}>{t('taskCountdown.setDeadline', 'Set deadline')}</Button></div>}
            <h2 className="task-countdown-task-title">{task.text}</h2>
            <footer className="task-countdown-calendar-footer"><span aria-hidden="true">··· ···</span><CalendarDays className="h-4 w-4" aria-hidden="true" /></footer>
          </div>
        </article>
      </main>
      <footer className="task-countdown-controls">
        <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
        <Select value={view} onValueChange={value => setView(value as DeadlineCountdownView)}>
          <SelectTrigger className="w-44 bg-card" aria-label={t('taskCountdown.view', 'Countdown view')}><SelectValue /></SelectTrigger>
          <SelectContent className="z-[100]">
            <SelectItem value="auto">{t('taskCountdown.auto', 'Auto')}</SelectItem>
            {Object.entries(units).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
      </footer>
    </section>, document.body,
  );
};