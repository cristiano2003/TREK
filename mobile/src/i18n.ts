import { getIntlLanguage, getLocaleForLanguage, type SupportedLanguageCode } from '@trek/shared';
import type { TranslationStrings } from '@trek/shared/i18n';
import en from '@trek/shared/i18n/en';
import { resolveTemplate } from '@trek/web/i18n/resolveTemplate';
import { create } from 'zustand';

type Catalogue = { default: TranslationStrings };

// One loader per language, as the web's TranslationContext has them: only the account's language is read.
const LOADERS: Record<SupportedLanguageCode, () => Promise<Catalogue>> = {
  en: async () => ({ default: en }),
  de: () => import('@trek/shared/i18n/de'),
  es: () => import('@trek/shared/i18n/es'),
  et: () => import('@trek/shared/i18n/et'),
  fr: () => import('@trek/shared/i18n/fr'),
  hu: () => import('@trek/shared/i18n/hu'),
  it: () => import('@trek/shared/i18n/it'),
  tr: () => import('@trek/shared/i18n/tr'),
  ru: () => import('@trek/shared/i18n/ru'),
  zh: () => import('@trek/shared/i18n/zh'),
  'zh-TW': () => import('@trek/shared/i18n/zh-TW'),
  nl: () => import('@trek/shared/i18n/nl'),
  id: () => import('@trek/shared/i18n/id'),
  ar: () => import('@trek/shared/i18n/ar'),
  az: () => import('@trek/shared/i18n/az'),
  he: () => import('@trek/shared/i18n/he'),
  br: () => import('@trek/shared/i18n/br'),
  cs: () => import('@trek/shared/i18n/cs'),
  sk: () => import('@trek/shared/i18n/sk'),
  pl: () => import('@trek/shared/i18n/pl'),
  ja: () => import('@trek/shared/i18n/ja'),
  ko: () => import('@trek/shared/i18n/ko'),
  th: () => import('@trek/shared/i18n/th'),
  uk: () => import('@trek/shared/i18n/uk'),
  gr: () => import('@trek/shared/i18n/gr'),
  sv: () => import('@trek/shared/i18n/sv'),
  vi: () => import('@trek/shared/i18n/vi'),
  ca: () => import('@trek/shared/i18n/ca'),
};

/** The account's language (TREK's code, `settings.language`) and its strings, loaded together. */
export const useLocale = create<{ language: string; strings: TranslationStrings }>(() => ({ language: 'en', strings: en }));

/** Switches to `language`; a language TREK does not have is English, and a catalogue that fails to load keeps the current one. */
export async function setLanguage(language: string): Promise<void> {
  const known = Object.hasOwn(LOADERS, language) ? (language as SupportedLanguageCode) : 'en';
  try {
    const { default: strings } = await LOADERS[known]();
    useLocale.setState({ language: known, strings });
  } catch {
    // Keep the strings on screen.
  }
}

/** The language a request names (the web sends `settings.language`). */
export const requestLocale = (): string => useLocale.getState().language;

/** The locale dates and numbers are written in (the web's `getLocaleForLanguage`). */
export const intlLocale = (): string => getLocaleForLanguage(useLocale.getState().language);

export type Translate = (key: string, params?: Record<string, string | number>) => string;

export const t: Translate = (key, params) => {
  const { language, strings } = useLocale.getState();
  let value = resolveTemplate(strings, getIntlLanguage(language), key, params);
  if (params) {
    for (const [k, v] of Object.entries(params)) value = value.replace(new RegExp(`\\{${k}\\}`, 'g'), () => String(v));
  }
  return value;
};
