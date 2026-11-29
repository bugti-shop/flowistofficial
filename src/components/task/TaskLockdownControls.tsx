import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { LockKeyhole, Siren, Wallpaper, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import type { TodoItem } from '@/types/note';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { LOCKDOWN_MINUTES, TaskLockdown, wallpaperEligible, type LockdownApp, type LockdownSession } from '@/utils/taskLockdown';
import { TaskEmergencyScreen } from './TaskEmergencyScreen';

export function TaskLockdownControls({ task, onComplete }: { task: TodoItem; onComplete: () => void }) {
  const android = Capacitor.getPlatform() === 'android';
  const [open, setOpen] = useState(false);
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const [step, setStep] = useState<'duration' | 'apps'>('duration');
  const [minutes, setMinutes] = useState(25);
  const [apps, setApps] = useState<LockdownApp[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState<LockdownSession>({});
  const [emergency, setEmergency] = useState(false);
  const refresh = useCallback(async () => {
    if (!android) return;
    try { const result = await TaskLockdown.status(); setEnabled(result.enabled); setSession(result.session); } catch { /* older native build */ }
  }, [android]);
  useEffect(() => { void refresh(); const resume = () => { if (!document.hidden) void refresh(); }; document.addEventListener('visibilitychange', resume); return () => document.removeEventListener('visibilitychange', resume); }, [refresh]);
  const closeEmergency = useCallback(() => setEmergency(false), []);
  const active = !!session.taskId && !!session.until && session.until > Date.now();
  const next = async () => {
    setBusy(true);
    try { const result = await TaskLockdown.apps(); setApps(result.apps); setStep('apps'); await refresh(); }
    catch { toast.error('Install the updated Android app to use Lockdown.'); }
    finally { setBusy(false); }
  };
  const start = async () => {
    setBusy(true);
    try {
      await TaskLockdown.start({ taskId: task.id, title: task.text, minutes, apps: selected });
      await refresh(); setOpen(false); toast.success('Lockdown started');
    } catch { toast.error('Allow Flowist in Accessibility settings, then try again.'); }
    finally { setBusy(false); }
  };
  const row = 'w-full justify-start gap-3 rounded-none px-4 py-3.5 h-auto font-normal';
  return <>
    <Button variant="ghost" className={row} disabled={task.completed} onClick={() => {
      if (!android) { toast.message('App blocking needs the Android app. iPhone app blocking is not available yet.'); return; }
      setStep('duration'); setOpen(true); void refresh();
    }}><LockKeyhole className="h-3.5 w-3.5" /><span className="flex-1 text-left">Lockdown</span><span className="text-xs text-muted-foreground">{active ? 'Active' : 'Off'}</span><ChevronRight className="h-3 w-3" /></Button>
    <Button variant="ghost" className={row} disabled={task.completed} onClick={() => {
      if (!android) { toast.message('Wallpaper changes must be made from your phone settings.'); return; }
      if (!wallpaperEligible(task)) { toast.message('Wallpaper is available after this task has been pending for 24 hours.'); return; }
      setStep('duration'); setWallpaperOpen(true);
    }}><Wallpaper className="h-3.5 w-3.5" /><span className="flex-1 text-left">Lock Screen Wallpaper</span><ChevronRight className="h-3 w-3" /></Button>
    <Button variant="ghost" className={row} disabled={task.completed} onClick={() => setEmergency(true)}><Siren className="h-3.5 w-3.5" /><span className="flex-1 text-left">Panic / Emergency Mode</span><span className="text-xs text-muted-foreground">15 min</span><ChevronRight className="h-3 w-3" /></Button>
    {open && <Dialog open onOpenChange={setOpen}><DialogContent className="z-[150] max-w-[calc(100%-32px)] sm:max-w-md">
      <DialogTitle>Lockdown</DialogTitle>
      <DialogDescription>{task.text}</DialogDescription>
      {active && <div className="space-y-2"><p className="text-sm">Active until {new Date(session.until ?? 0).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p><Button variant="outline" onClick={async () => { try { await TaskLockdown.stop(); await refresh(); } catch { toast.error('Could not stop Lockdown.'); } }}>Stop Lockdown</Button></div>}
      {step === 'duration' ? <>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Lockdown duration">{LOCKDOWN_MINUTES.map(value => <Button key={value} variant={minutes === value ? 'default' : 'outline'} aria-pressed={minutes === value} onClick={() => setMinutes(value)}>{value < 60 ? `${value} min` : `${value / 60} hour${value > 60 ? 's' : ''}`}</Button>)}</div>
        <Button onClick={() => void next()} disabled={busy}>Choose apps</Button>
      </> : <>
        <Input aria-label="Search apps" placeholder="Search apps" value={search} onChange={event => setSearch(event.target.value)} />
        <div className="max-h-52 overflow-y-auto">{apps.filter(app => app.name.toLowerCase().includes(search.toLowerCase())).map(app => <label key={app.id} className="flex cursor-pointer items-center gap-3 border-b border-border py-3"><Checkbox checked={selected.includes(app.id)} onCheckedChange={checked => setSelected(previous => checked ? [...previous, app.id] : previous.filter(id => id !== app.id))} /><span className="min-w-0 break-words text-sm">{app.name}</span></label>)}{!apps.length && <p className="py-4 text-sm text-muted-foreground">No selectable apps found.</p>}</div>
        {!enabled && <>
          <p className="text-sm text-muted-foreground">Flowist uses Accessibility to detect the name of the app you open and redirect only your selected apps during this timer. It does not read messages, screen content or passwords, or send app activity anywhere. Notifications are not muted. You can stop anytime; calls, Settings and your launcher stay available.</p>
          <label className="flex items-center gap-3 text-sm"><Checkbox checked={consent} onCheckedChange={value => setConsent(value === true)} />I agree to enable app blocking.</label>
          <Button variant="outline" disabled={!consent} onClick={async () => { try { await TaskLockdown.permission(); } catch { toast.error('Could not open Accessibility settings.'); } }}>Open Accessibility settings</Button>
          <Button variant="ghost" onClick={() => void refresh()}>Check permission</Button>
        </>}
        <Button disabled={busy || !selected.length || !enabled} onClick={() => void start()}>Start {minutes}-minute Lockdown</Button>
      </>}
    </DialogContent></Dialog>}
    {wallpaperOpen && <Dialog open onOpenChange={setWallpaperOpen}><DialogContent className="z-[150] max-w-[calc(100%-32px)] sm:max-w-md"><DialogTitle>Lock Screen Wallpaper</DialogTitle><DialogDescription>Your task title will be visible to anyone who sees your lock screen. Your phone will ask where to apply it. This replaces the chosen wallpaper; restore your old one in phone settings.</DialogDescription><p className="break-words rounded-md bg-destructive p-4 text-lg font-bold text-destructive-foreground">WHY ARE YOU WASTING TIME? {task.text}</p><Button onClick={async () => { try { await TaskLockdown.wallpaper({ title: task.text }); setWallpaperOpen(false); } catch { toast.error('Your phone could not open its wallpaper picker.'); } }}>Choose wallpaper</Button></DialogContent></Dialog>}
    {emergency && !task.completed && <TaskEmergencyScreen title={task.text} onClose={closeEmergency} onComplete={() => { setEmergency(false); onComplete(); }} />}
  </>;
}