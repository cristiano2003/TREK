import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@trek\/web\/(.*)$/, replacement: path.resolve(import.meta.dirname, '../client/src/$1') },
      { find: /^@trek\/shared$/, replacement: path.resolve(import.meta.dirname, '../shared/src/index.ts') },
      { find: /^react-native$/, replacement: path.resolve(import.meta.dirname, 'test/reactNativeStub.ts') },
      { find: /^@trek\/shared\/(.*)$/, replacement: path.resolve(import.meta.dirname, '../shared/src/$1') },
    ],
  },
  test: { include: ['test/**/*.test.ts'], environment: 'node' },
});
