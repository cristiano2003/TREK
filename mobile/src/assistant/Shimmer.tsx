import { useEffect, useRef } from 'react';
import { Animated, Easing, type StyleProp, StyleSheet, type TextStyle, View } from 'react-native';

import { useTheme } from '../theme/theme';
import { T } from '../ui/primitives';
import { useReducedMotion } from '../ui/reducedMotion';

export function Shimmer({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, pulse]);
  return (
    <View accessibilityRole="text" accessibilityLiveRegion="polite">
      <T numberOfLines={1} style={[style, { color: theme.content.muted }]}>
        {text}
      </T>
      {!reduced && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: pulse }]} pointerEvents="none">
          <T numberOfLines={1} style={[style, { color: theme.content.DEFAULT }]}>
            {text}
          </T>
        </Animated.View>
      )}
    </View>
  );
}
