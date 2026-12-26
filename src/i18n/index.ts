import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { Capacitor } from '@capacitor/core';
import { resolveInitialLanguage, supportedLanguages } from './languageSelection';

// Only load English eagerly — all other languages load on demand
import en from './locales/en.json';

// Lazy locale loaders — only fetched when user switches language
const lazyLocales: Record<string, () => Promise<any>> = {
  es: () => import('./locales/es.json'),
  fr: () => import('./locales/fr.json'),
  de: () => import('./locales/de.json'),
  pt: () => import('./locales/pt.json'),
  ar: () => import('./locales/ar.json'),
  he: () => import('./locales/he.json'),
  ko: () => import('./locales/ko.json'),
  it: () => import('./locales/it.json'),
  zh: () => import('./locales/zh.json'),
  hi: () => import('./locales/hi.json'),
  ur: () => import('./locales/ur.json'),
  tr: () => import('./locales/tr.json'),
  ja: () => import('./locales/ja.json'),
  bn: () => import('./locales/bn.json'),
  ru: () => import('./locales/ru.json'),
  id: () => import('./locales/id.json'),
  mr: () => import('./locales/mr.json'),
  te: () => import('./locales/te.json'),
  ta: () => import('./locales/ta.json'),
};

// RTL languages
const rtlLanguages = ['ar', 'he', 'ur'];

// An automatic choice is not persisted as an explicit override.
async function initialLanguage(): Promise<string> {
  let saved: string | null = null;
  try { saved = localStorage.getItem('flowist_language'); } catch { /* private browsing */ }
  let tags = typeof navigator === 'undefined' ? [] : [...(navigator.languages || []), navigator.language];
  if (Capacitor.isNativePlatform()) {
    try {
      const { Device } = await import('@capacitor/device');
      const { value } = await Device.getLanguageTag();
      tags = [value, ...tags];
    } catch { /* WebView language remains the safe fallback. */ }
  }
  return resolveInitialLanguage(saved, tags);
}

// The backend loads a bundle BEFORE languageChanged fires. This avoids stale
// English fallback text when a user changes language while a sheet is open.
i18n.use({
  type: 'backend' as const,
  read(lng: string, _namespace: string, callback: (error: Error | null, data?: object) => void) {
    if (lng === 'en') { callback(null, en); return; }
    const loader = lazyLocales[lng];
    if (!loader) { callback(null, {}); return; }
    loader().then(mod => callback(null, mod.default)).catch(error => callback(error));
  },
}).use(initReactI18next);

i18n.on('languageChanged', lng => {
  document.documentElement.dir = rtlLanguages.includes(lng) ? 'rtl' : 'ltr';
  document.documentElement.lang = lng === 'pt' ? 'pt-BR' : lng;
});

export const i18nReady = initialLanguage().then(lng => i18n.init({
  lng,
  resources: { en: { translation: en } },
  partialBundledLanguages: true,
  fallbackLng: 'en',
  supportedLngs: [...supportedLanguages],
  load: 'languageOnly',
  interpolation: { escapeValue: false },
}));

export async function selectLanguage(code: string): Promise<void> {
  await i18nReady;
  const lng = resolveInitialLanguage(code, []);
  await i18n.changeLanguage(lng);
  try { localStorage.setItem('flowist_language', lng); } catch { /* Settings also persist the choice. */ }
}

export default i18n;

export const languages = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'de', name: 'German', nativeName: 'Deutsch' },
  { code: 'pt', name: 'Portuguese (Brazil)', nativeName: 'Português (Brasil)' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', rtl: true },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', rtl: true },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', rtl: true },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
];

export const isRtlLanguage = (langCode: string) => rtlLanguages.includes(langCode);
