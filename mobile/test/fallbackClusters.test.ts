import { describe, expect, it } from 'vitest';

import { fallbackRuns } from '../src/ui/fallback';

describe('a character cluster is drawn in one face', () => {
  it('keeps a decomposed Vietnamese letter with its marks', () => {
    expect(fallbackRuns('Phô\u0301 cô\u0309', 'Poppins-600')).toEqual([
      { text: 'Ph', family: 'Poppins-600' },
      { text: 'ô\u0301', family: null },
      { text: ' c', family: 'Poppins-600' },
      { text: 'ô\u0309', family: null },
    ]);
    expect(fallbackRuns('Phô\u0301 cô\u0309', 'Geist-500')).toEqual([
      { text: 'Phô\u0301 c', family: 'Geist-500' },
      { text: 'ô\u0309', family: null },
    ]);
  });

  it('keeps a keycap whole', () => {
    expect(fallbackRuns('1\uFE0F\u20E3 first', 'Poppins-400')).toEqual([
      { text: '1\uFE0F\u20E3', family: null },
      { text: ' first', family: 'Poppins-400' },
    ]);
  });

  it('keeps a joined emoji whole, though Poppins holds the joiner', () => {
    expect(fallbackRuns('👨\u200D👩\u200D👧 Family', 'Poppins-400')).toEqual([
      { text: '👨\u200D👩\u200D👧', family: null },
      { text: ' Family', family: 'Poppins-400' },
    ]);
  });

  it('keeps an emoji with its presentation selector or skin tone, and a flag', () => {
    expect(fallbackRuns('❤\uFE0F 👍🏽 🇻🇳', 'Poppins-400')).toEqual([
      { text: '❤\uFE0F', family: null },
      { text: ' ', family: 'Poppins-400' },
      { text: '👍🏽', family: null },
      { text: ' ', family: 'Poppins-400' },
      { text: '🇻🇳', family: null },
    ]);
  });
});
