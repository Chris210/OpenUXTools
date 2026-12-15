// SPDX-License-Identifier: GPL-3.0-or-later
// Copies the built engine into the Xcode project so the Mac app can be built
// in Xcode without Node.js. CI checks that the committed copy is up to date.
import { copyFileSync } from 'node:fs';

const from = new URL('../dist/engine.js', import.meta.url);
const to = new URL('../../macos/AccessibleSlides/Resources/engine.js', import.meta.url);
copyFileSync(from, to);
console.log('Copied engine.js into the Xcode project.');
