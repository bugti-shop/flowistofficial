import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AccentThemeId } from '@/utils/accentThemes';

export const LauncherIcon = registerPlugin<{ setThemeIcon(options: { theme: AccentThemeId }): Promise<void>; setBadge(options: { count: number }): Promise<void> }>('FlowistLauncherIcon');
let pending: AccentThemeId | undefined;
let running = false;
// Explicit user selections only: never prompt iOS during hydration/appearance changes.
export const updateLauncherIcon = async (theme: AccentThemeId) => {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('FlowistLauncherIcon')) return;
  pending = theme;
  if (running) return;
  running = true;
  try {
    while (pending) {
      const next = pending;
      pending = undefined;
      try { await LauncherIcon.setThemeIcon({ theme: next }); }
      catch {
        // No automatic retries of a rejected system request; in-app theme stays usable.
        window.dispatchEvent(new CustomEvent('launcherIconError', { detail: 'The phone could not change the home-screen icon. Select the theme again to retry.' }));
      }
    }
  } finally { running = false; }
};