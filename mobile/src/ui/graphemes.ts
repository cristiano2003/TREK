/**
 * Extended grapheme clusters (UAX #29), the units WebKit picks a face for. Hermes
 * has no Intl.Segmenter, so the rules that decide a face are written out here:
 * CR LF (GB3), controls (GB4, GB5), marks, variation selectors, skin tones and
 * joiners that extend what precedes them (GB9), spacing marks (GB9a), emoji
 * joined by ZWJ (GB11) and flags as pairs of regional indicators (GB12, GB13).
 * Left out, as no name in TREK needs them to pick its face: Hangul jamo sequences
 * (GB6-8), prepended marks (GB9b) and Indic conjuncts (GB9c), whose parts sit in
 * the same face as their neighbours.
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

// A format character that extends (the joiners, an emoji tag's letters) is not a control.
const isControl = (ch: string, cp: number) => cp !== ZWJ && CONTROL.test(ch) && !EXTEND.test(ch);

/** `text` cut into its grapheme clusters. */
export function graphemes(text: string): string[] {
  const clusters: string[] = [];
  let cluster = '';
  let prev: { ch: string; cp: number } | null = null;
  // Regional indicators in a row up to here: a flag is a pair.
  let indicators = 0;
  // Whether what precedes is an emoji, its extenders, then a joiner (GB11).
  let pictographic = false;
  let joined = false;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    if (prev && breaksBefore(prev, ch, cp, indicators, joined)) {
      clusters.push(cluster);
      cluster = '';
    }
    cluster += ch;
    const indicator = REGIONAL_INDICATOR.test(ch);
    indicators = indicator ? indicators + 1 : 0;
    joined = cp === ZWJ && pictographic;
    pictographic = PICTOGRAPHIC.test(ch) || (pictographic && EXTEND.test(ch));
    prev = { ch, cp };
  }
  if (cluster) clusters.push(cluster);
  return clusters;
}

function breaksBefore(prev: { ch: string; cp: number }, ch: string, cp: number, indicators: number, joined: boolean): boolean {
  if (prev.cp === CR && cp === LF) return false;
  if (prev.cp === CR || prev.cp === LF || isControl(prev.ch, prev.cp)) return true;
  if (cp === CR || cp === LF || isControl(ch, cp)) return true;
  if (cp === ZWJ || EXTEND.test(ch) || SPACING_MARK.test(ch)) return false;
  if (joined && PICTOGRAPHIC.test(ch)) return false;
  if (indicators % 2 === 1 && REGIONAL_INDICATOR.test(ch)) return false;
  return true;
}
