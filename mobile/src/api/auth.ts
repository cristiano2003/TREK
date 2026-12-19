import * as SecureStore from 'expo-secure-store';

import { api, HttpError, setToken } from './http';

const keyOf = (email: string) => `trek.token.${email.toLowerCase().replace(/[^a-z0-9._-]/g, '_')}`;
const LAST = 'trek.lastEmail';

export interface SessionUser {
  id: number;
  email: string;
  username?: string;
  role: string;
}

async function stillValid(token: string): Promise<SessionUser | null> {
  setToken(token);
  try {
    const me = await api<{ user: SessionUser }>('GET', '/auth/me');
    return me.user;
  } catch (err) {
    if (err instanceof HttpError && err.status === 401) return null;
    throw err;
  }
}

export async function signIn(email: string, password: string): Promise<SessionUser> {
  setToken(null);
  const out = await api<{ token: string; user: SessionUser }>('POST', '/auth/login', { email, password, remember: true });
  setToken(out.token);
  await SecureStore.setItemAsync(keyOf(email), out.token);
  await SecureStore.setItemAsync(LAST, email);
  return out.user;
}

export async function resumeSession(email?: string): Promise<SessionUser | null> {
  const who = email ?? (await SecureStore.getItemAsync(LAST));
  const kept = who ? await SecureStore.getItemAsync(keyOf(who)) : null;
  const answered = kept ? await stillValid(kept) : null;
  // The token kept for this account must still speak for it, or it is signed in afresh.
  const user = answered && who && answered.email.toLowerCase() === who.toLowerCase() ? answered : null;
  if (user && who) await SecureStore.setItemAsync(LAST, who);
  return user;
}

const LOGOUT_TIMEOUT_MS = 8000;

/**
 * Ends the session on the server first, as the web does, so a copy of the
 * token anywhere else stops working too; then forgets it here, whether or not
 * the server answered (best effort and bounded, so signing out never hangs).
 */
export async function signOut(): Promise<void> {
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), LOGOUT_TIMEOUT_MS);
  await api('POST', '/auth/logout', {}, deadline.signal)
    .catch(() => undefined)
    .finally(() => clearTimeout(timer));
  const email = await SecureStore.getItemAsync(LAST);
  if (email) await SecureStore.deleteItemAsync(keyOf(email));
  await SecureStore.deleteItemAsync(LAST);
  setToken(null);
}
