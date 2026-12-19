/**
 * Extended grapheme clusters (UAX #29), the units WebKit picks a face for. Hermes
 * has no Intl.Segmenter, so the rules that decide a face are written out here:
 * CR LF (GB3), controls (GB4, GB5), marks, variation selectors, skin tones and
 * joiners that extend what precedes them (GB9), spacing marks (GB9a), emoji
 * joined by ZWJ (GB11) and flags as pairs of regional indicators (GB12, GB13).
 * and Indic conjuncts, a consonant joined to the next through a virama (GB9c),
 * since Poppins lacks some of those letters (ऩ, ऴ). Left out, as no name in TREK
 * needs them to pick its face: Hangul jamo sequences (GB6-8) and prepended marks
 * (GB9b).
 */
const CR = 0x0d;
const LF = 0x0a;
const ZWJ = 0x200d;

const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}\p{Cf}]/u;
const EXTEND = /[\p{Grapheme_Extend}\p{Emoji_Modifier}]/u;
// Thai and Lao SARA AM are letters that UAX #29 counts as spacing marks.
const SPACING_MARK = /[\p{Mc}\u0E33\u0EB3]/u;
const PICTOGRAPHIC = /\p{Extended_Pictographic}/u;
const REGIONAL_INDICATOR = /\p{Regional_Indicator}/u;
// Indic_Conjunct_Break: the viramas that link, and the consonants they link (graphemes.test.ts holds both to ICU).
const LINKER = /[\u094D\u09CD\u0ACD\u0B4D\u0C4D\u0D4D]/u;
const CONSONANT =
  /[\u0915-\u0939\u0958-\u095F\u0978-\u097F\u0995-\u09A8\u09AA-\u09B0\u09B2\u09B6-\u09B9\u09DC-\u09DD\u09DF\u09F0-\u09F1\u0A95-\u0AA8\u0AAA-\u0AB0\u0AB2-\u0AB3\u0AB5-\u0AB9\u0AF9\u0B15-\u0B28\u0B2A-\u0B30\u0B32-\u0B33\u0B35-\u0B39\u0B5C-\u0B5D\u0B5F\u0B71\u0C15-\u0C28\u0C2A-\u0C39\u0C58-\u0C5A\u0D15-\u0D3A]/u;

/** Where a cluster stands in a conjunct: none, after a consonant, or after its virama. */
type Conjunct = 'none' | 'consonant' | 'linked';

function conjunctAfter(state: Conjunct, ch: string, cp: number): Conjunct {
  if (CONSONANT.test(ch)) return 'consonant';
  if (state === 'none') return 'none';
  if (LINKER.test(ch)) return 'linked';
  return cp === ZWJ || EXTEND.test(ch) ? state : 'none';
}

// A format character that extends (the joiners, an emoji tag's letters) is not a control.
const isControl = (ch: string, cp: number) => cp !== ZWJ && CONTROL.test(ch) && !EXTEND.test(ch);

export function graphemes(text: string): string[] {
  const clusters: string[] = [];
  let cluster = '';
  let prev: { ch: string; cp: number } | null = null;
  let indicators = 0;
  let pictographic = false;
  let joined = false;
  let conjunct: Conjunct = 'none';
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (prev && breaksBefore(prev, ch, cp, indicators, joined, conjunct)) {
      clusters.push(cluster);
      cluster = '';
    }
    cluster += ch;
    const indicator = REGIONAL_INDICATOR.test(ch);
    indicators = indicator ? indicators + 1 : 0;
    joined = cp === ZWJ && pictographic;
    pictographic = PICTOGRAPHIC.test(ch) || (pictographic && EXTEND.test(ch));
    conjunct = conjunctAfter(conjunct, ch, cp);
    prev = { ch, cp };
  }
  if (cluster) clusters.push(cluster);
  return clusters;
}

function breaksBefore(
  prev: { ch: string; cp: number },
  ch: string,
  cp: number,
  indicators: number,
  joined: boolean,
  conjunct: Conjunct,
): boolean {
  if (prev.cp === CR && cp === LF) return false;
  if (prev.cp === CR || prev.cp === LF || isControl(prev.ch, prev.cp)) return true;
  if (cp === CR || cp === LF || isControl(ch, cp)) return true;
  if (cp === ZWJ || EXTEND.test(ch) || SPACING_MARK.test(ch)) return false;
  if (joined && PICTOGRAPHIC.test(ch)) return false;
  if (conjunct === 'linked' && CONSONANT.test(ch)) return false;
  if (indicators % 2 === 1 && REGIONAL_INDICATOR.test(ch)) return false;
  return true;
}
