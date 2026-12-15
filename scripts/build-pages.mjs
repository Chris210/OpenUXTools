// SPDX-License-Identifier: GPL-3.0-or-later
// Builds the GitHub Pages site into ./dist:
//   dist/index.html        landing page (from ./site)
//   dist/<tool>/           one folder per tool (from ./tools/<tool>/dist)

import { execSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';

const run = (command) => execSync(command, { stdio: 'inherit' });

rmSync('dist', { recursive: true, force: true });

run('npm run build --workspaces --if-present');

cpSync('site/dist', 'dist', { recursive: true });

for (const entry of readdirSync('tools', { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  // Desktop-only tools (such as the Every Slide Mac app) set
  // "openuxtools": { "web": false } in package.json and have no web version.
  const manifest = `tools/${entry.name}/package.json`;
  if (existsSync(manifest)) {
    const { openuxtools } = JSON.parse(readFileSync(manifest, 'utf8'));
    if (openuxtools?.web === false) {
      console.log(`Skipped ${entry.name}: no web version.`);
      continue;
    }
  }
  const built = `tools/${entry.name}/dist`;
  if (!existsSync(built)) {
    throw new Error(`Tool "${entry.name}" did not produce ${built}.`);
  }
  cpSync(built, `dist/${entry.name}`, { recursive: true });
  console.log(`Added ${entry.name} to dist/${entry.name}/`);
}

console.log('GitHub Pages site ready in dist/');
