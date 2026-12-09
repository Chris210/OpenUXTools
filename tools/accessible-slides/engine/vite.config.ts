// SPDX-License-Identifier: GPL-3.0-or-later
// Builds the engine as one self-contained script. The Mac app loads it into
// JavaScriptCore; the Tauri version will import the TypeScript directly.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    minify: false,
    target: 'es2020',
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      name: 'AccessibleSlidesEngine',
      formats: ['iife'],
      fileName: () => 'engine.js',
    },
  },
});
