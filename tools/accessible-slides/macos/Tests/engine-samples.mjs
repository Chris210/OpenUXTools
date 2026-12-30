// SPDX-License-Identifier: GPL-3.0-or-later
// Writes what the app's own copy of the engine answers for the test deck, as
// JSON files, for the Swift tests to read. Needs only Node.js, no packages.
// Usage: node engine-samples.mjs <folder>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const at = (path) => new URL(path, import.meta.url);
const folder = process.argv[2];
mkdirSync(folder, { recursive: true });

const context = vm.createContext({});
vm.runInContext(readFileSync(at('../AccessibleSlides/Resources/engine.js'), 'utf8'), context);
const { bridge, RUN_OPTIONS } = vm.runInContext('AccessibleSlidesEngine', context);
const deck = readFileSync(at('../../engine/test/fixtures/problem-deck.pptx')).toString('base64');
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'copy.pptx', date: '1 January 2027' });

const save = (name, answer) => {
  const { ok, value, error } = JSON.parse(answer);
  if (!ok) throw new Error(`${name}: ${error.message}`);
  writeFileSync(`${folder}/${name}.json`, JSON.stringify(value));
};
save('catalogue', bridge.catalogue());
save('analysis', bridge.analyse(deck, '{}'));
save('result', bridge.apply(deck, '{}', names));
save('captions', bridge.captions('WEBVTT\n\nno time'));
writeFileSync(`${folder}/options.json`, JSON.stringify(Object.keys(RUN_OPTIONS)));
writeFileSync(`${folder}/error.json`, bridge.analyse('bm90IGEgZGVjaw==', '{}'));

// The same deck with different answers, to compare what is left to check.
const { images, titles } = JSON.parse(bridge.analyse(deck, '{}')).value;
const pictures = images.filter((i) => i.needsAltText);
const alt = (reviewed) => (list) => Object.fromEntries(list.map((i) => [i.key, { text: 'A chart', decorative: false, reviewed }]));
const named = (reviewed) => Object.fromEntries(titles.map((t) => [t.slide, { text: t.suggestion, reviewed }]));
const none = { altText: {}, titles: named(false), reviewed: [], excluded: [] };
const mixed = { ...none, altText: { ...alt(true)(pictures.slice(0, 1)), ...alt(false)(pictures.slice(1, 2)) }, titles: { ...named(false), [titles[0].slide]: { text: 'Checked', reviewed: true } } };
const answers = {
  unchecked: none,
  partly: { ...mixed, reviewed: ['no-capitals:1'], excluded: [`slide-titles:${titles.at(-1).slide}`] },
  comments: { ...mixed, suggestAsComments: true },
  checked: { ...none, altText: alt(true)(pictures), titles: named(true) },
  off: { ...none, titles: named(true), enabled: { 'alt-text': false } },
  ticked: { ...none, reviewed: JSON.parse(bridge.apply(deck, JSON.stringify(none), names)).value.items.filter((i) => i.status === 'flag' && !['alt-text', 'slide-titles'].includes(i.checkId)).map((i) => `${i.id}:flag`) },
  longer: { ...none, enabled: { 'overview-slide': true } }, // adds a slide at the start
};
for (const [name, options] of Object.entries(answers)) {
  writeFileSync(`${folder}/${name}-answers.json`, JSON.stringify(options));
  save(`${name}-result`, bridge.apply(deck, JSON.stringify(options), names));
}
