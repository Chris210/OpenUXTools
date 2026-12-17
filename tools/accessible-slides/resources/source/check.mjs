// SPDX-License-Identifier: GPL-3.0-or-later
// Runs the Accessible Slides engine over a deck, as Pro mode does, with every check on.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync(new URL('../../engine/dist/engine.js', import.meta.url), 'utf8');
const ctx = vm.createContext({}); vm.runInContext(src, ctx);
const eng = vm.runInContext('AccessibleSlidesEngine.bridge', ctx);
const call = (n, ...a) => { const r = JSON.parse(eng[n](...a)); if (!r.ok) throw new Error(JSON.stringify(r.error)); return r.value; };
const file = process.argv[2]; const font = process.argv[3] ?? 'Arial';
const b64 = readFileSync(file).toString('base64');
const enabled = Object.fromEntries(call('catalogue').checks.map((c) => [c.id, true]));
const res = call('analyse', b64, JSON.stringify({ enabled, settings: { font } }));
console.log(`${file}: ${res.slideCount} slides, ${res.items.length} findings (font setting ${font})`);
for (const i of res.items) console.log(`  ${i.id}  [${i.severity}] ${i.detail ?? ''}`);
for (const im of res.images) console.log(`  image ${im.key}: alt=${JSON.stringify(im.altText)} decorative=${im.decorative}`);
