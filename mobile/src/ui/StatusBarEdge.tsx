import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const STOPS: readonly [px: number, alpha: number][] = [
  [0, 0.437],
  [12, 0.433],
  [24, 0.429],
  [36, 0.423],
  [48, 0.411],
  [60, 0.398],
  [72, 0.382],
  [84, 0.358],
  [96, 0.324],
  [108, 0.275],
  [120, 0.213],
  [132, 0.15],
  [144, 0.092],
  [156, 0.047],
  [168, 0.016],
  [180, 0],
];
const HEIGHT = 60;

export function StatusBarEdge({ dark }: { dark: boolean }) {
  if (!dark) return null;
  return (
    <Svg pointerEvents="none" style={styles.edge} width="100%" height={HEIGHT}>
      <Defs>
        <LinearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
          {STOPS.map(([px, a]) => (
            <Stop key={px} offset={px / 3 / HEIGHT} stopColor="#ffffff" stopOpacity={a} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height={HEIGHT} fill="url(#edge)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute', top: 0, left: 0, right: 0, height: HEIGHT },
});
