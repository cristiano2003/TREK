import { resolveTemplate } from '@trek/web/i18n/resolveTemplate';
import en from '@trek/shared/i18n/en';

export const LOCALE = 'en';

export type Translate = (key: string, params?: Record<string, string | number>) => string;

export const t: Translate = (key, params) => {
  let value = resolveTemplate(en, LOCALE, key, params);
  if (params) {
    for (const [k, v] of Object.entries(params)) value = value.replace(new RegExp(`\\{${k}\\}`, 'g'), () => String(v));
  }
  return value;
};
