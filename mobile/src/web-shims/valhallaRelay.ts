import type { postValhallaRelay as WebPostValhallaRelay } from '@trek/web/api/valhallaRelay';

import { TREK_ORIGIN } from '../config';
import { authHeaders } from '../api/http';

/** The web's relay call, against this app's server and its bearer token (no cookie: see api/http.ts). */
export const postValhallaRelay: typeof WebPostValhallaRelay = (action, body, signal) =>
  fetch(`${TREK_ORIGIN}/api/routing/valhalla/${action}`, {
    method: 'POST',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(body),
    signal,
  });
