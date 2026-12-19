import { describe, expect, it } from 'vitest';

import { fallbackRuns } from '../src/ui/fallback';

/**
 * WebKit picks one face per character cluster, a base letter with its marks, a
 * keycap, a joined emoji, a flag: the first face of the stack that holds all of
 * it, else the system's. A cluster cut between two faces draws its mark or its
 * joiner apart from the rest.
 */
describe('a character cluster is drawn in one face', () => {
  it('keeps a decomposed Vietnamese letter with its marks', () => {
    // NFD, as text pasted from a Mac often is: ô and its acute, ô and its hook. Poppins has neither mark.
    expect(fallbackRuns('Phô\u0301 cô\u0309', 'Poppins-600')).toEqual([
      { text: 'Ph', family: 'Poppins-600' },
      { text: 'ô\u0301', family: null },
      { text: ' c', family: 'Poppins-600' },
      { text: 'ô\u0309', family: null },
    ]);
    // Geist holds the acute, so the whole letter stays in Geist; no face of its stack holds the hook.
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
