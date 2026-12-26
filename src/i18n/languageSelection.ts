/** Device regional variants use the app's language bundle; Portuguese is Brazilian. */
export const supportedLanguages = ['en', 'es', 'fr', 'de', 'pt', 'ar', 'he', 'ko', 'it', 'zh', 'hi', 'ur', 'tr', 'ja', 'bn', 'ru', 'id', 'mr', 'te', 'ta'] as const;
export function normalizeLanguage(tag?: string | null): string | undefined {
  const base = tag?.trim().toLowerCase().replace(/_/g, '-').split('-')[0];
  return supportedLanguages.includes(base as typeof supportedLanguages[number]) ? base : undefined;
}
export function resolveInitialLanguage(saved: string | null | undefined, deviceTags: readonly string[]): string {
  const selected = normalizeLanguage(saved);
  if (selected) return selected;
  for (const tag of deviceTags) {
    const language = normalizeLanguage(tag);
    if (language) return language;
  }
  return 'en';
}
