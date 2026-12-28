import { describe, expect, it } from 'vitest';
import { resolveInitialLanguage, normalizeLanguage } from '@/i18n/languageSelection';

describe('first installation device language', () => {
  it.each([['es-MX', 'es'], ['pt-BR', 'pt'], ['id-ID', 'id'], ['ja-JP', 'ja'], ['ko-KR', 'ko'], ['de-DE', 'de'], ['fr-FR', 'fr']])('starts in %s without a saved choice', (device, expected) => {
    expect(resolveInitialLanguage(null, [device])).toBe(expected);
  });
  it('keeps a user-selected language ahead of the device language', () => {
    expect(resolveInitialLanguage('fr', ['ko-KR'])).toBe('fr');
  });
  it('uses the first supported device language and safely falls back', () => {
    expect(resolveInitialLanguage(null, ['xx-YY', 'pt-BR'])).toBe('pt');
    expect(resolveInitialLanguage(null, ['xx-YY'])).toBe('en');
  });
  it('recognizes regional and underscore variants', () => {
    expect(normalizeLanguage('PT_br')).toBe('pt');
    expect(normalizeLanguage('unsupported')).toBeUndefined();
  });
});
