import i18n from './index';
import keys from './displayKeys.json';
/** Translate app-owned labels/hints only. Never call on personal note/task titles. */
export function displayText(text: string): string {
  const key = (keys as Record<string, string>)[text];
  return key ? i18n.t(key, text) : text;
}
export function exampleHint(text: string): string {
  const key = (keys as Record<string, string>)['e.g. {{example}}'];
  return i18n.t(key, 'e.g. {{example}}', { example: displayText(text) });
}
/** Translation key of an app-owned sentence that carries {{tokens}}. */
export function displayKey(text: string): string {
  return (keys as Record<string, string>)[text] || text;
}
