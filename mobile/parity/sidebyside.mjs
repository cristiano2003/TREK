#!/usr/bin/env node
import fs from 'node:fs';
import { PNG } from 'pngjs';

const imgs = process.argv.slice(2, 5).map((f) => PNG.sync.read(fs.readFileSync(f)));
const w = Math.floor(imgs[0].width / 2);
const h = Math.floor(imgs[0].height / 2);
const out = new PNG({ width: w * 3, height: h });
imgs.forEach((img, k) => {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const s = (y * 2 * img.width + x * 2) * 4;
      const d = (y * out.width + k * w + x) * 4;
      for (let c = 0; c < 4; c++) out.data[d + c] = img.data[s + c];
    }
});
fs.writeFileSync(process.argv[5], PNG.sync.write(out));
