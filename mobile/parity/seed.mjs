#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const api = arg('api', 'http://localhost:3101');
const llm = arg('llm', 'http://127.0.0.1:3199/v1');

const CHANGED = 'VerifyChanged12345!';

// The admin comes from --email/--password, or else from a verify-trek run's state.
let stateFile = null;
let admin = { email: arg('email'), password: arg('password') };
if (!admin.email) {
  const root = path.join(process.env.TMPDIR ?? os.tmpdir(), 'trek-verify');
  const runId = process.env.TREK_VERIFY_RUN ?? fs.readFileSync(path.join(root, 'current'), 'utf8').trim();
  stateFile = path.join(root, runId, 'state.json');
  admin = JSON.parse(fs.readFileSync(stateFile, 'utf8')).admin;
}
const remember = (password) => {
  admin.password = password;
  if (!stateFile) return;
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  state.admin.password = password;
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
};

async function call(method, url, body, token) {
  const res = await fetch(api + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} → ${res.status} ${text.slice(0, 300)}`);
  return text;
}
const json = async (...a) => JSON.parse(await call(...a));

async function signIn() {
  const { email } = admin;
  for (const password of [...new Set([admin.password, CHANGED])]) {
    try {
      const out = await json('POST', '/api/auth/login', { email, password });
      if (out.user?.must_change_password) {
        await call('PUT', '/api/auth/me/password', { current_password: password, new_password: CHANGED }, out.token);
        remember(CHANGED);
        return (await json('POST', '/api/auth/login', { email, password: CHANGED })).token;
      }
      if (password !== admin.password) remember(password);
      return out.token;
    } catch (err) {
      if (!String(err).includes('401')) throw err;
    }
  }
  throw new Error('admin sign-in failed with both known passwords');
}

async function turn(url, body, token) {
  const text = await call('POST', url, body, token);
  return text
    .split('\n\n')
    .map((block) => block.replace(/^data: /, '').trim())
    .filter((data) => data && data !== '[DONE]' && !data.startsWith(':'))
    .map((data) => JSON.parse(data));
}

const token = await signIn();
await call('PUT', '/api/admin/addons/ai_assistant', { enabled: true }, token);
await call('PUT', '/api/admin/ai/connection', { kind: 'custom', baseUrl: llm, model: 'trek-fake' }, token);
const host = new URL(llm).host;
await call('POST', '/api/ai/privacy-ack', { kind: 'custom', host }, token);
await call('PUT', '/api/settings', { key: 'dark_mode', value: 'auto' }, token);

const newTrip = async (title) =>
  (await json('POST', '/api/trips', { title, start_date: '2027-06-11', end_date: '2027-06-14' }, token)).trip.id;
const ask = { locale: 'en', timeZone: 'Europe/Berlin', threadId: null, text: 'Plan the first days for me' };

const trips = { welcome: await newTrip('Kyoto in June'), pending: await newTrip('Kyoto in June'), applied: await newTrip('Kyoto in June') };

await turn(`/api/trips/${trips.pending}/assistant/chat`, ask, token);

const first = await turn(`/api/trips/${trips.applied}/assistant/chat`, ask, token);
const threadId = first.find((c) => c.type === 'data-trek-thread').data.threadId;
const held = first.filter((c) => c.type === 'tool-approval-request').map((c) => c.toolCallId);
const after = await turn(
  `/api/trips/${trips.applied}/assistant/threads/${threadId}/decisions`,
  { locale: 'en', timeZone: 'Europe/Berlin', decisions: held.map((toolCallId) => ({ toolCallId, approved: true })) },
  token
);
const applied = after.filter((c) => c.type === 'data-trek-applied').length;
if (applied !== held.length) throw new Error(`applied ${applied} of ${held.length} held changes`);

console.log(JSON.stringify({ api, email: admin.email, password: admin.password, trips, held: held.length }));
