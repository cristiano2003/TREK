import { SUPPORTED_LANGUAGE_CODES, getIntlLanguage } from '@trek/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ICU = Intl.PluralRules;
const COUNTS = [...Array.from({ length: 230 }, (_, n) => n), 1000, 1001, 1000000, 2000000, 0.5, 1.5, 2.25];

afterEach(() => {
  Object.defineProperty(Intl, 'PluralRules', { value: ICU, configurable: true, writable: true });
  vi.resetModules();
});

/** The plural rules the app runs with on an engine that has none (Hermes). */
async function polyfilled(): Promise<typeof Intl.PluralRules> {
  Object.defineProperty(Intl, 'PluralRules', { value: undefined, configurable: true, writable: true });
  vi.resetModules();
  await import('../src/polyfills');
  return Intl.PluralRules;
}

describe('Intl.PluralRules on an engine without it', () => {
  it.each(SUPPORTED_LANGUAGE_CODES.map(getIntlLanguage))('picks the CLDR category for %s', async (locale) => {
    const Rules = await polyfilled();
    const ours = new Rules(locale);
    const icu = new ICU(locale);
    expect(COUNTS.map((n) => `${n}:${ours.select(n)}`)).toEqual(COUNTS.map((n) => `${n}:${icu.select(n)}`));
  });
});
