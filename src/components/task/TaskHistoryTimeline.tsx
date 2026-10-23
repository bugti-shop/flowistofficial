import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import type { TodoItem } from '@/types/note';
import { supabase } from '@/integrations/supabase/client';
import { loadTasksFromDB } from '@/utils/taskStorage';
import type { TaskHistoryEntry } from '@/utils/taskHistory';
import { Button } from '@/components/ui/button';
export function TaskHistoryTimeline({ task }: { task: TodoItem }) {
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
    <h3 className="font-semibold">Quantity & completion history</h3>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {entries.length === 0 && <p className="text-sm text-muted-foreground">No recorded completions yet.</p>}
    {entries.map(entry => <div key={entry.id} className="border-b border-border py-3 space-y-1">
      <p className="font-medium break-words">{entry.title}</p>
      <p className="text-sm">{entry.completed ? 'Completed' : 'Progress recorded'} · {entry.quantity} {entry.unit ?? 'time'}{entry.target ? ` · ${entry.total}/${entry.target}` : ''}</p>
      <p className="text-sm text-muted-foreground">{format(new Date(entry.performedAt), 'EEEE, d MMM yyyy · h:mm:ss a')}</p>
      {entry.occurrenceAt && <p className="text-xs text-muted-foreground">Scheduled: {format(new Date(entry.occurrenceAt), 'EEEE, d MMM yyyy · h:mm a')}</p>}
    </div>)}
    {more && <Button variant="outline" onClick={() => setPage(p => p + 1)}>Load older history</Button>}
  </section>;
}
