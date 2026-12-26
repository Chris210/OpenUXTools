// SPDX-License-Identifier: GPL-3.0-or-later
// The Mac app shows the names and descriptions in catalogue.ts and presets.ts through
// Checks.xcstrings, with the English wording as the key. A wording changed in
// only one of the two would quietly show in English in every language, so
// this checks that they match. Run with: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadEngine } from './harness.mjs';

const app = new URL('../../macos/AccessibleSlides/', import.meta.url);
const table = (name) => JSON.parse(readFileSync(new URL(`${name}.xcstrings`, app), 'utf8')).strings;
const checks = table('Checks');
const { levels, groups, presets } = loadEngine().call('catalogue');
const definitions = Object.values(levels).flat();

const shown = new Set([
  ...definitions.flatMap((c) => [c.title, c.description]),
  // References are titles of published sources, so only words of our own are translated.
  ...definitions.map((c) => c.reference).filter((r) => /adjustable/i.test(r)),
  ...groups.map((g) => g.name),
  // The app shows the notes of the neurodivergent-friendly groups only.
  ...groups.filter((g) => g.standard === 'neurodivergent' && g.note).map((g) => g.note),
  ...presets.flatMap((p) => [p.need, p.audience, p.description, p.note]).filter(Boolean),
]);
/** The languages of the interface, taken from a string every one of them has. */
const languages = Object.keys(table('Localizable')['Choose fixes'].localizations).filter((l) => !l.startsWith('en'));

test('every check name, description, group, adjustable limit and preset is in Checks.xcstrings, and nothing else is', () => {
  assert.deepEqual([...shown].filter((text) => !(text in checks)), []);
  assert.deepEqual(Object.keys(checks).filter((text) => !shown.has(text)), []);
});

test('every one of them is translated into every interface language', () => {
  assert.ok(languages.length >= 35);
  for (const text of shown) {
    const missing = languages.filter((l) => !checks[text]?.localizations[l]?.stringUnit.value.trim());
    assert.deepEqual(missing, [], text);
  }
});

test('every number in the English is in every translation', () => {
  // 4.5:1 and 4,5:1 are the same number. A translation may write other
  // numbers as figures too ("1 second", "3 sentences").
  const numbers = (text) => (text.match(/\d+(?:[.,]\d+)?(?::1)?/g) ?? []).map((n) => n.replace(',', '.'));
  for (const [text, { localizations }] of Object.entries(checks)) {
    for (const [language, { stringUnit }] of Object.entries(localizations)) {
      const found = numbers(stringUnit.value);
      assert.deepEqual(numbers(text).filter((n) => !found.includes(n)), [], `${language}: ${stringUnit.value}`);
    }
  }
});
