#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import resolveTailwindConfig from 'tailwindcss/resolveConfig.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const client = path.resolve(here, '../../client/src');
const out = path.resolve(here, '../src/theme/cssVars.gen.ts');

function varsOf(file, selector) {
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const vars = {};
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    if (m[1].trim() !== selector) continue;
    for (const decl of m[2].split(';')) {
      const d = decl.match(/^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/);
      if (d) vars[d[1]] = d[2].replace(/\s+/g, ' ');
    }
  }
  return vars;
}

function resolveVar(vars, value, depth = 0) {
  if (depth > 10) return value;
  return value.replace(/var\((--[\w-]+)(?:\s*,\s*([^()]*))?\)/g, (_, name, fallback) => {
    const found = vars[name];
    return found !== undefined ? resolveVar(vars, found, depth + 1) : (fallback ?? '');
  });
}

function parseColor(input) {
  const value = input.trim();
  if (value === 'transparent') return [0, 0, 0, 0];
  const hex = value.match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    const h = hex[1];
    const full = h.length <= 4 ? [...h].map((c) => c + c).join('') : h;
    const n = (i) => parseInt(full.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), full.length === 8 ? n(6) / 255 : 1];
  }
  const fn = value.match(/^rgba?\(([^)]*)\)$/i);
  if (fn) {
    const parts = fn[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
  }
  const mix = value.match(/^color-mix\(in srgb,\s*(.+)\)$/i);
  if (mix) return colorMix(mix[1]);
  throw new Error(`cannot read colour "${value}"`);
}

function splitOnTopLevelCommas(list) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) {
      parts.push(list.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(list.slice(start).trim());
  return parts;
}

function colorMix(args) {
  const [a = '', b = ''] = splitOnTopLevelCommas(args);
  const part = (s) => {
    const m = s.match(/^(.*?)(?:\s+([\d.]+)%)?$/);
    return { color: parseColor((m?.[1] ?? s).trim()), pct: m?.[2] ? Number(m[2]) / 100 : null };
  };
  const p = part(a);
  const q = part(b);
  const pa = p.pct ?? (q.pct !== null ? 1 - q.pct : 0.5);
  const pb = q.pct ?? 1 - pa;
  const alpha = p.color[3] * pa + q.color[3] * pb;
  if (alpha === 0) return [0, 0, 0, 0];
  const ch = (i) => (p.color[i] * p.color[3] * pa + q.color[i] * q.color[3] * pb) / alpha;
  return [ch(0), ch(1), ch(2), alpha];
}

const round3 = (n) => Math.round(n * 1000) / 1000;
const formatColor = (c) =>
  c[3] >= 1
    ? `rgb(${round3(c[0])}, ${round3(c[1])}, ${round3(c[2])})`
    : `rgba(${round3(c[0])}, ${round3(c[1])}, ${round3(c[2])}, ${round3(c[3])})`;

const resolveColor = (vars, expr) => formatColor(parseColor(resolveVar(vars, expr)));

function resolveAll(vars) {
  const resolved = {};
  for (const name of Object.keys(vars)) {
    const value = resolveVar(vars, `var(${name})`);
    try {
      resolved[name] = formatColor(parseColor(value));
    } catch {
      resolved[name] = value;
    }
  }
  return resolved;
}

function sourceMatch(file, re, what) {
  const found = fs.readFileSync(path.join(client, file), 'utf8').match(re)?.[1];
  if (!found) throw new Error(`${what} not found in client/src/${file}`);
  return found;
}

const index = path.join(client, 'index.css');
const mobile = path.join(client, 'mobile/mobile.css');
const light = { ...varsOf(index, ':root'), ...varsOf(mobile, '.m-root') };
const dark = { ...light, ...varsOf(index, '.dark'), ...varsOf(mobile, '.dark .m-root') };

const mark = sourceMatch('mobile/components/MDancingTrek.tsx', /const MARK =\s*'([^']+)'/, 'MARK');

const neutralTint = sourceMatch('components/shared/DialogShell.tsx', /export const NEUTRAL_TINT = '([^']+)'/, 'NEUTRAL_TINT');
const doneTint = sourceMatch('components/Assistant/AssistantChangeCard.tsx', /const DONE_TINT = '([^']+)'/, 'DONE_TINT');
const welcomeSurface = sourceMatch('components/Assistant/AssistantWelcome.tsx', /<EmptyState\b[^>]*\ssurface="([^"]+)"/, 'the EmptyState surface');
const mascotBg = sourceMatch('components/shared/EmptyState.tsx', /'--m-bg': `([^`]+)`/, 'the --m-bg template').replace(
  '${surface}',
  welcomeSurface
);
const webColorsOf = (vars) => ({
  neutralTint: resolveColor(vars, neutralTint),
  doneTint: resolveColor(vars, doneTint),
  welcomeMascotBg: resolveColor(vars, mascotBg),
});

const tailwind = resolveTailwindConfig((await import(pathToFileURL(path.resolve(client, '../tailwind.config.js')).href)).default).theme;
const shadowOf = (utility) => tailwind.boxShadow[utility].replace(/rgba?\([^)]*\)/g, (c) => formatColor(parseColor(c)));
function textTierOf(tier) {
  const [size, lineHeight] = tailwind.fontSize[tier];
  const px = resolveVar({}, size).match(/^calc\(([\d.]+)px \* ([\d.]+)\)$/);
  if (!px || !/^[\d.]+$/.test(lineHeight)) throw new Error(`text-${tier}: cannot read [${size}, ${lineHeight}]`);
  const fontSize = round3(Number(px[1]) * Number(px[2]));
  return { fontSize, lineHeight: round3(fontSize * Number(lineHeight)) };
}

const json = (value) => JSON.stringify(value, null, 2);
const body = `// Generated by mobile/scripts/gen-tokens.mjs from client/src/index.css,
// client/src/mobile/mobile.css, client/tailwind.config.js and the web sources
// named below. Do not edit; rerun the script.

/** Every CSS variable per scheme, var() resolved; colours (color-mix included) as rgb()/rgba(). */
export const CSS_VARS = ${json({ light: resolveAll(light), dark: resolveAll(dark) })} as const;

/**
 * Colours the web writes inline, resolved per scheme: DialogShell's NEUTRAL_TINT,
 * AssistantChangeCard's DONE_TINT, and the --m-bg EmptyState gives the mascot
 * tile on AssistantWelcome's surface.
 */
export const WEB_COLORS = ${json({ light: webColorsOf(light), dark: webColorsOf(dark) })} as const;

/** client/tailwind.config.js through Tailwind: the shadow-sm and shadow-md utilities, the body and caption tiers at scale 1. */
export const TAILWIND = ${json({
  boxShadow: { sm: shadowOf('sm'), md: shadowOf('md') },
  fontSize: { body: textTierOf('body'), caption: textTierOf('caption') },
})} as const;

/** MDancingTrek's MARK: the TREK mark the mascot's body is drawn with. */
export const MASCOT_MARK = ${JSON.stringify(mark)};
`;
if (process.argv.includes('--check')) {
  const same = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === body;
  console.log(same ? 'tokens up to date' : 'tokens STALE: run node mobile/scripts/gen-tokens.mjs');
  process.exit(same ? 0 : 1);
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, body);
console.log(`wrote ${out} (${Object.keys(light).length} light, ${Object.keys(dark).length} dark)`);
