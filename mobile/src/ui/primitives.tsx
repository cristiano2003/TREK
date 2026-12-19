import type { LucideIcon } from 'lucide-react-native';

import { useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, type TextProps, type TextStyle, View, type ViewStyle } from 'react-native';

import { useTheme } from '../theme/theme';

/**
 * Text as the web sets it: no system text scaling (the web keeps its own
 * text-size setting), and a box exactly as tall as its lines. React Native
 * rounds a text's measured height up to the next device pixel (21 becomes
 * 21.33, 16.8 becomes 17), so every line of text would push what follows it a
 * third of a point further than the web does; the height here is the line
 * count times the line height, as CSS lays it out.
 */
export function T({
  style,
  onTextLayout,
  numberOfLines,
  fit = false,
  ...rest
}: TextProps & {
  style?: StyleProp<TextStyle>;
  /**
   * Size the box to the text's own width, unrounded, as a shrink-to-fit
   * inline box is on the web (a button's label, a chip): React Native rounds
   * a text's width up to the next device pixel, which moves what sits after it.
   */
  fit?: boolean;
}) {
  const flat = StyleSheet.flatten(style) ?? {};
  const lineHeight = flat.lineHeight;
  const num = (v: unknown) => (typeof v === 'number' ? v : 0);
  const pad =
    num(flat.paddingTop ?? flat.paddingVertical ?? flat.padding) + num(flat.paddingBottom ?? flat.paddingVertical ?? flat.padding);
  const [lines, setLines] = useState(numberOfLines === 1 ? 1 : 0);
  const [width, setWidth] = useState<number | null>(null);
  const exact = lineHeight && lines > 0 ? { height: lines * lineHeight + pad } : null;
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={numberOfLines}
      {...rest}
      onTextLayout={(e) => {
        const count = numberOfLines ? Math.min(numberOfLines, e.nativeEvent.lines.length) : e.nativeEvent.lines.length;
        if (count !== lines) setLines(count);
        if (fit) {
          const widest = Math.max(...e.nativeEvent.lines.map((l) => l.width));
          if (widest > 0 && widest !== width) setWidth(widest);
        }
        onTextLayout?.(e);
      }}
      style={[style, exact, fit && width !== null ? { width } : null]}
    />
  );
}

export function IconButton({
  icon: Icon,
  label,
  onPress,
  disabled,
  color,
  style,
}: {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && { backgroundColor: theme.surface.hover },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      <Icon size={14} strokeWidth={2} color={color ?? theme.content.muted} />
    </Pressable>
  );
}

/**
 * The icon of a web button whose action this app does not have (the map, an
 * attachment): drawn where the web draws it, so the screen matches, but not a
 * control: nothing to press, and hidden from VoiceOver.
 */
export function IconGlyph({ icon: Icon, size = 14, strokeWidth = 2, style }: { icon: LucideIcon; size?: number; strokeWidth?: number; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.iconButton, style]}>
      <Icon size={size} strokeWidth={strokeWidth} color={theme.content.muted} />
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 28, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
