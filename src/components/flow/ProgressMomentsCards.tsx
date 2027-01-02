import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarHeart, ChevronRight, Sparkles, Sprout, Star } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PlantedPine } from '@/components/HomeWelcome';
import { useFlowPoints } from '@/hooks/useFlowPoints';
import { format } from '@/i18n/dateFormat';

const card = 'rounded-2xl border bg-card px-4 py-5';
const keyDate = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };

/** Quiet personal evidence of effort, next to (not a replacement for) Flow Points. */
export const ProgressMomentsCards = () => {
  const { t } = useTranslation();
  const { moments, ready } = useFlowPoints();
  const [open, setOpen] = useState(false);
  const { consistency, jar, memory, garden } = moments;
  const tr = (key: string, options?: Record<string, unknown>) => t(`flow.moments.${key}`, options);
  const ring = 2 * Math.PI * 40;
  return <>
    <div className="grid gap-4 sm:grid-cols-2" data-testid="progress-moments" aria-busy={!ready}>
      <section className={card} data-testid="progress-memory">
        <div className="flex items-center gap-2 text-primary"><CalendarHeart className="h-5 w-5" /><h2 className="text-base font-semibold text-foreground">{tr('memoryTitle')}</h2></div>
        {!ready ? <p className="mt-4 text-sm text-muted-foreground">{t('common.loading')}</p> : memory ? <>
          <p className="mt-4 text-xs font-semibold text-primary">{tr(memory.span === 'year' ? 'yearAgo' : 'halfYearAgo')}</p>
          <p className="mt-2 break-words text-lg font-semibold leading-snug text-foreground">{memory.title}</p>
          <p className="mt-2 text-xs text-muted-foreground">{tr(memory.kind === 'task' ? 'finishedOn' : 'writtenOn', { date: format(keyDate(memory.date), 'PPP') })}</p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{tr('memoryHint')}</p>
        </> : <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{tr('memoryEmpty')}</p>}
      </section>

      <section className={card} data-testid="progress-wins">
        <button type="button" onClick={() => setOpen(true)} disabled={!ready} className="flex w-full items-center gap-2 text-left" aria-label={tr('openJar')}>
          <Sparkles className="h-5 w-5 text-primary" /><h2 className="flex-1 text-base font-semibold">{tr('jarTitle')}</h2><ChevronRight className="h-5 w-5 text-muted-foreground" />
        </button>
        <div className="mt-3 flex items-center gap-4">
          <svg viewBox="0 0 100 112" className="h-28 w-24 shrink-0 text-primary" fill="none" aria-hidden="true">
            <rect x="28" y="5" width="44" height="10" rx="5" fill="currentColor" opacity=".25" />
            <path d="M30 17v13C14 38 12 44 12 63v30q0 15 15 15h46q15 0 15-15V63c0-19-2-25-18-33V17Z" fill="currentColor" fillOpacity=".05" stroke="currentColor" strokeWidth="2" />
            {Array.from({ length: Math.min(18, jar.total) }, (_, i) => <circle key={i} cx={26 + ((i * 17) % 51)} cy={94 - Math.floor(i / 5) * 14 - (i % 2) * 4} r={5} fill="currentColor" opacity={0.35 + (i % 3) * .2} />)}
            <path d="M21 49v25" stroke="currentColor" strokeWidth="3" opacity=".18" strokeLinecap="round" />
          </svg>
          <div className="min-w-0">
            <p className="text-3xl font-bold tabular-nums" data-testid="jar-total">{ready ? jar.total.toLocaleString() : '—'}</p>
            <p className="text-sm text-muted-foreground">{tr('winsKept')}</p>
            {ready && jar.total > 0 && <p className="mt-2 text-xs text-primary">{tr('recentWins', { count: jar.recent })}</p>}
          </div>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tr(jar.total > 0 ? 'jarHint' : 'jarEmpty')}</p>
      </section>

      <section className={card} data-testid="progress-consistency">
        <h2 className="text-base font-semibold">{tr('consistencyTitle')}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{format(new Date(), 'MMMM yyyy')}</p>
        <div className="mt-4 flex items-center gap-4">
          <div className="relative h-24 w-24 shrink-0" role="progressbar" aria-label={tr('consistencyTitle')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={ready ? consistency.percent : 0}>
            <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90" aria-hidden="true"><circle cx="48" cy="48" r="40" fill="none" stroke="hsl(var(--muted))" strokeWidth="7" /><circle cx="48" cy="48" r="40" fill="none" stroke="hsl(var(--primary))" strokeWidth="7" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - consistency.percent / 100)} /></svg>
            <span className="absolute inset-0 grid place-items-center text-xl font-bold tabular-nums" data-testid="consistency-percent">{ready ? `${consistency.percent}%` : '—'}</span>
          </div>
          <div className="min-w-0"><p className="text-sm font-medium">{tr('activeDays', { active: consistency.active, total: consistency.total })}</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{tr('consistencyHint')}</p></div>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{tr('consistencyRules')}</p>
      </section>

      <section className={card} data-testid="progress-garden">
        <div className="flex items-center gap-2"><Sprout className="h-5 w-5 text-primary" /><h2 className="text-base font-semibold">{tr('gardenTitle')}</h2></div>
        <div className="mt-3 flex h-36 items-end justify-center gap-2 overflow-hidden rounded-xl bg-primary/5 pb-3" aria-hidden="true">
          {Array.from({ length: Math.min(3, garden.trees) }, (_, i) => <PlantedPine key={i} idPrefix={`progress-pine-${i}`} className="h-28 w-auto shrink-0" />)}
          <div className="origin-bottom" style={{ transform: `scale(${.35 + .65 * garden.percent / 100})` }}><PlantedPine idPrefix="progress-growing-pine" className="h-28 w-auto" /></div>
        </div>
        <p className="mt-3 text-sm font-medium">{tr('grownTrees', { count: garden.trees })}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={tr('nextTree')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={garden.percent}><div className="h-full rounded-full bg-primary" style={{ width: `${garden.percent}%` }} /></div>
        <p className="mt-2 text-xs text-muted-foreground">{tr('treeProgress', { percent: garden.percent })}</p>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{tr('gardenRules')}</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tr('gardenHint')}</p>
      </section>
    </div>
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto rounded-t-3xl px-5 pb-[calc(var(--safe-bottom,0px)+20px)]">
        <SheetHeader><SheetTitle className="text-left">{tr('jarTitle')}</SheetTitle></SheetHeader>
        <p className="mt-4 text-sm text-muted-foreground">{tr('jarSummary', { count: jar.recent })}</p>
        {jar.wins.length > 0 ? <ul className="mt-4 space-y-3">{jar.wins.map((win, i) => <li key={`${win.id}-${i}`} className="flex items-start gap-3 rounded-xl bg-muted/50 p-3">
          <Star className="mt-0.5 h-4 w-4 shrink-0 fill-primary/20 text-primary" />
          <div className="min-w-0"><p className="break-words text-sm font-medium">{win.text}</p><p className="mt-1 text-xs text-muted-foreground">{format(keyDate(win.date), 'PPP')}</p></div>
        </li>)}</ul> : <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{tr('jarListEmpty')}</p>}
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{tr('jarListHint')}</p>
      </SheetContent>
    </Sheet>
  </>;
};
