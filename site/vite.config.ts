// SPDX-License-Identifier: GPL-3.0-or-later
// Builds the landing page. The list of tools is written into the HTML at
// build time from each tool's package.json, so the page works without
// JavaScript and new tools appear automatically.

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { defineToolConfig } from '@openuxtools/common/vite';

interface ToolEntry {
  id: string;
  name: string;
  description: string;
  placeholder: boolean;
  href: string;
}

const toolsDir = fileURLToPath(new URL('../tools/', import.meta.url));

function listTools(): ToolEntry[] {
  return readdirSync(toolsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(toolsDir, entry.name, 'package.json'))
    .filter((file) => existsSync(file))
    .map((file) => {
      const pkg = JSON.parse(readFileSync(file, 'utf8'));
      const id = file.split(/[\\/]/).at(-2) ?? '';
      const link = pkg.openuxtools?.link;
      return {
        id,
        name: pkg.openuxtools?.name ?? id,
        description: pkg.openuxtools?.description ?? pkg.description ?? '',
        placeholder: Boolean(pkg.openuxtools?.placeholder),
        href: id === 'accessible-slides' ? 'https://everyslide.co.uk/' : pkg.openuxtools?.web === false ? (typeof link === 'string' && link.startsWith('https://') ? link : '') : `./${id}/`,
      };
    })
    .filter((tool) => tool.href !== '')
    .sort((a, b) => a.name.localeCompare(b.name, 'en-GB'));
}

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function toolListPlugin(): Plugin {
  return {
    name: 'openuxtools:tool-list',
    transformIndexHtml(html) {
      if (!html.includes('<!-- tool-list -->')) return html;
      const tools = listTools();
      const items = tools
        .map(
          (tool) => `
          <li class="oux-card site-tool">
            <h3><a href="${escape(tool.href)}">${escape(tool.name)}</a></h3>
            <p>${escape(tool.description)}</p>
            ${tool.placeholder ? '<p class="site-tag">Placeholder, not a real tool</p>' : ''}
          </li>`,
        )
        .join('');
      return html.replace('<!-- tool-list -->', items || '<li>No tools yet.</li>');
    },
  };
}

export default defineConfig(
  defineToolConfig(
    {
      id: 'home',
      name: 'Open UX Tools',
      shortName: 'UX Tools',
      description: 'Free, open source tools for UX designers, researchers and educators.',
    },
    {
      plugins: [toolListPlugin()],
      build: {
        rolldownOptions: {
          input: [
            'index.html',
            'updates/every-slide/index.html',
            'everyslide/index.html',
            'everyslide/guides/index.html',
            'everyslide/guides/choosing-an-accessibility-checker/index.html',
            'everyslide/guides/automatic-powerpoint-accessibility/index.html',
            'everyslide/guides/everyslide-vs-powerpoint-checker/index.html',
            'everyslide/guides/free-open-source-accessibility-tools/index.html',
            'everyslide/guides/privacy-accessibility-checker/index.html',
            'everyslide/guides/fix-entire-presentation/index.html',
            'everyslide/guides/automatic-checker-limitations/index.html',
            'everyslide/guides/university-accessibility-software/index.html',
            'everyslide/guides/powerpoint-colour-contrast/index.html',
            'everyslide/guides/accessible-presentation-fonts/index.html',
            'everyslide/guides/accessible-powerpoint-colours/index.html',
            'everyslide/guides/presentation-font-size/index.html',
            'everyslide/guides/colour-blind-presentations/index.html',
            'everyslide/guides/powerpoint-reading-order/index.html',
            'everyslide/guides/alt-text-powerpoint/index.html',
            'everyslide/guides/powerpoint-slide-titles/index.html',
            'everyslide/guides/voiceover-powerpoint/index.html',
            'everyslide/guides/accessible-charts-tables/index.html',
            'everyslide/guides/dyslexia-friendly-powerpoint/index.html',
            'everyslide/guides/adhd-friendly-presentations/index.html',
            'everyslide/guides/autism-inclusive-presentations/index.html',
            'everyslide/guides/cognitive-load-slides/index.html',
            'everyslide/guides/accessible-slide-animations/index.html',
            'everyslide/guides/conference-presentation-accessibility/index.html',
            'everyslide/guides/accessible-moodle-canvas-slides/index.html',
            'everyslide/guides/accessible-corporate-training/index.html',
            'everyslide/guides/learning-technologist-workflow/index.html',
            'everyslide/guides/wcag-coverage-matrix/index.html',
            'everyslide/guides/accessibility-checker-benchmark/index.html',
            'everyslide/guides/presentation-accessibility-research/index.html',
            'everyslide/guides/before-after-slide-accessibility/index.html',
            'everyslide/guides/accessible-powerpoint-template/index.html',
            'everyslide/guides/powerpoint-accessibility/index.html',
            'everyslide/guides/keynote-accessibility/index.html',
            'everyslide/guides/wcag-presentation-checklist/index.html',
            'everyslide/guides/neuroinclusive-presentations/index.html',
            'everyslide/guides/accessible-lecture-slides/index.html',
          ],
        },
      },
    },
  ),
);
