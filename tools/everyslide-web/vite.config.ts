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

/** The notices that the libraries, font and icons in the build must be shared with. */
const licences: Plugin = {
  name: 'everyslide:licences',
  apply: 'build',
  generateBundle() {
    const text = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').trim();
    const parts = [
      ['EverySlide on the web', 'Copyright Open UX Tools. GPL-3.0-or-later: https://www.gnu.org/licenses/gpl-3.0.html\nSource code: https://github.com/Chris210/OpenUXTools'],
      ['fflate', text('../../node_modules/fflate/LICENSE')],
      ['@xmldom/xmldom', text('../../node_modules/@xmldom/xmldom/LICENSE')],
      ['Atkinson Hyperlegible Next', text('../../node_modules/@fontsource/atkinson-hyperlegible-next/LICENSE')],
      ['Lucide icons', text('./LICENSE-ICONS')],
    ];
    this.emitFile({ type: 'asset', fileName: 'licences.txt', source: parts.map(([name, notice]) => `== ${name} ==\n\n${notice}\n`).join('\n') });
  },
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
      plugins: [contentSecurityPolicy, licences],
      // The engine names each check in its progress from the function's own name, so names are kept.
      worker: { format: 'es', rolldownOptions: { output: { keepNames: true } } },
    },
  ),
);
