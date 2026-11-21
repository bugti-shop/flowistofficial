import { useEffect } from 'react';

/** A quiet one-second mechanical pulse. No sound while paused or outside Focus. */
export const useFocusTick = (enabled: boolean, volume: number) => {
  useEffect(() => {
    if (!enabled) return;
    const ctx = new AudioContext();
    void ctx.resume().catch(() => {});
    const pulse = () => {
      if (ctx.state !== 'running') return;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      oscillator.type = 'sine'; oscillator.frequency.value = 1300;
      gain.gain.setValueAtTime(Math.max(0.0001, volume * .12), now);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .035);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(now); oscillator.stop(now + .04);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    };
    pulse();
    const timer = setInterval(pulse, 1000);
    return () => { clearInterval(timer); void ctx.close().catch(() => {}); };
  }, [enabled, volume]);
};