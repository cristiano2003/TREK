import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { MASCOT_MARK } from '../theme/cssVars.gen';

const MDANCINGTREK_CHAT_DOTS_IN_WEB_BASELINE_FRAME = [
  { cx: 67, trekTypingScale: 0.976, trekTypingOpacity: 0.971 },
  { cx: 73, trekTypingScale: 0.518, trekTypingOpacity: 0.422 },
  { cx: 79, trekTypingScale: 0.501, trekTypingOpacity: 0.401 },
];

export function Mascot({ size, ink, cutout }: { size: number; ink: string; cutout: string }) {
  return (
    <Svg width={size} height={(size * 96) / 88} viewBox="0 0 88 96" fill="none">
      <Ellipse cx={44} cy={73} rx={19} ry={3.4} fill={ink} opacity={0.15} />
      <G>
        <Rect x={60} y={44} width={26} height={15} rx={5.5} fill={ink} />
        <Path d="M67 58 L63.5 64 L72 58.5 Z" fill={ink} />
        {MDANCINGTREK_CHAT_DOTS_IN_WEB_BASELINE_FRAME.map((d) => (
          <Circle
            key={d.cx}
            cx={d.cx}
            cy={51.5}
            r={1.9 * d.trekTypingScale}
            fill={cutout}
            opacity={d.trekTypingOpacity}
          />
        ))}
        <G transform="translate(20.5 21.7) scale(0.0313)">
          <Path fill={ink} d={MASCOT_MARK} />
        </G>
        <Circle cx={36} cy={33} r={2.3} fill={cutout} />
        <Circle cx={45} cy={33} r={2.3} fill={cutout} />
        <Circle cx={36.4} cy={33.3} r={1} fill={ink} />
        <Circle cx={45.4} cy={33.3} r={1} fill={ink} />
      </G>
    </Svg>
  );
}
