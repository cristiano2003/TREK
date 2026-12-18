/**
 * Hermes has Intl.DateTimeFormat but not Intl.PluralRules, which the shared
 * plural helpers (resolvePluralKey) ask for every count-bearing string. The
 * app speaks English, so this is English's cardinal rule (CLDR: "one" for the
 * integer 1, "other" otherwise); an engine that has the real thing keeps it.
 */
type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

class EnglishPluralRules {
  constructor(private readonly locale: string = 'en') {}
  select(n: number): PluralCategory {
    return n === 1 ? 'one' : 'other';
  }
  resolvedOptions() {
    return { locale: this.locale, type: 'cardinal', pluralCategories: ['one', 'other'] as PluralCategory[] };
  }
  static supportedLocalesOf(locales: string | string[]): string[] {
    return (Array.isArray(locales) ? locales : [locales]).filter((l) => /^en\b/i.test(l));
  }
}

if (typeof Intl.PluralRules !== 'function') {
  Object.defineProperty(Intl, 'PluralRules', { value: EnglishPluralRules, configurable: true, writable: true });
}
