// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { defineToolConfig } from '@openuxtools/common/vite';

/**
 * Stops the page sending anything to another site, so "your slides stay in
 * this browser" is enforced by the browser. Build only: Vite's development
 * server needs inline styles and a socket.
 */
const contentSecurityPolicy: Plugin = {
  name: 'everyslide:csp',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'",
    },
  }],
};

export default defineConfig(
  defineToolConfig(
    {
      id: 'everyslide-web',
      name: 'EverySlide on the web',
      shortName: 'EverySlide',
      description: 'Check a PowerPoint deck, fix common accessibility problems and download a new copy.',
      icon: readFileSync(new URL('../../site/everyslide/app-icon.svg', import.meta.url), 'utf8'),
    },
    {
      plugins: [contentSecurityPolicy],
      // The engine names each check in its progress from the function's own name, so names are kept.
      worker: { format: 'es', rolldownOptions: { output: { keepNames: true } } },
    },
  ),
);
