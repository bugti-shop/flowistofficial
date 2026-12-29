import { describe, expect, it, vi } from 'vitest';
const language = vi.hoisted(() => ({ language: 'en' }));
vi.mock('@/i18n', () => ({ default: language }));
vi.mock('@/i18n/displayText', () => ({ displayText: (text: string) => text }));
import { launchText } from '@/components/firstLaunch/translations';
describe('New launch localization', () => {
 it.each(['es','pt','fr','de','id','ja','ko'])('localizes welcome and focus in %s', (locale) => {
   language.language=locale;
   expect(launchText('Continue offline')).not.toBe('Continue offline');
   expect(launchText('Start using Flowist')).not.toBe('Start using Flowist');
   expect(launchText('{{count}} of 3 done')).toContain('{{count}}');
 });
});
