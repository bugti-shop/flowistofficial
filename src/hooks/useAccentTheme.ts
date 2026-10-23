import { useSyncExternalStore } from 'react';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { applyAccent, DEFAULT_ACCENT, normalizeAccent, type AccentThemeId } from '@/utils/accentThemes';

let selected: AccentThemeId = DEFAULT_ACCENT;
let revision = 0;
const listeners = new Set<() => void>();
export const getAccentTheme = () => selected;
export const reapplyAccentTheme = () => applyAccent(selected);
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