// SPDX-License-Identifier: GPL-3.0-or-later
// Checks that the colour pairs in the shared design tokens meet WCAG 2.2 AA:
//   4.5:1 for normal text (SC 1.4.3), 3:1 for focus rings, borders of
//   controls and other non-text elements (SC 1.4.11).
// Formula: WCAG 2.2, "relative luminance" and "contrast ratio" definitions.

import { readFileSync } from 'node:fs';

const css = readFileSync('packages/common/src/tokens.css', 'utf8');

/** Pull the custom properties out of the first block that matches. */
function tokens(blockStart) {
  const start = css.indexOf(blockStart);
  if (start === -1) throw new Error(`Block not found: ${blockStart}`);
  const end = css.indexOf('}', start);
  const block = css.slice(start, end);
  return Object.fromEntries(
    [...block.matchAll(/--oux-color-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  );
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = 4.5;
const NON_TEXT = 3;
const pairs = [
  ['text', 'bg', TEXT],
  ['text', 'surface', TEXT],
  ['text', 'surface-sunken', TEXT],
  ['text-muted', 'bg', TEXT],
  ['text-muted', 'surface', TEXT],
  ['accent', 'bg', TEXT],
  ['accent', 'surface', TEXT],
  ['accent-hover', 'surface', TEXT],
  ['on-accent', 'accent', TEXT],
  ['on-accent', 'accent-hover', TEXT],
  ['success', 'surface', TEXT],
  ['warning', 'surface', TEXT],
  ['danger', 'surface', TEXT],
  ['focus', 'bg', NON_TEXT],
  ['focus', 'surface', NON_TEXT],
  ['border', 'bg', NON_TEXT],
  ['border', 'surface', NON_TEXT],
];

const schemes = {
  light: tokens(':root {'),
  dark: tokens(':root[data-theme="dark"] {'),
};

let failures = 0;

// The dark values appear twice (system setting and manual choice): keep them identical.
const systemDark = tokens('@media (prefers-color-scheme: dark)');
if (JSON.stringify(systemDark) !== JSON.stringify(schemes.dark)) {
  console.error('The two dark colour blocks in tokens.css differ. Keep them identical.');
  failures += 1;
}

for (const [scheme, colours] of Object.entries(schemes)) {
  console.log(`\n${scheme} scheme`);
  for (const [fg, bg, min] of pairs) {
    const value = ratio(colours[fg], colours[bg]);
    const pass = value >= min;
    if (!pass) failures += 1;
    console.log(
      `  ${pass ? 'pass' : 'FAIL'}  ${fg} on ${bg}: ${value.toFixed(2)}:1 (needs ${min}:1)`,
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} colour pair(s) fail WCAG 2.2 AA.`);
  process.exit(1);
}
console.log('\nAll colour pairs meet WCAG 2.2 AA.');
