import { ACCENT_THEMES, normalizeAccent, type AccentThemeId } from '@/utils/accentThemes';

// Compact lossless header variants are embedded: a theme change must not wait
// for another image request. Full-resolution/native masters stay untouched.
const logos = import.meta.glob<string>('../assets/theme-logos/runtime/*.webp', { eager: true, import: 'default', query: '?inline' });
const crowns = import.meta.glob<string>('../assets/theme-logos/crown-*.webp', { eager: true, import: 'default', query: '?url' });
export const themeLogoUrl = (id: AccentThemeId, dark = false): string => {
  const theme = normalizeAccent(id);
  return logos[`../assets/theme-logos/runtime/${theme}-${dark ? 'dark' : 'light'}.webp`] ?? '';
};
export const currentThemeLogoUrl = () => themeLogoUrl(
  normalizeAccent(document.documentElement.dataset.accent), document.documentElement.classList.contains('dark'),
);
export const themeCrownUrl = (id: AccentThemeId, dark = false) =>
  crowns[`../assets/theme-logos/crown-${normalizeAccent(id)}-${dark ? 'dark' : 'light'}.webp`] ?? '';
export const nativeIconName = (id: AccentThemeId) => id === 'crimson' ? null : `Flowist_${id.replaceAll('-', '_')}`;
export const launcherThemes = ACCENT_THEMES.map(([id]) => id);