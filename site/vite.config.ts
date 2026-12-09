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
  platforms: string;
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
      return {
        id,
        name: pkg.openuxtools?.name ?? id,
        description: pkg.openuxtools?.description ?? pkg.description ?? '',
        placeholder: Boolean(pkg.openuxtools?.placeholder),
        // Native-only tools link to their folder on GitHub instead of a web page.
        href: pkg.openuxtools?.web === false && pkg.openuxtools?.link ? pkg.openuxtools.link : `./${id}/`,
        platforms: pkg.openuxtools?.platforms ?? '',
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en-GB'));
}

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function toolListPlugin(): Plugin {
  return {
    name: 'openuxtools:tool-list',
    transformIndexHtml(html) {
      const tools = listTools();
      const items = tools
        .map(
          (tool) => `
          <li class="oux-card site-tool">
            <h3><a href="${escape(tool.href)}">${escape(tool.name)}</a></h3>
            <p>${escape(tool.description)}</p>
            ${tool.platforms ? `<p class="site-tag">${escape(tool.platforms)}</p>` : ''}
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
    { plugins: [toolListPlugin()] },
  ),
);
