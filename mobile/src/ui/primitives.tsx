import type { LucideIcon } from 'lucide-react-native';

import { Children, createContext, isValidElement, type ReactNode, useContext, useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, type TextProps, type TextStyle, View, type ViewStyle } from 'react-native';

import { useTheme } from '../theme/theme';
import { fallbackRuns } from './fallback';

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** The family a nested text draws in when it names none: its parent's. */
const FamilyContext = createContext<string | null>(null);

/** Each string child cut into the runs the web's font stack draws it in (see fallback.ts). */
function withFallback(children: ReactNode, family: string | null, weight: TextStyle['fontWeight']): ReactNode {
  if (!family) return children;
  return Children.map(children, (child) => {
    if (typeof child !== 'string') return child;
    const runs = fallbackRuns(child, family);
    if (!runs) return child;
    return runs.map((run, i) =>
      run.family === family ? (
        run.text
      ) : (
        <Text key={i} style={run.family ? { fontFamily: run.family } : { fontFamily: 'System', fontWeight: weight }}>
          {run.text}
        </Text>
      )
    );
  });
}

/** `Poppins-600` → '600': the weight the system face takes where the bundled one has no glyph. */
const weightOf = (family: string | null): TextStyle['fontWeight'] =>
  (family?.split('-')[1] as TextStyle['fontWeight'] | undefined) ?? '400';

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
  // The box is held to what the last layout measured, and a held box lays its
  // text out inside itself: new words (a streamed answer, a longer label) would
  // keep the old size for good. New words let the text measure itself again.
  const words = textOf(rest.children);
  const [measured, setMeasured] = useState(words);
  if (measured !== words) {
    setMeasured(words);
    setLines(numberOfLines === 1 ? 1 : 0);
    setWidth(null);
  }
  const exact = lineHeight && lines > 0 ? { height: lines * lineHeight + pad } : null;
  const inherited = useContext(FamilyContext);
  const family = typeof flat.fontFamily === 'string' ? flat.fontFamily : inherited;
  const text = (
    <Text
      allowFontScaling={false}
      numberOfLines={numberOfLines}
      {...rest}
      children={withFallback(rest.children, family, weightOf(family))}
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
  return family === inherited ? text : <FamilyContext.Provider value={family}>{text}</FamilyContext.Provider>;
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
