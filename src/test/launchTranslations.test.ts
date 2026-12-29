import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import keys from '@/i18n/displayKeys.json';
import { ONBOARDING_TEXT, ONBOARDING_TEMPLATES } from '@/components/firstLaunch/strings';
import { localizeLaunchHtml } from '@/components/firstLaunch/launchDocument';

const html = readFileSync('src/components/firstLaunch/onboarding.html', 'utf8');
const lookup = (locale: Record<string, unknown>, key: string) => key.split('.').reduce<any>((value, part) => value?.[part], locale);

describe('Onboarding localization', () => {
  it.each(['es', 'pt', 'fr', 'de', 'id', 'ja', 'ko'])('has every onboarding sentence in %s', (language) => {
    const locale = JSON.parse(readFileSync(`src/i18n/locales/${language}.json`, 'utf8'));
    for (const text of [...ONBOARDING_TEXT, ...Object.values(ONBOARDING_TEMPLATES)]) {
      const translated = lookup(locale, (keys as Record<string, string>)[text]);
      expect(translated, text).toBeTruthy();
      expect((translated.match(/\{\{\w+\}\}/g) || []).sort()).toEqual((text.match(/\{\{\w+\}\}/g) || []).sort());
    }
  });

  it('rewrites static, typed and counted wording and keeps the script valid', () => {
    const out = localizeLaunchHtml(html, (text) => `«${text.replace('Flowist', 'Flowist')}»`, 'ko');
    expect(out).toContain('«Continue offline»');
    expect(out).toContain("'«Welcome to Flowist!»'");
    expect(out).toContain('«${completedCount} of 3 done»');
    expect(out).toContain('«0 of 4 done»');
    expect(out).not.toContain("'en-US'");
    expect(out).toContain('aria-label="Back"');
    const script = out.slice(out.lastIndexOf('<script>') + 8, out.lastIndexOf('</script>'));
    expect(() => new Function(script)).not.toThrow();
  });

  it('leaves the English document untouched', () => {
    expect(localizeLaunchHtml(html, (text) => text, 'en-US')).toBe(html);
  });
});
