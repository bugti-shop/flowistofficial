import { useSyncExternalStore } from 'react';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { applyAccent, DEFAULT_ACCENT, normalizeAccent, type AccentThemeId } from '@/utils/accentThemes';
import { themeLogoUrl } from '@/utils/themeLogo';
import { updateLauncherIcon } from '@/utils/launcherIcon';

let selected: AccentThemeId = DEFAULT_ACCENT;
let revision = 0;
const listeners = new Set<() => void>();
export const getAccentTheme = () => selected;
export const reapplyAccentTheme = () => {
  applyAccent(selected);
  const url = themeLogoUrl(selected, document.documentElement.classList.contains('dark'));
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(link => {
    link.href = url;
    link.type = 'image/webp';
  });
};
const publish = () => { reapplyAccentTheme(); listeners.forEach(listener => listener()); };

export const initializeAccentTheme = async () => {
  const version = revision;
  const saved = await getSetting<string>('accentTheme', DEFAULT_ACCENT);
  if (version !== revision) return;
  selected = normalizeAccent(saved);
  publish();
};
export const setAccentTheme = (id: AccentThemeId) => {
  revision++;
  selected = normalizeAccent(id);
  publish();
  void setSetting('accentTheme', selected);
  void updateLauncherIcon(selected);
};
window.addEventListener('settingsUpdated', () => { void initializeAccentTheme(); });
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const useAccentTheme = () => ({
  accentTheme: useSyncExternalStore(subscribe, getAccentTheme),
  setAccentTheme,
});