import path from 'node:path';
import { defineConfig } from 'vitest/config';

const here = import.meta.dirname;
const rootModules = path.resolve(here, '../node_modules');
const harness = (file: string) => path.resolve(here, 'test/harness', file);

// One React for the app and react-dom: the app's own copy and the repo's differ by a patch.
export default defineConfig({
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
      { find: /^zustand$/, replacement: path.join(rootModules, 'zustand') },
    ],
  },
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['test/harness/setup.ts'],
  },
});
