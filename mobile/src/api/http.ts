import { TREK_ORIGIN } from '../config';

let token: string | null = null;

export function setToken(next: string | null): void {
  token = next;
}

export function authHeaders(): Record<string, string> {
  return token ? { authorization: `Bearer ${token}` } : {};
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null
  ) {
    super(`HTTP ${status}${code ? ` ${code}` : ''}`);
    this.name = 'HttpError';
  }
}

export function idempotencyKey(): string {
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-${hex()}-${hex()}${hex()}${hex()}`;
}

export async function api<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  signal?: AbortSignal
): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json', ...authHeaders() };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (method !== 'GET') headers['X-Idempotency-Key'] = idempotencyKey();
  const res = await fetch(`${TREK_ORIGIN}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
    // The bearer token alone says who this is: the server reads a trek_session
    // cookie before it (jwt-verify's extractToken), and iOS would keep and send
    // the cookie of whichever account signed in last.
    credentials: 'omit',
  });
  const text = await res.text();
  const json: unknown = text ? safeJson(text) : null;
  if (!res.ok) {
    const code = (json as { code?: unknown } | null)?.code;
    throw new HttpError(res.status, typeof code === 'string' ? code : null);
  }
  return json as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
