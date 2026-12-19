import type { useSettingsStore as WebSettingsStore } from '@trek/web/store/settingsStore';

import { useSettings } from '../settings';

type WebRead = { getState: () => Pick<ReturnType<typeof WebSettingsStore.getState>, 'settings'> };

/** The web's settings store as the route modules read it (`getState().settings`), backed by the app's own settings. */
export const useSettingsStore = {
  getState: () => ({ settings: useSettings.getState().settings }),
} satisfies WebRead;
