import type { routeCacheRepo as WebRouteCacheRepo } from '@trek/web/repo/routeCacheRepo';

const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const kept = new Map<string, { route: unknown; savedAt: number }>();

/** The web's route cache for this run of the app only: the device keeps no database for it. */
export const routeCacheRepo: typeof WebRouteCacheRepo = {
  async get<T>(key: string, maxAgeMs = MAX_AGE_MS): Promise<T | null> {
    const row = kept.get(key);
    return row && Date.now() - row.savedAt <= maxAgeMs ? (row.route as T) : null;
  },
  async put(key: string, route: unknown): Promise<void> {
    kept.set(key, { route, savedAt: Date.now() });
  },
};
