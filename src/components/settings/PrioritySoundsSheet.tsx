import { useEffect, useRef, useState } from 'react';
import { BellRing, ChevronLeft, ChevronRight, Play, Square } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { getPrioritySound, PRIORITY_LEVELS, PRIORITY_SOUNDS, prioritySoundUrl, setPrioritySound, soundId, type SoundPriority } from '@/utils/prioritySounds';

export function PrioritySoundsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [level, setLevel] = useState<SoundPriority>();
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [playing, setPlaying] = useState<string>();
  const [saving, setSaving] = useState(false);
  const audio = useRef<HTMLAudioElement>();
  const stop = () => { audio.current?.pause(); audio.current = undefined; setPlaying(undefined); };
  useEffect(() => {
    if (!open) return;
    setLevel(undefined);
    let active = true;
    const load = () => void Promise.all(PRIORITY_LEVELS.map(async p => [p, await getPrioritySound(p)] as const))
      .then(values => { if (active) setSelected(Object.fromEntries(values)); });
    load();
    window.addEventListener('settingsUpdated', load);
    return () => { active = false; window.removeEventListener('settingsUpdated', load); audio.current?.pause(); audio.current = undefined; setPlaying(undefined); };
  }, [open]);
  const preview = (id: string) => {
    const wasPlaying = playing === id;
    stop();
    if (wasPlaying) return;
    const player = new Audio(prioritySoundUrl(id));
    audio.current = player;
    setPlaying(id);
    player.onended = stop;
    void player.play().catch(stop);
  };
  const choose = async (id: string) => {
    if (!level || saving) return;
    setSaving(true);
    try {
      await setPrioritySound(level, id);
      setSelected(prev => ({ ...prev, [level]: id }));
    } finally { setSaving(false); }
  };
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-lg pb-[calc(24px+var(--safe-bottom,0px))]">
      <SheetHeader className="mb-5">
        <div className="flex items-center gap-2 pr-8">
          {level && <Button variant="ghost" size="icon" aria-label="Back to Priority Sounds" onClick={() => { stop(); setLevel(undefined); }}><ChevronLeft /></Button>}
          <SheetTitle>{level ? `${level} Priority` : 'Priority Sounds'}</SheetTitle>
        </div>
      </SheetHeader>
      {!level ? <div className="divide-y divide-border">
        {PRIORITY_LEVELS.map(p => <Button key={p} variant="ghost" className="h-16 w-full justify-start gap-3 rounded-none" onClick={() => setLevel(p)}>
          <BellRing className="h-5 w-5 text-primary" /><span className="flex-1 text-left">{p} Priority</span><ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Button>)}
      </div> : <RadioGroup value={selected[level] ?? soundId(level, 0)} onValueChange={id => void choose(id)} disabled={saving} className="gap-0 divide-y divide-border">
        {PRIORITY_SOUNDS[level].map((name, index) => {
          const id = soundId(level, index);
          return <div key={id} className="flex min-h-16 items-center gap-3">
            <RadioGroupItem id={id} value={id} aria-label={name} />
            <label htmlFor={id} className="flex-1 cursor-pointer py-4 text-sm font-medium">{name}{index === 0 && <span className="ml-2 text-xs font-normal text-muted-foreground">Default</span>}</label>
            <Button variant="ghost" size="icon" aria-label={`${playing === id ? 'Stop' : 'Preview'} ${name}`} title={`${playing === id ? 'Stop' : 'Preview'} ${name}`} onClick={() => preview(id)}>{playing === id ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
          </div>;
        })}
      </RadioGroup>}
    </SheetContent>
  </Sheet>;
}