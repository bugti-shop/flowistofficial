import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { format } from '@/i18n/dateFormat';
import type { TodoItem } from '@/types/note';
import { supabase } from '@/integrations/supabase/client';
import { loadTasksFromDB } from '@/utils/taskStorage';
import type { TaskHistoryEntry } from '@/utils/taskHistory';
import { Button } from '@/components/ui/button';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { cn } from '@/lib/utils';
import { PremiumCrown } from '@/components/PremiumCrown';
export function TaskHistoryTimeline({ task }: { task: TodoItem }) {
  useTranslation();
  const { isPro, requireProFeature } = useSubscription();
  const [entries, setEntries] = useState<TaskHistoryEntry[]>([]); const [page, setPage] = useState(0); const [more, setMore] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    (async () => {
      const seriesId = task.seriesId ?? task.id;
      const local = (await loadTasksFromDB()).filter(t => (t.seriesId ?? t.id) === seriesId).flatMap(t => t.historyPending ?? []);
      const { data: session } = await supabase.auth.getSession();
      let remote: TaskHistoryEntry[] = [];
      if (session.session) {
        const { data, error } = await supabase.from('task_history_entries').select('*').eq('series_id', seriesId).order('recorded_at', { ascending: false }).order('id').range(0, (page + 1) * 50 - 1);
        if (!active) return;
        if (error) setError('Could not load account history. Please try again.');
        else { setError(''); setMore((data?.length ?? 0) === (page + 1) * 50); remote = (data ?? []).map(r => ({ id: r.event_id, taskId: r.task_id, seriesId: r.series_id, title: r.title, occurrenceAt: r.occurrence_at ?? undefined, performedAt: r.performed_at ?? r.recorded_at, quantity: r.quantity, total: r.total, target: r.target ?? undefined, unit: r.unit ?? undefined, completed: r.completed })); }
      }
      const all = new Map([...local, ...remote].map(e => [e.id, e]));
      if (active) setEntries([...all.values()].sort((a,b) => b.performedAt.localeCompare(a.performedAt)));
    })().catch(() => { if (active) setError('Could not load history. Please try again.'); });
    return () => { active = false; };
  }, [task.id, task.seriesId, page]);
  return <section className="space-y-3 py-4">
    <div className="flex items-center justify-between"><h3 className="font-semibold">{i18n.t("auto.quantityCompletionHistory_c5232", "Quantity & completion history")}</h3>
      {!isPro && <Button variant="ghost" size="icon" aria-label={i18n.t("auto.unlockTaskHistory_91389", "Unlock Task History")} onClick={() => requireProFeature('task_history')}><PremiumCrown size={20} /></Button>}
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {entries.length === 0 && <p className="text-sm text-muted-foreground">{i18n.t("auto.noRecordedCompletionsYet_262a1", "No recorded completions yet.")}</p>}
    {entries.map(entry => <div key={entry.id} className="border-b border-border py-3 space-y-1">
      <p className="font-medium break-words">{entry.title}</p>
      <p className="text-sm">{entry.completed ? i18n.t("auto.completed_1798b", "Completed") : i18n.t("auto.progressRecorded_be467", "Progress recorded")} · <span aria-hidden={!isPro} className={cn(!isPro && 'blur-[6px] select-none')}>{isPro ? `${entry.quantity} ${entry.unit ?? 'time'}${entry.target ? ` · ${entry.total}/${entry.target}` : ''}` : i18n.t("auto.00Units0000_e23f2", "00 units · 00/00")}</span></p>
      <Button variant="ghost" className="h-auto w-full justify-start px-0 text-left whitespace-normal" aria-label={isPro ? i18n.t("auto.historyDetails_5b408", "History details") : i18n.t("auto.unlockHistoryDetails_9ea50", "Unlock history details")} onClick={() => { if (!isPro) requireProFeature('task_history'); }}>
        <span className={cn('block text-sm text-muted-foreground', !isPro && 'blur-[6px] select-none')} aria-hidden={!isPro}>{isPro ? format(new Date(entry.performedAt), 'EEEE, d MMM yyyy · h:mm:ss a') : i18n.t("auto.saturday00Month000000_211b1", "Saturday, 00 Month 0000 · 00:00:00 PM")}</span>
      </Button>
      {entry.occurrenceAt && <p aria-hidden={!isPro} className={cn('text-xs text-muted-foreground', !isPro && 'blur-[6px] select-none')}>{isPro ? `Scheduled: ${format(new Date(entry.occurrenceAt), 'EEEE, d MMM yyyy · h:mm a')}` : i18n.t("auto.scheduledSaturday00Month0000_37a21", "Scheduled: Saturday, 00 Month 0000 · 00:00 PM")}</p>}
    </div>)}
    {more && <Button variant="outline" onClick={() => { if (requireProFeature('task_history')) setPage(p => p + 1); }}>{i18n.t("auto.loadOlderHistory_6ec2e", "Load older history")}</Button>}
  </section>;
}
