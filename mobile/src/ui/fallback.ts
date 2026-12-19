import { GLYPHS } from '../theme/glyphs.gen';
import { graphemes } from './graphemes';

/**
 * The faces the web's stacks try before the system's (index.css: `--font-system`
 * is Poppins then -apple-system, `--font-subtext` is Geist, then Poppins, then
 * -apple-system). A character no face of its stack holds (→, ư, ệ) is drawn by
 * WebKit in -apple-system; left alone, iOS would pick a face of its own.
 */
const STACKS: Readonly<Record<string, readonly string[]>> = { Poppins: ['Poppins'], Geist: ['Geist', 'Poppins'] };

function holds(face: string, cp: number): boolean {
  const ranges = GLYPHS[face];
  if (!ranges) return false;
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [first, last] = ranges[mid] as readonly [number, number];
    if (cp < first) hi = mid - 1;
    else if (cp > last) lo = mid + 1;
    else return true;
  }
  return false;
}

/** A run of text and the face that draws it: a bundled family, or null for the system's. */
export type Run = { text: string; family: string | null };

/** Whether `face` holds every character of a cluster. */
function holdsAll(face: string, cluster: string): boolean {
  for (const ch of cluster) if (!holds(face, ch.codePointAt(0) ?? 0)) return false;
  return true;
}

/**
 * `text` cut where the face drawing it changes, for a family the app bundles
 * (`Poppins-600`); null when the family's own face draws all of it. As WebKit,
 * the face is picked per character cluster (graphemes.ts): the first face of
 * the stack that holds all of it, else the system's.
 */
export function fallbackRuns(text: string, family: string): Run[] | null {
  const [face, weight] = family.split('-');
  const stack = face ? STACKS[face] : undefined;
  if (!stack || !weight) return null;
  const runs: Run[] = [];
  let mixed = false;
  for (const cluster of graphemes(text)) {
    const by = stack.find((f) => holdsAll(f, cluster));
    const runFamily = by ? `${by}-${weight}` : null;
    if (runFamily !== family) mixed = true;
    const last = runs[runs.length - 1];
    if (last && last.family === runFamily) last.text += cluster;
    else runs.push({ text: cluster, family: runFamily });
  }
  return mixed ? runs : null;
}
