import i18n from './index';
import keys from './displayKeys.json';
/** Translate app-owned labels/hints only. Never call on personal note/task titles. */
export function displayText(text: string): string {
  const key = (keys as Record<string, string>)[text];
  return key ? i18n.t(key, text) : text;
}
export function exampleHint(text: string): string {
  return displayText('e.g. {{example}}').replace('{{example}}', displayText(text));
}
