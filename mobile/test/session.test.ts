import { beforeEach, describe, expect, it } from 'vitest';

import { resumeSession, signIn } from '../src/api/auth';
import { assistantApi } from '../src/api/assistant';
import { fakeTrek, sse, USER } from './harness/fakeTrek';
import { secure } from './harness/native';

beforeEach(() => secure.clear());

describe('the session the app speaks for', () => {
  it('sends no cookie: the server reads its session cookie before the bearer token', async () => {
    const server = fakeTrek({ 'POST /trips/5/assistant/chat': () => sse('data: [DONE]\n\n') });
    await signIn('ana@trek.local', 'pw');
    await resumeSession('ana@trek.local');
    const stream = await assistantApi.chat(5, { locale: 'en', timeZone: 'UTC', threadId: null, text: 'hi' } as never, new AbortController().signal);
    for await (const chunk of stream) void chunk;
    expect(server.calls.length).toBeGreaterThan(2);
    expect(server.calls.map((c) => `${c.method} ${c.path} ${c.credentials}`)).toEqual(
      server.calls.map((c) => `${c.method} ${c.path} omit`)
    );
  });

  it('signs in again when the kept token answers for someone else', async () => {
    const server = fakeTrek({ 'GET /auth/me': { user: { ...USER, id: 2, email: 'admin@trek.local' } } });
    await signIn('ana@trek.local', 'pw');
    expect(await resumeSession('ana@trek.local')).toBeNull();
    expect(server.to('GET /auth/me')).toHaveLength(1);
  });

  it('resumes when the kept token is the account asked for, whatever the case of its email', async () => {
    fakeTrek({ 'GET /auth/me': { user: { ...USER, email: 'Ana@Trek.local' } } });
    await signIn('ana@trek.local', 'pw');
    expect((await resumeSession('ana@trek.local'))?.email).toBe('Ana@Trek.local');
  });
});
