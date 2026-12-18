#!/usr/bin/env node
import fs from 'node:fs';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const [a, b, outFile] = process.argv.slice(2);
const i = process.argv.indexOf('--max');
const max = i > 0 ? Number(process.argv[i + 1]) : 0;
const base = PNG.sync.read(fs.readFileSync(a));
const cand = PNG.sync.read(fs.readFileSync(b));
if (base.width !== cand.width || base.height !== cand.height) {
  console.log(`SIZE MISMATCH ${base.width}x${base.height} vs ${cand.width}x${cand.height}`);
  process.exit(1);
}
const masks = [];
process.argv.forEach((v, k) => v === '--mask' && masks.push(process.argv[k + 1].split(',').map(Number)));
for (const [mx, my, mw, mh] of masks)
  for (let y = my; y < my + mh; y++)
    for (let x = mx; x < mx + mw; x++) {
      const o = (y * base.width + x) * 4;
      for (let c = 0; c < 4; c++) cand.data[o + c] = base.data[o + c];
    }
const diff = new PNG({ width: base.width, height: base.height });
const n = pixelmatch(base.data, cand.data, diff.data, base.width, base.height, { threshold: process.argv.includes('--threshold') ? Number(process.argv[process.argv.indexOf('--threshold') + 1]) : 0.1 });
fs.writeFileSync(outFile, PNG.sync.write(diff));
const share = n / (base.width * base.height);
console.log(`${share <= max ? 'PASS' : 'FAIL'} ${n} px differ (${(share * 100).toFixed(3)}%) ${a} vs ${b}`);
process.exit(share <= max ? 0 : 1);
