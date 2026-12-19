#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const mode = arg('mode');
const trip = arg('trip');
const scheme = arg('scheme', 'light');
const out = path.resolve(arg('out'));
const timeout = Number(arg('timeout', 20)) * 1000;
/** Which screen of the trip: the assistant (the default, as every baseline before the day plan was taken) or the day plan. */
const screen = arg('screen', 'assistant');
if (!['web', 'native'].includes(mode) || !trip || !out || !['assistant', 'plan'].includes(screen))
  throw new Error('usage: --mode web|native --trip <id> --out <file> [--screen assistant|plan]');
const webPath = screen === 'plan' ? `/trips/${trip}` : `/trips/${trip}?assistant=1`;

const simctl = (...a) => execFileSync('xcrun', ['simctl', ...a], { stdio: ['ignore', 'pipe', 'pipe'] });
simctl('ui', 'booted', 'appearance', scheme);
const motion = String(simctl('spawn', 'booted', 'defaults', 'read', 'com.apple.Accessibility', 'ReduceMotionEnabled')).trim();
if (motion !== '1') {
  simctl('spawn', 'booted', 'defaults', 'write', 'com.apple.Accessibility', 'ReduceMotionEnabled', '-bool', 'true');
  try { simctl('terminate', 'booted', 'app.trek.assistant.dev'); } catch {}
}
simctl('status_bar', 'booted', 'override', '--time', '9:41', '--batteryState', 'charged', '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4', '--dataNetwork', 'wifi');

const q = new URLSearchParams({ mode, trip, scheme, screen, path: webPath, email: arg('email', ''), password: arg('password', '') });
if (!process.argv.includes('--no-open')) simctl('openurl', 'booted', `trekmobile://capture?${q}`);

fs.mkdirSync(path.dirname(out), { recursive: true });
const shot = () => {
  simctl('io', 'booted', 'screenshot', '--type=png', out);
  return fs.readFileSync(out);
};
const SAMPLE_EVERY_NTH_PIXEL = 997;
const MIN_DISTINCT_COLOURS_WHEN_PAINTED = 16;
const painted = (buf) => {
  const { data } = PNG.sync.read(buf);
  const seen = new Set();
  for (let i = 0; i < data.length && seen.size < MIN_DISTINCT_COLOURS_WHEN_PAINTED; i += 4 * SAMPLE_EVERY_NTH_PIXEL) {
    seen.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
  }
  return seen.size >= MIN_DISTINCT_COLOURS_WHEN_PAINTED;
};
const started = Date.now();
let last = null;
let repeats = 0;
let stable = false;
await new Promise((r) => setTimeout(r, 1500));
while (Date.now() - started < timeout) {
  const now = shot();
  repeats = last && now.equals(last) && painted(now) ? repeats + 1 : 0;
  if (repeats >= 2) { stable = true; break; }
  last = now;
  await new Promise((r) => setTimeout(r, 700));
}
console.log(`${stable ? 'STABLE' : 'UNSTABLE'} ${mode} trip=${trip} ${scheme} → ${out} (${Date.now() - started}ms)`);
