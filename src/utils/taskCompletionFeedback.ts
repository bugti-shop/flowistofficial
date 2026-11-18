import { Capacitor } from '@capacitor/core';
import { Haptics, NotificationType } from '@capacitor/haptics';
let lastFeedback = 0;

export function celebrateTaskCompletion() {
  if (typeof document === 'undefined' || Date.now() - lastFeedback < 700) return;
  lastFeedback = Date.now();
  if (Capacitor.isNativePlatform()) void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
  else navigator.vibrate?.(30);
  // Browsers permit this only after a user gesture; denied audio stays silent.
  try {
    const audio = new AudioContext();
    void audio.resume().then(() => {
      [660, 880].forEach((frequency, index) => {
        const tone = audio.createOscillator(); const gain = audio.createGain();
        tone.type = 'sine'; tone.frequency.value = frequency;
        const start = audio.currentTime + index * 0.09;
        gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(0.035, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
        tone.connect(gain); gain.connect(audio.destination); tone.start(start); tone.stop(start + 0.21);
      });
      setTimeout(() => { void audio.close(); }, 500);
    }).catch(() => { void audio.close(); });
  } catch {}
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const burst = document.createElement('div'); burst.className = 'task-completion-burst'; burst.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 16; i++) { const particle = document.createElement('i'); particle.style.setProperty('--angle', `${i * 22.5}deg`); burst.append(particle); }
  document.body.append(burst); setTimeout(() => burst.remove(), 700);
}