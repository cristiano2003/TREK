/**
 * Hermes has Intl.DateTimeFormat but not Intl.PluralRules, which the shared
 * plural helpers (resolvePluralKey) ask for every count-bearing string, in the
 * account's language. This is the CLDR cardinal rule of each language, from
 * make-plural (generated from CLDR, as ICU's are); an engine that has the real
 * thing keeps it.
 */
import * as CARDINALS from 'make-plural/cardinals';
import * as CATEGORIES from 'make-plural/pluralCategories';

type Rule = (n: number | string) => Intl.LDMLPluralRule;
const RULES = CARDINALS as unknown as Readonly<Record<string, Rule>>;
const KNOWN = CATEGORIES as unknown as Readonly<Record<string, { cardinal: Intl.LDMLPluralRule[] }>>;

/** The make-plural name of a BCP 47 tag: its own (`pt_PT`) when CLDR has one, else its language's (`pt`). */
function ruleName(tag: string): string | null {
  const [language = '', region] = tag.replace('_', '-').split('-');
  const full = region ? `${language.toLowerCase()}_${region.toUpperCase()}` : '';
  if (full && Object.hasOwn(RULES, full)) return full;
  return Object.hasOwn(RULES, language.toLowerCase()) ? language.toLowerCase() : null;
}

class CldrPluralRules {
  private readonly locale: string;
  private readonly rule: Rule;

  constructor(locales?: string | readonly string[]) {
    const tags = locales === undefined ? [] : typeof locales === 'string' ? [locales] : locales;
    const tag = tags.find((l) => ruleName(l) !== null) ?? 'en';
    this.locale = tag;
    this.rule = RULES[ruleName(tag) ?? 'en'] as Rule;
  }

  select(n: number): Intl.LDMLPluralRule {
    return this.rule(n);
  }

  resolvedOptions() {
    const name = ruleName(this.locale) ?? 'en';
    return { locale: this.locale, type: 'cardinal' as const, pluralCategories: KNOWN[name]?.cardinal ?? ['other'] };
  }

  static supportedLocalesOf(locales: string | readonly string[]): string[] {
    return (typeof locales === 'string' ? [locales] : [...locales]).filter((l) => ruleName(l) !== null);
  }
}

if (typeof Intl.PluralRules !== 'function') {
  Object.defineProperty(Intl, 'PluralRules', { value: CldrPluralRules, configurable: true, writable: true });
}
