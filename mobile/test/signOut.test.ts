import { beforeEach, describe, expect, it } from 'vitest';

import { resumeSession, signIn, signOut } from '../src/api/auth';
import { fakeTrek } from './harness/fakeTrek';
import { secure } from './harness/native';

beforeEach(() => secure.clear());

describe('signOut', () => {
  it('ends the session on the server with its token, then forgets it here', async () => {
    const server = fakeTrek();
    await signIn('ana@trek.local', 'pw');
    await signOut();

    const [logout] = server.to('POST /auth/logout');
    expect(logout?.headers.authorization).toBe('Bearer token-ana');
    expect([...secure.keys()]).toEqual([]);
    expect(await resumeSession()).toBeNull();
  });

  it('forgets the token here even when the server cannot be reached', async () => {
    fakeTrek();
    await signIn('ana@trek.local', 'pw');
    globalThis.fetch = (async () => {
      throw new TypeError('Network request failed');
    }) as typeof fetch;

    await signOut();
    expect([...secure.keys()]).toEqual([]);
  });
});
