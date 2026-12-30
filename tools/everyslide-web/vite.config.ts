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
      content: "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src blob:; font-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'",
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
      ...(() => {
        // The slide pictures. The last four are inside the first one's package or are loaded by it.
        const module = '../../node_modules/';
        const drawing = `${module}@aiden0z/pptx-renderer/`;
        return [
          ['@aiden0z/pptx-renderer', text(`${drawing}LICENSE`)],
          ['Third-party software in @aiden0z/pptx-renderer', ['THIRD_PARTY_NOTICES.md', 'licenses/mtx-decompressor-MPL-2.0.txt', 'licenses/ECMA-text-copyright-notice.txt'].map((file) => text(drawing + file)).join('\n\n')],
          ['Apache ECharts', `${text(`${module}echarts/NOTICE`)}\n\n${text(`${module}echarts/LICENSE`)}`],
          ['zrender', text(`${module}zrender/LICENSE`)],
          ['JSZip', text(`${module}jszip/LICENSE.markdown`)],
          ['pako', text(`${module}pako/LICENSE`)],
          ['tslib', text(`${module}tslib/LICENSE.txt`)],
        ];
      })(),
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
      description: 'Check a presentation, fix common accessibility problems and download a new copy.',
      icon: readFileSync(new URL('../../site/everyslide/app-icon.svg', import.meta.url), 'utf8'),
    },
    {
      plugins: [contentSecurityPolicy, licences],
      // The engine names each check in its progress from the function's own name, so names are kept.
      worker: { format: 'es', rolldownOptions: { output: { keepNames: true } } },
    },
  ),
);
