#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../src/web/types');
const tsc = path.resolve(here, '../../node_modules/.bin/tsc');
fs.rmSync(out, { recursive: true, force: true });
const TSC_EMITTED = 0;
const TSC_EMITTED_DESPITE_TYPE_ERRORS = 2;
const run = spawnSync(tsc, ['-p', path.join(here, 'web-types.tsconfig.json')], { encoding: 'utf8' });
if (run.error) throw run.error;
if (run.status !== TSC_EMITTED && run.status !== TSC_EMITTED_DESPITE_TYPE_ERRORS) {
  process.stderr.write(run.stdout + run.stderr);
  throw new Error(`tsc failed (status ${run.status}, signal ${run.signal})`);
}
fs.rmSync(path.join(out, 'shared'), { recursive: true, force: true });
const count = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
if (!fs.existsSync(path.join(out, 'client/src/store/assistantMessages.d.ts'))) throw new Error('declarations missing');
console.log(`wrote ${count(out)} declaration files to ${out}`);
