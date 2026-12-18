#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const api = arg('api', 'http://localhost:3101');
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../test/fixtures');

async function call(method, url, body, token) {
  const res = await fetch(api + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} → ${res.status} ${text.slice(0, 200)}`);
  return text;
}

const { token } = JSON.parse(await call('POST', '/api/auth/login', { email: arg('email'), password: arg('password') }));
const trip = JSON.parse(
  await call('POST', '/api/trips', { title: 'Kyoto in June', start_date: '2027-06-11', end_date: '2027-06-14' }, token)
).trip.id;
try {
  const ctx = { locale: 'en', timeZone: 'Europe/Berlin' };
  const first = await call('POST', `/api/trips/${trip}/assistant/chat`, { ...ctx, threadId: null, text: 'Plan the first days for me' }, token);
  const events = first.split('\n\n').map((e) => e.replace(/^data: /, '')).filter((d) => d.startsWith('{')).map((d) => JSON.parse(d));
  const threadId = events.find((c) => c.type === 'data-trek-thread').data.threadId;
  const held = events.filter((c) => c.type === 'tool-approval-request').map((c) => c.toolCallId);
  const second = await call(
    'POST',
    `/api/trips/${trip}/assistant/threads/${threadId}/decisions`,
    { ...ctx, decisions: held.map((toolCallId) => ({ toolCallId, approved: true })) },
    token
  );
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'plan-turn.sse.txt'), first);
  fs.writeFileSync(path.join(out, 'plan-decisions.sse.txt'), second);
  console.log(`recorded ${held.length} held changes, ${first.length} + ${second.length} bytes`);
} finally {
  await call('DELETE', `/api/trips/${trip}`, undefined, token);
}
