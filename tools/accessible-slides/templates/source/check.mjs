// SPDX-License-Identifier: GPL-3.0-or-later
// Runs every EverySlide check, at level AAA, over the files given:
// node check.mjs <file.pptx>...
// Build the engine first (npm run build:engine in tools/accessible-slides).
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import vm from 'node:vm';

const context = vm.createContext({});
vm.runInContext(readFileSync(new URL('../../engine/dist/engine.js', import.meta.url), 'utf8'), context);
const engine = vm.runInContext('AccessibleSlidesEngine.bridge', context);
const call = (name, ...rest) => {
  const answer = JSON.parse(engine[name](...rest));
  if (!answer.ok) throw new Error(JSON.stringify(answer.error));
  return answer.value;
};

// Left out: checks that are off in the app until someone turns them on, and
// changes that would replace the templates' own backgrounds.
const skip = new Set(['soft-background', 'background-colour', ...call('catalogue').checks.filter((c) => !c.defaultOn).map((c) => c.id)]);
for (const file of process.argv.slice(2)) {
  const result = call('analyse', readFileSync(file).toString('base64'), JSON.stringify({ settings: { font: 'Arial', wcagLevel: 'AAA' } }));
  const items = result.items.filter((i) => !skip.has(i.checkId));
  console.log(`${basename(file)}: ${result.slideCount} slides, ${items.length} findings`);
  for (const i of items) console.log(`  slide ${i.slide} ${i.checkId} [${i.severity}] ${i.detail ?? ''}`);
  if (items.some((i) => i.severity === 'fail')) process.exitCode = 1;
}
