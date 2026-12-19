import { create } from 'zustand';

import { api } from './api/http';
import { setLanguage } from './i18n';

/** `dark_mode` as the web reads it (applyAppearance): true or 'dark' is dark, 'auto' follows the phone, the rest is light. */
export type DarkModeSetting = boolean | string;

/** Until the account's settings arrive (the sign-in screen), the app follows the phone. */
export const useSettings = create<{ darkMode: DarkModeSetting }>(() => ({ darkMode: 'auto' }));

export function isDark(darkMode: DarkModeSetting, phoneDark: boolean): boolean {
  if (darkMode === 'auto') return phoneDark;
  return darkMode === true || darkMode === 'dark';
}

/** Reads the signed-in account's appearance and language (GET /settings); what is missing or unreadable stays the default. */
export async function loadSettings(): Promise<void> {
  const settings = await api<{ settings?: { dark_mode?: unknown; language?: unknown } }>('GET', '/settings')
    .then((r) => r.settings ?? {})
    .catch(() => ({}) as { dark_mode?: unknown; language?: unknown });
  const darkMode = settings.dark_mode;
  // An account that never chose keeps the web's default, light (settingsStore's `dark_mode: false`).
  useSettings.setState({ darkMode: typeof darkMode === 'boolean' || typeof darkMode === 'string' ? darkMode : false });
  await setLanguage(typeof settings.language === 'string' && settings.language ? settings.language : 'en');
}

/** Back to the defaults, for the next account. */
export async function resetSettings(): Promise<void> {
  useSettings.setState({ darkMode: 'auto' });
  await setLanguage('en');
}
