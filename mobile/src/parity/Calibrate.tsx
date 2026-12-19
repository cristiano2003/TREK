import { useFonts } from 'expo-font';
import { Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { FONT_FILES } from '../theme/fonts';

export const SAMPLES: { face: 'Poppins' | 'Geist'; weight: number; size: number; lh: number; badge?: boolean }[] = [
  { face: 'Poppins', weight: 400, size: 14, lh: 21 },
  { face: 'Poppins', weight: 600, size: 14, lh: 21 },
  { face: 'Poppins', weight: 400, size: 12, lh: 16.8 },
  { face: 'Poppins', weight: 500, size: 12, lh: 16.8 },
  { face: 'Poppins', weight: 700, size: 13.5, lh: 16.875 },
  { face: 'Poppins', weight: 400, size: 12, lh: 15 },
  { face: 'Poppins', weight: 600, size: 14, lh: 17.5 },
  { face: 'Poppins', weight: 500, size: 13, lh: 19.5 },
  { face: 'Geist', weight: 400, size: 12, lh: 16.8 },
  { face: 'Geist', weight: 500, size: 12, lh: 12 },
  { face: 'Poppins', weight: 600, size: 12, lh: 12 },
  { face: 'Poppins', weight: 600, size: 13.5, lh: 21 },
  { face: 'Geist', weight: 400, size: 10.5, lh: 10.5 },
  { face: 'Poppins', weight: 400, size: 16, lh: 24 },
  { face: 'Poppins', weight: 600, size: 12, lh: 12, badge: true },
  { face: 'Geist', weight: 500, size: 12, lh: 12, badge: true },
  { face: 'Geist', weight: 400, size: 10.5, lh: 10.5, badge: true },
];
const TOP = 80;
const STEP = 36;
const TEXT = 'HHxgÉ Kyoto';

export function CalibrateNative() {
  const [loaded] = useFonts(FONT_FILES);
  if (!loaded) return null;
  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      {SAMPLES.map((s, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: 20,
            top: TOP + i * STEP,
            height: s.badge ? 16 : s.lh,
            backgroundColor: '#eee',
            justifyContent: 'center',
          }}
        >
          <Text
            allowFontScaling={false}
            style={{ fontFamily: `${s.face}-${s.weight}`, fontSize: s.size, lineHeight: s.badge ? undefined : s.lh, color: '#000' }}
          >
            {TEXT}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function CalibrateWeb({ fontOrigin }: { fontOrigin: string }) {
  const faces = [
    ['Poppins', 'poppins', [400, 500, 600, 700]],
    ['Geist Sans', 'geist-sans', [400, 500, 600]],
  ] as const;
  const css = faces
    .flatMap(([family, pkg, weights]) =>
      weights.map(
        (w) =>
          `@font-face{font-family:'${family}';font-weight:${w};src:url(${fontOrigin}/fonts/${pkg}/${pkg}-latin-${w}-normal.woff2) format('woff2');}`
      )
    )
    .join('');
  const body = SAMPLES.map(
    (s, i) =>
      `<div style="position:absolute;left:20px;top:${TOP + i * STEP}px;height:${s.badge ? 16 : s.lh}px;display:flex;align-items:center;background:#eee;font-family:'${s.face === 'Geist' ? 'Geist Sans' : 'Poppins'}';font-weight:${s.weight};font-size:${s.size}px;line-height:${s.lh}px;color:#000;white-space:nowrap">${TEXT}</div>`
  ).join('');
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}html,body{margin:0;background:#fff;-webkit-text-size-adjust:100%}</style></head><body>${body}</body></html>`;
  return (
    <WebView
      source={{ html, baseUrl: fontOrigin }}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      bounces={false}
      style={{ flex: 1 }}
    />
  );
}
