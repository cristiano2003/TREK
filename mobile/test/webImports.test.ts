// @vitest-environment node
import path from 'node:path';

import * as esbuild from 'esbuild';
import { describe, expect, it } from 'vitest';

import shims from '../src/web-shims/redirects.json' with { type: 'json' };

const here = import.meta.dirname;
const app = path.resolve(here, '..');
const clientSrc = path.resolve(app, '../client/src');

async function webModulesOf(entry: string): Promise<string[]> {
  const table: Record<string, string> = shims;
  const result = await esbuild.build({
    entryPoints: [path.join(app, entry)],
    bundle: true,
    write: false,
    metafile: true,
    logLevel: 'silent',
    platform: 'neutral',
    plugins: [
      {
        name: 'app-resolution',
        setup(build) {
          build.onResolve({ filter: /^@trek\/web\// }, (a) =>
            build.resolve(path.join(clientSrc, a.path.slice('@trek/web/'.length)), { kind: a.kind, resolveDir: clientSrc })
          );
          build.onResolve({ filter: /^\./ }, (a) => {
            if (!a.importer.startsWith(clientSrc + path.sep)) return undefined;
            const target = path.relative(clientSrc, path.resolve(a.resolveDir, a.path));
            return Object.hasOwn(table, target) ? { path: path.join(app, 'src/web-shims', table[target]!) } : undefined;
          });
          build.onResolve({ filter: /^[^./]/ }, (a) =>
            a.path.startsWith('@trek/web/') || path.isAbsolute(a.path) ? undefined : { path: a.path, external: true }
          );
        },
      },
    ],
  });
  return Object.keys(result.metafile.inputs)
    .map((file) => path.resolve(file))
    .filter((file) => file.startsWith(clientSrc + path.sep))
    .map((file) => path.relative(clientSrc, file));
}

describe('the web code the day plan runs', () => {
  it('reaches none of the web app’s stores, sync, database or API client', async () => {
    const modules = await webModulesOf('src/screens/TripScreen.tsx');
    expect(modules).toContain('components/Map/RouteCalculator.ts');
    const pure = new Set(['store/assistantMessages.ts', 'store/assistantMapModel.ts']);
    const plumbing = modules.filter((m) => !pure.has(m) && /^(store|sync|db|hooks|native|i18n\/TranslationContext|api\/client)/.test(m));
    expect(plumbing).toEqual([]);
    expect(modules.filter((m) => m.startsWith('repo/'))).toEqual(['repo/valhallaRelayRepo.ts']);
  });
});
