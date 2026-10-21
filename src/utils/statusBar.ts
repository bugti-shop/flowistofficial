import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';

let darkAppearance = false;
let immersive = false;
let initialized = false;
let queue: Promise<void> = Promise.resolve();

// One owner prevents theme/resume work from overriding immersive Focus.
const applySystemBars = (): Promise<void> => {
  queue = queue.catch(() => {}).then(async () => {
    if (!Capacitor.isNativePlatform()) return;
    await SystemBars.setStyle({
      // LIGHT means dark CONTENT on light backgrounds, not white icons.
      style: immersive || darkAppearance ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    });
    if (immersive) await SystemBars.hide();
    else await SystemBars.show();
  }).catch(error => console.warn('[SystemBars] Configuration failed:', error));
  return queue;
};

export const updateStatusBarStyle = async (isDarkMode: boolean, _themeId?: string) => {
  darkAppearance = isDarkMode;
  await applySystemBars();
};

export const setSystemBarsImmersive = async (active: boolean) => {
  immersive = active;
  await applySystemBars();
};

export const configureStatusBar = async (isDarkMode: boolean, themeId?: string) => {
  await updateStatusBarStyle(isDarkMode, themeId);
  if (!Capacitor.isNativePlatform() || initialized) return;
  initialized = true;
  await App.addListener('appStateChange', ({ isActive }) => {
    if (isActive) void applySystemBars();
  });
  window.addEventListener('orientationchange', () => { void applySystemBars(); });
};