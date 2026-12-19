/**
 * A TREK API in memory, behind the global fetch (and expo/fetch, which the
 * harness points at it): every request is recorded, and each route answers
 * from a table a test can override. A route's value is the JSON body to send,
 * or a function of the request that returns one, a Response, or throws.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
  /** Whether the request asked to send and keep cookies (the fetch default, 'include', when unset). */
  credentials: RequestCredentials;
}

type Answer = unknown;
type Route = Answer | ((call: Call) => Answer | Response | Promise<Answer | Response>);

export const fixture = (name: string) => fs.readFileSync(path.resolve(import.meta.dirname, '../fixtures', name), 'utf8');

export const sse = (text: string) => new Response(text, { headers: { 'content-type': 'text/event-stream' } });
export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const TRIP_ID = 5;
export const USER = { id: 1, email: 'ana@trek.local', role: 'user' };
export const DAYS = [
  { id: 29, trip_id: TRIP_ID, day_number: 1, date: '2027-06-11', title: null, assignments: [] },
  { id: 30, trip_id: TRIP_ID, day_number: 2, date: '2027-06-12', title: 'Arashiyama', assignments: [] },
  { id: 31, trip_id: TRIP_ID, day_number: 3, date: '2027-06-13', title: null, assignments: [] },
];
export const STATUS = {
  available: true,
  canConnectOwn: false,
  effective: { source: 'instance', kind: 'custom', model: 'trek-fake', host: 'llm.example:3199', paidBy: 'instance' },
  privacyAcked: true,
};

export function defaultRoutes(): Record<string, Route> {
  return {
    'GET /auth/me': { user: USER },
    'POST /auth/login': { token: 'token-ana', user: USER },
    'POST /auth/logout': { success: true },
    'GET /auth/app-config': { permissions: {} },
    'GET /settings': { settings: { dark_mode: 'auto' } },
    'GET /ai/status': STATUS,
    'POST /ai/privacy-ack': { success: true },
    'GET /trips': { trips: [{ id: TRIP_ID, title: 'Kyoto', user_id: USER.id, start_date: '2027-06-11', end_date: '2027-06-13' }] },
    [`GET /trips/${TRIP_ID}`]: { trip: { id: TRIP_ID, title: 'Kyoto', user_id: USER.id, start_date: '2027-06-11', end_date: '2027-06-13' } },
    [`GET /trips/${TRIP_ID}/days`]: { days: DAYS },
    [`GET /trips/${TRIP_ID}/places`]: { places: [] },
    'GET /categories': { categories: [] },
    [`GET /trips/${TRIP_ID}/assistant/threads`]: { threads: [] },
    [`POST /trips/${TRIP_ID}/assistant/stop`]: { success: true },
  };
}

// A route key may hold `*` for one path segment, as in `POST /trips/5/assistant/tool-calls/*/undo`.
function matches(pattern: string, key: string): boolean {
  if (!pattern.includes('*')) return false;
  const escaped = pattern.split('*').map((part) => part.replace(/[.+?^$()|[\]\\{}]/g, '\\$&'));
  return new RegExp('^' + escaped.join('[^/]+') + '$').test(key);
}

export function fakeTrek(overrides: Record<string, Route> = {}) {
  const routes: Record<string, Route> = { ...defaultRoutes(), ...overrides };
  const calls: Call[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const call: Call = {
      method: (init?.method ?? 'GET').toUpperCase(),
      path: url.pathname.replace(/^\/api/, ''),
      headers: Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v])),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      credentials: init?.credentials ?? 'include',
    };
    calls.push(call);
    const key = `${call.method} ${call.path}`;
    const route = routes[key] ?? Object.entries(routes).find(([pattern]) => matches(pattern, key))?.[1];
    if (route === undefined) return json(404, { error: 'not found' });
    const answer = typeof route === 'function' ? await (route as (c: Call) => unknown)(call) : route;
    return answer instanceof Response ? answer : json(200, answer);
  }) as typeof fetch;
  return {
    calls,
    routes,
    /** The requests made to one route, in order. */
    to: (key: string) => calls.filter((c) => `${c.method} ${c.path}` === key || matches(key, `${c.method} ${c.path}`)),
  };
}
