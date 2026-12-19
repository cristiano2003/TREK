import type { Settings } from '@trek/web/types';
import { create } from 'zustand';

import { api } from './api/http';
import { setLanguage } from './i18n';

const ACCOUNT_DEFAULTS: Settings = {
  map_tile_url: '',
  routing_base_url: '',
  valhalla_base_url: '',
  routing_valhalla_provider: '',
  dark_mode: false,
  default_currency: '',
  language: 'en',
  temperature_unit: 'celsius',
  distance_unit: 'metric',
  time_format: '24h',
  show_place_description: false,
  optimize_from_accommodation: true,
};

const SIGNED_OUT: Settings = { ...ACCOUNT_DEFAULTS, dark_mode: 'auto' };

export const useSettings = create<{ settings: Settings }>(() => ({ settings: SIGNED_OUT }));

export function isDark(darkMode: Settings['dark_mode'], phoneDark: boolean): boolean {
  if (darkMode === 'auto') return phoneDark;
  return darkMode === true || darkMode === 'dark';
}

export async function loadSettings(): Promise<void> {
  const answered = await api<{ settings?: Partial<Settings> }>('GET', '/settings')
    .then((r) => r.settings ?? {})
    .catch(() => ({}) as Partial<Settings>);
  const settings = { ...ACCOUNT_DEFAULTS, ...answered };
  if (typeof settings.dark_mode !== 'boolean' && typeof settings.dark_mode !== 'string') settings.dark_mode = false;
  useSettings.setState({ settings });
  await setLanguage(typeof settings.language === 'string' && settings.language ? settings.language : 'en');
}

/** Back to the defaults, for the next account. */
export async function resetSettings(): Promise<void> {
  useSettings.setState({ settings: SIGNED_OUT });
  await setLanguage('en');
}
