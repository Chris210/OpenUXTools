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
        href: id === 'accessible-slides' ? './everyslide/' : pkg.openuxtools?.web === false ? (typeof link === 'string' && link.startsWith('https://') ? link : '') : `./${id}/`,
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
            'everyslide/guides/powerpoint-accessibility/index.html',
            'everyslide/guides/keynote-accessibility/index.html',
            'everyslide/guides/wcag-presentation-checklist/index.html',
            'everyslide/guides/neuroinclusive-presentations/index.html',
            'everyslide/guides/accessible-lecture-slides/index.html',
            'everyslide/guides/choosing-an-accessibility-checker/index.html',
          ],
        },
      },
    },
  ),
);
