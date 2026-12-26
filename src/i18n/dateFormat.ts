import { format as originalFormat } from 'date-fns';
import { enUS, es, ptBR, id, ja, ko, de, fr, ar, he, it, zhCN, hi, tr, bn, ru } from 'date-fns/locale';
import i18n from './index';
const locales = { en: enUS, es, pt: ptBR, id, ja, ko, de, fr, ar, he, it, zh: zhCN, hi, tr, bn, ru };
export const dateLocale = () => locales[i18n.resolvedLanguage || i18n.language] || enUS;
/** Date keys/numeric input formats stay unchanged; only display words localize. */
export const format: typeof originalFormat = (date, pattern, options) => originalFormat(date, pattern, { locale: dateLocale(), ...options });
