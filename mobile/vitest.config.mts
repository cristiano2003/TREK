import path from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';

import shims from './src/web-shims/redirects.json' with { type: 'json' };

const here = import.meta.dirname;
const rootModules = path.resolve(here, '../node_modules');
const harness = (file: string) => path.resolve(here, 'test/harness', file);

const clientSrc = path.resolve(here, '../client/src');

/** The web modules metro.config.js sends to src/web-shims, sent there here too, so tests run the same chain. */
function webShims(): Plugin {
  const table: Record<string, string> = shims;
  return {
    name: 'trek-web-shims',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer || !source.startsWith('.') || !importer.startsWith(clientSrc + path.sep)) return null;
      const target = path.relative(clientSrc, path.resolve(path.dirname(importer), source));
      return Object.hasOwn(table, target) ? path.resolve(here, 'src/web-shims', table[target]) : null;
    },
  };
}

// One React for the app and react-dom: the app's own copy and the repo's differ by a patch.
export default defineConfig({
  plugins: [webShims()],
  resolve: {
    alias: [
      { find: /^@trek\/web\/(.*)$/, replacement: path.resolve(here, '../client/src/$1') },
      { find: /^@trek\/shared$/, replacement: path.resolve(here, '../shared/src/index.ts') },
      { find: /^@trek\/shared\/roadtrip$/, replacement: path.resolve(here, '../shared/src/roadtrip/planning.ts') },
      { find: /^@trek\/shared\/(.*)$/, replacement: path.resolve(here, '../shared/src/$1') },
      { find: /^react-native$/, replacement: harness('reactNative.tsx') },
      { find: /^react-native-svg$/, replacement: harness('svg.tsx') },
      { find: /^(expo-secure-store|expo\/fetch|expo-font|expo-status-bar|expo-clipboard|react-native-safe-area-context)$/, replacement: harness('native.tsx') },
      { find: /^lucide-react-native$/, replacement: path.join(rootModules, 'lucide-react') },
      { find: /^react$/, replacement: path.join(rootModules, 'react') },
      { find: /^react\/(.*)$/, replacement: path.join(rootModules, 'react/$1') },
      { find: /^zustand(\/.*)?$/, replacement: path.join(rootModules, 'zustand$1') },
    ],
  },
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['test/harness/setup.ts'],
  },
});
