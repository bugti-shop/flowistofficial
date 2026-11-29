import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, LogOut, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EMERGENCY_SECONDS, emergencyRemaining } from '@/utils/taskLockdown';

export function TaskEmergencyScreen({ title, onClose, onComplete }: { title: string; onClose: () => void; onComplete: () => void }) {
  const [endsAt, setEndsAt] = useState(() => Date.now() + EMERGENCY_SECONDS * 1000);
  const [now, setNow] = useState(Date.now());
  const [sound, setSound] = useState(false);
  const remaining = emergencyRemaining(endsAt, now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', escape);
    return () => { clearInterval(timer); document.body.style.overflow = previous; document.removeEventListener('keydown', escape); };
  }, [onClose]);
  useEffect(() => {
    if (!sound || !remaining) return;
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    gain.gain.value = 0.025;
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start();
    const pulse = () => {
      oscillator.frequency.setValueAtTime(440, audio.currentTime);
      oscillator.frequency.linearRampToValueAtTime(660, audio.currentTime + 1.5);
      oscillator.frequency.linearRampToValueAtTime(440, audio.currentTime + 3);
    };
    pulse(); const interval = setInterval(pulse, 3000);
    void audio.resume();
    return () => { clearInterval(interval); oscillator.stop(); void audio.close(); };
  }, [sound, remaining === 0]);
  return createPortal(<section role="dialog" aria-modal="true" aria-label="Emergency Mode" className="fixed inset-0 z-[220] flex flex-col overflow-y-auto bg-destructive text-destructive-foreground px-6 py-10">
    <header className="flex items-center justify-between gap-2 pt-[env(safe-area-inset-top)]">
      <span className="text-sm font-semibold uppercase">Emergency Mode</span>
      <Button variant="ghost" className="text-inherit" onClick={onClose}><LogOut className="mr-2 h-4 w-4" />Exit</Button>
    </header>
    <div className="flex flex-1 flex-col items-center justify-center gap-8 py-12 text-center">
      <h1 className="max-w-xl break-words text-3xl font-bold leading-snug">{title}</h1>
      <time aria-label="Emergency time remaining" className="text-7xl font-semibold tabular-nums">{String(Math.floor(remaining / 60)).padStart(2, '0')}:{String(remaining % 60).padStart(2, '0')}</time>
      {!remaining && <p className="text-lg">Time is up. Is your task finished?</p>}
      <Button size="lg" variant="secondary" onClick={onComplete}><Check className="mr-2 h-5 w-5" />Task Complete</Button>
    </div>
    <footer className="flex justify-center gap-3 pb-[env(safe-area-inset-bottom)]">
      <Button variant="ghost" className="text-inherit" aria-pressed={sound} onClick={() => setSound(value => !value)}>{sound ? <VolumeX className="mr-2 h-4 w-4" /> : <Volume2 className="mr-2 h-4 w-4" />}{sound ? 'Mute siren' : 'Siren'}</Button>
      <Button variant="ghost" className="text-inherit" onClick={() => { setEndsAt(Date.now() + EMERGENCY_SECONDS * 1000); setNow(Date.now()); }}><RotateCcw className="mr-2 h-4 w-4" />Restart</Button>
    </footer>
  </section>, document.body);
}