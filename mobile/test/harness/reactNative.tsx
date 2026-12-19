/**
 * react-native rendered into the DOM, so the app's screens run in jsdom and a
 * test can find what VoiceOver would: an element's role is its
 * accessibilityRole, its name its accessibilityLabel (or its text), and what
 * is hidden from accessibility is aria-hidden. A press is a click.
 */
import * as React from 'react';

type Props = Record<string, any>;

const flat = (s: unknown): Record<string, unknown> => {
  if (!s) return {};
  if (Array.isArray(s)) return Object.assign({}, ...s.map(flat));
  return typeof s === 'object' ? (s as Record<string, unknown>) : {};
};

function domStyle(s: unknown): React.CSSProperties {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat(s))) if (typeof v === 'string' || typeof v === 'number') out[k] = v;
  return out as React.CSSProperties;
}

function a11y(p: Props) {
  const state = p.accessibilityState ?? {};
  const hidden = p.accessible === false || p.importantForAccessibility === 'no-hide-descendants' || p['aria-hidden'];
  return {
    role: p.accessibilityRole && p.accessibilityRole !== 'none' ? p.accessibilityRole : undefined,
    'aria-label': p.accessibilityLabel,
    'aria-hidden': hidden ? true : undefined,
    'aria-disabled': p.disabled || state.disabled ? true : undefined,
    'aria-selected': state.selected === undefined ? undefined : !!state.selected,
    'aria-checked': state.checked === undefined ? undefined : !!state.checked,
    'aria-expanded': state.expanded === undefined ? undefined : !!state.expanded,
    'data-testid': p.testID,
  };
}

export const View = React.forwardRef<HTMLDivElement, Props>((p, ref) => (
  <div ref={ref} style={domStyle(p.style)} {...a11y(p)}>
    {p.children}
  </div>
));

/** A text's span, laid out as React Native would report it: one width per line. */
export type LaidOutSpan = HTMLSpanElement & { layOut: (lineWidths: number[]) => void };

export const Text = (p: Props) => (
  <span
    ref={(el) => {
      if (el)
        (el as LaidOutSpan).layOut = (lineWidths) =>
          p.onTextLayout?.({ nativeEvent: { lines: lineWidths.map((width) => ({ width })) } });
    }}
    style={domStyle(p.style)}
    {...a11y(p)}
    onClick={p.onPress}
  >
    {p.children}
  </span>
);

export const Pressable = (p: Props) => {
  const style = typeof p.style === 'function' ? p.style({ pressed: false }) : p.style;
  const children = typeof p.children === 'function' ? p.children({ pressed: false }) : p.children;
  return (
    <div style={domStyle(style)} {...a11y(p)} onClick={p.disabled ? undefined : p.onPress}>
      {children}
    </div>
  );
};

export const ScrollView = React.forwardRef<unknown, Props>((p, ref) => {
  React.useImperativeHandle(ref, () => ({ scrollTo() {}, scrollToEnd() {} }));
  return <div style={domStyle(p.contentContainerStyle)}>{p.children}</div>;
});

export const TextInput = React.forwardRef<unknown, Props>((p, ref) => {
  React.useImperativeHandle(ref, () => ({ focus() {}, blur() {} }));
  return (
    <input
      aria-label={p.accessibilityLabel ?? p.placeholder}
      placeholder={p.placeholder}
      value={p.value ?? ''}
      onChange={(e) => p.onChangeText?.(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && p.onSubmitEditing?.()}
    />
  );
});

export const Image = (p: Props) => <img alt="" src={typeof p.source === 'object' ? p.source?.uri : undefined} style={domStyle(p.style)} />;

export const Modal = (p: Props) => (p.visible === false ? null : <div role="dialog">{p.children}</div>);
export const ActivityIndicator = () => <span role="progressbar" />;
export const FlatList = (p: Props) => (
  <div>
    {p.data.length === 0
      ? p.ListEmptyComponent
      : p.data.map((item: unknown, index: number) => <div key={p.keyExtractor(item)}>{p.renderItem({ item, index })}</div>)}
  </div>
);

export const StyleSheet = {
  create: <T,>(s: T) => s,
  flatten: flat,
  absoluteFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  hairlineWidth: 0.5,
};

/** Every Alert.alert, as its title and message. */
export const alerts: string[][] = [];
export const Alert = { alert: (...args: unknown[]) => void alerts.push(args.filter((a): a is string => typeof a === 'string')) };

/** Every URL handed to the OS. */
export const openedUrls: string[] = [];
export const Linking = { openURL: async (url: string) => void openedUrls.push(url) };

export const Keyboard = { addListener: () => ({ remove() {} }), dismiss() {} };
export const AccessibilityInfo = { isReduceMotionEnabled: async () => true, addEventListener: () => ({ remove() {} }) };
export const PixelRatio = { get: () => 3, roundToNearestPixel: (n: number) => Math.round(n * 3) / 3 };
export const Platform = { OS: 'ios', select: (o: Props) => o.ios ?? o.default };

let scheme: 'light' | 'dark' = 'light';
/** The OS appearance useColorScheme reports. */
export function setColorScheme(next: 'light' | 'dark'): void {
  scheme = next;
}
export const useColorScheme = () => scheme;

export const Animated = {
  Value: class {
    constructor(public value: number) {}
    setValue(v: number) {
      this.value = v;
    }
    interpolate() {
      return this;
    }
  },
  View,
  loop: () => ({ start() {}, stop() {} }),
  timing: () => ({ start() {}, stop() {} }),
  sequence: () => ({ start() {}, stop() {} }),
};
export const Easing = { linear: (x: number) => x, inOut: (f: unknown) => f, ease: (x: number) => x, bezier: () => (x: number) => x };
