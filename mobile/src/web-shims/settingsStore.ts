import type { useSettingsStore as WebSettingsStore } from '@trek/web/store/settingsStore';

import { useSettings } from '../settings';

type WebRead = { getState: () => Pick<ReturnType<typeof WebSettingsStore.getState>, 'settings'> };

export const useSettingsStore = {
  getState: () => ({ settings: useSettings.getState().settings }),
} satisfies WebRead;
