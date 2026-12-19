import type { pluginsApi as WebPluginsApi } from '@trek/web/api/client';

import { api } from '../api/http';

export const apiClient = {
  get: <T = unknown>(path: string) => api<T>('GET', path).then((data) => ({ data })),
  post: <T = unknown>(path: string, body?: unknown) => api<T>('POST', path, body).then((data) => ({ data })),
};

export const pluginsApi: Pick<typeof WebPluginsApi, 'pluginRoute'> = {
  pluginRoute: (pluginId, profileId, body, opts = {}) => api('POST', `/plugin-routes/${pluginId}/${profileId}`, body, opts.signal),
};
