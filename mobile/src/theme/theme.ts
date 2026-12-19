import { useColorScheme } from 'react-native';

import { isDark, useSettings } from '../settings';

import { CSS_VARS, TAILWIND, WEB_COLORS } from './cssVars.gen';

type Scheme = keyof typeof CSS_VARS;

/** `color-mix(in srgb, <color> <share>, transparent)`: the colour at `share` of its alpha. */
function fade(color: string, share: number): string {
  const [r, g, b, a = 1] = color.match(/[\d.]+/g)!.map(Number);
  return `rgba(${r}, ${g}, ${b}, ${+(a * share).toFixed(4)})`;
}

function buildTheme(scheme: Scheme) {
  const vars: Readonly<Record<string, string>> = CSS_VARS[scheme];
  const raw = (name: string) => {
    const value = vars[name];
    if (value === undefined) throw new Error(`theme: ${name} is not defined`);
    return value;
  };
  const v = (name: string) => {
    const value = raw(name);
    if (!/^rgba?\(/.test(value)) throw new Error(`theme: ${name} is not a colour: "${value}"`);
    return value;
  };
  const web = WEB_COLORS[scheme];
  return {
    scheme,
    dark: scheme === 'dark',
    surface: {
      card: v('--bg-card'),
      secondary: v('--bg-secondary'),
      tertiary: v('--bg-tertiary'),
      hover: v('--bg-hover'),
      elevated: v('--bg-elevated'),
    },
    content: {
      DEFAULT: v('--text-primary'),
      secondary: v('--text-secondary'),
      muted: v('--text-muted'),
      faint: v('--text-faint'),
    },
    edge: { DEFAULT: v('--border-primary'), faint: v('--border-faint') },
    accent: { DEFAULT: v('--accent'), text: v('--accent-text'), subtle: v('--accent-subtle') },
    success: { DEFAULT: v('--success'), soft: v('--success-soft') },
    info: { DEFAULT: v('--info'), soft: v('--info-soft') },
    warning: { DEFAULT: v('--warning'), soft: v('--warning-soft') },
    danger: { DEFAULT: v('--danger'), soft: v('--danger-soft') },
    m: {
      ink: v('--m-ink'),
      muted: v('--m-muted'),
      faint: v('--m-faint'),
      bg: v('--m-bg'),
      screenBackgroundImage: raw('--m-scr'),
      glass: v('--m-glass'),
      gbr: v('--m-gbr'),
      ic: v('--m-ic'),
      sheet: v('--m-sheet'),
      sheetop: v('--m-sheetop'),
      shbr: v('--m-shbr'),
      dim: v('--m-dim'),
      dock: v('--m-dock'),
      card: v('--m-card'),
      cbr: v('--m-cbr'),
      rowbr: v('--m-rowbr'),
      avbr: v('--m-avbr'),
      act: v('--m-act'),
      actfg: v('--m-actfg'),
      stInfo: v('--m-st-info'),
      stConfirmed: v('--m-st-confirmed'),
      stDanger: v('--m-st-danger'),
    },
    shadow: {
      card: raw('--shadow-card'),
      dropdown: raw('--shadow-dropdown'),
      sm: TAILWIND.boxShadow.sm,
      md: TAILWIND.boxShadow.md,
      /** mobile.css `.m-glass-elevated`: a stop's avatar, a leg's pill. */
      elevated: `0 0 7px ${fade(v('--m-dim'), 0.12)}, 0 3px 8px -4px ${fade(v('--m-dim'), 0.22)}`,
      /** mobile.css `.m-labelled-dock`. */
      dock: `0 8px 26px -18px ${v('--m-dim')}`,
    },
    tint: { neutral: web.neutralTint, done: web.doneTint },
    mascotBg: web.welcomeMascotBg,
  };
}

export type Theme = ReturnType<typeof buildTheme>;

const THEMES: Record<Scheme, Theme> = { light: buildTheme('light'), dark: buildTheme('dark') };

export function themeOf(scheme: Scheme): Theme {
  return THEMES[scheme];
}

/** The account's appearance setting, over the phone's own when it says 'auto' (the web's applyAppearance). */
export function useTheme(): Theme {
  const phoneDark = useColorScheme() === 'dark';
  const darkMode = useSettings((s) => s.settings.dark_mode);
  return THEMES[isDark(darkMode, phoneDark) ? 'dark' : 'light'];
}
