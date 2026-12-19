import { describe, expect, it } from 'vitest';

import { graphemes } from '../src/ui/graphemes';

/** ICU's clusters, as WebKit cuts them: Node has Intl.Segmenter, the phone's Hermes does not. */
const icu = (text: string) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);

const CORPUS = [
  'Kyoto in June',
  'Phố cổ Hà Nội',
  'Pho\u0302\u0301 co\u0302\u0309 Ha\u0300 Nô\u0323i',
  'Việt Nam, Vie\u0323\u0302t Nam',
  'café, cafe\u0301',
  '1\uFE0F\u20E3 first, #\uFE0F\u20E3, *\u20E3',
  '👨\u200D👩\u200D👧 Family',
  '👩🏽\u200D💻 at work, 👍🏿',
  '🏳\uFE0F\u200D🌈 and 🏴\u200D☠\uFE0F',
  '🇯🇵🇻🇳🇩🇪 flags, odd 🇯',
  '❤\uFE0F ❤\uFE0E ↔\uFE0E',
  '🏴\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F} Scotland',
  'a\u00A0b x\u200By a\u200Cb a\u200Db',
  'line\r\nnext\nlast\u2028',
  'Tokyo → Kyoto · 21° · €5 – “ok”…',
  '東京, 서울, مرحبا, שלום',
  'ก่อน ที่ แม่น้ำ',
  '\u0301 leading mark',
];

describe('grapheme clusters', () => {
  it.each(CORPUS)('cuts %j where ICU does', (text) => {
    expect(graphemes(text)).toEqual(icu(text));
  });
});
