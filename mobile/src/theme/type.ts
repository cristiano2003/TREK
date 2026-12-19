import type { TextStyle } from 'react-native';

import { TAILWIND } from './cssVars.gen';

type Weight = 400 | 500 | 600 | 700;
type Face = 'Poppins' | 'Geist';

/**
 * Where the glyphs sit in a line box differs between WebKit and React Native:
 * WebKit centres ceil(ascent) + ceil(descent) in the line height, while RN
 * centres the font's whole line height (lineGap included) and, when the line
 * is shorter than that, sits the glyphs on its bottom. These are the
 * differences, in device pixels, measured on the simulator with
 * src/parity/Calibrate.tsx (WebKit minus RN, the web's own font files on both
 * sides), per face, size and line height the assistant uses. RN moves the
 * glyphs by that much and keeps the box, so layout stays the web's.
 */
const BASELINE_PX: Readonly<Record<string, number>> = {
  'Poppins:14:21': 0,
  'Poppins:12:16.8': -1,
  'Poppins:13.5:16.875': 3,
  'Poppins:12:15': 2,
  'Poppins:14:17.5': 3,
  'Poppins:13:19.5': 0,
  'Poppins:16:24': 0,
  'Geist:12:16.8': 1,
  'Geist:12:12': 3,
  'Geist:10.5:10.5': 1,
  // The day plan's (measured against its web baseline, src/plan and src/screens/TripScreen.tsx).
  'Poppins:12:14.4': 3,
  'Poppins:18:27': -1,
  'Poppins:12:18': -1,
  'Geist:10.5:15.75': -1,
  'Geist:9:9': 3,
};
const BADGE_PX: Readonly<Record<string, number>> = { 'Poppins:12': -2, 'Geist:12': 1, 'Geist:10.5': -1 };
/** The same measurement for a TextInput, which places its line apart from Text. */
const TEXT_INPUT_BASELINE_PX: Readonly<Record<string, number>> = { 'Poppins:14:21': -1 };

const DEVICE_SCALE = 3;
const shift = (px: number | undefined): TextStyle =>
  px ? { transform: [{ translateY: px / DEVICE_SCALE }] } : {};

const family = (face: Face, weight: Weight) => `${face}-${face === 'Geist' && weight === 700 ? 600 : weight}`;

const lineFont =
  (baselinePx: Readonly<Record<string, number>>) =>
  (size: number, lineHeight: number, weight: Weight = 400, face: Face = 'Poppins'): TextStyle => ({
    fontFamily: family(face, weight),
    fontSize: size,
    lineHeight,
    ...shift(baselinePx[`${face}:${size}:${lineHeight}`]),
  });

export const font = lineFont(BASELINE_PX);

/** `font`, with the glyphs moved by `px` device pixels where a style's table entry does not hold in a given layout. */
export const fontShifted = (size: number, lineHeight: number, weight: Weight, face: Face, px: number): TextStyle => ({
  ...font(size, lineHeight, weight, face),
  transform: [{ translateY: px / DEVICE_SCALE }],
});
const textInputFont = lineFont(TEXT_INPUT_BASELINE_PX);

export function badgeFont(size: number, weight: Weight = 400, face: Face = 'Poppins'): TextStyle {
  return { fontFamily: family(face, weight), fontSize: size, ...shift(BADGE_PX[`${face}:${size}`]) };
}

const { body, caption } = TAILWIND.fontSize;

export const TYPE = {
  body: (weight: Weight = 400) => font(body.fontSize, body.lineHeight, weight),
  caption: (weight: Weight = 400) => font(caption.fontSize, caption.lineHeight, weight),
  faint: (weight: Weight = 400) => font(caption.fontSize, caption.lineHeight, weight, 'Geist'),
  bodyInput: () => textInputFont(body.fontSize, body.lineHeight),
};
