// SPDX-License-Identifier: GPL-3.0-or-later
// Changes Chris asked for on 16 December 2026, following Otermans et al.
// (2026): paragraphs of three or more sentences as bullet points (only where
// nothing would overlap), a background colour for every slide chosen in
// Settings, and a comment suggesting gold coins for reward symbols.
// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import nodeVm from 'node:vm';
import { fixture, loadEngine } from './harness.mjs';

const { call, sandbox } = loadEngine();
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '16 December 2026' });
const slide3 = 'ppt/slides/slide3.xml';
const vm = (expr) => JSON.parse(JSON.stringify(nodeVm.runInContext(expr, sandbox)));

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const textBox = (id, { x, y, cx, cy }, paragraphs, extra = '') =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="TextBox ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${extra}</p:spPr>`
  + `<p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`;
const para = (...runs) => `<a:p>${runs.map((t) => `<a:r><a:rPr lang="en-GB" sz="2400"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:rPr><a:t>${t}</a:t></a:r>`).join('')}</a:p>`;
const rect = (id, box) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Rectangle ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${box.x}" y="${box.y}"/><a:ext cx="${box.cx}" cy="${box.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="DDDDDD"/></a:solidFill></p:spPr></p:sp>`;

/** The fixture deck with slide 3 replaced by the given shapes. */
function deck(shapes, { slideXml } = {}) {
  const files = unzipSync(fixture('problem-deck.pptx'));
  files[slide3] = strToU8(slideXml ?? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`);
  files['ppt/slides/_rels/slide3.xml.rels'] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout2.xml"/></Relationships>');
  return Buffer.from(zipSync(files)).toString('base64');
}
const apply = (input, options = {}) => {
  const result = call('apply', input, JSON.stringify(options), names);
  return { ...result, files: unzipSync(Buffer.from(result.fileBase64, 'base64')) };
};
const slideXml = (files, n) => strFromU8(files[`ppt/slides/slide${n}.xml`]);
const paragraphsOf = (xml, name) => {
  const shape = xml.split('<p:sp>').find((s) => s.includes(`name="${name}"`)) ?? '';
  return [...shape.matchAll(/<a:p>(.*?)<\/a:p>/g)].map((m) => ({
    text: [...m[1].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((t) => t[1]).join(''),
    bullet: /<a:buChar/.test(m[1]),
  }));
};
const comments = (files) => Object.keys(files).filter((k) => /ppt\/comments\//.test(k)).map((k) => strFromU8(files[k])).join('\n');

const three = 'Interviews take time. Dr. Smith recorded 3.5 hours, e.g. at home. Transcripts were checked twice.';

// --- Sentences ----------------------------------------------------------------------------

test('sentences are split at full stops, not after abbreviations, initials or decimals', () => {
  const starts = vm(`AccessibleSlidesEngine.sentenceStarts(${JSON.stringify(three)})`);
  const parts = [0, ...starts].map((s, i, all) => three.slice(s, all[i + 1]).trim());
  assert.deepEqual(parts, ['Interviews take time.', 'Dr. Smith recorded 3.5 hours, e.g. at home.', 'Transcripts were checked twice.']);
  assert.equal(vm('AccessibleSlidesEngine.sentenceStarts("J. K. Rowling wrote it. It sold well. People liked it, etc. and more.")').length, 2);
});

// --- Paragraphs as bullet points ------------------------------------------------------------

test('a paragraph of three sentences becomes three bullet points with the same words', () => {
  const input = deck(textBox(2, { x: 457200, y: 457200, cx: 8229600, cy: 1828800 }, para('Interviews take time. Dr. Smith recorded ', '3.5 hours, e.g. at home. Transcripts were checked twice.')));
  const { files, items } = apply(input);
  const paragraphs = paragraphsOf(slideXml(files, 3), 'TextBox 2');
  assert.deepEqual(paragraphs.map((p) => p.text), ['Interviews take time.', 'Dr. Smith recorded 3.5 hours, e.g. at home.', 'Transcripts were checked twice.']);
  assert.ok(paragraphs.every((p) => p.bullet));
  const item = items.find((i) => i.id === 'paragraph-bullets:3');
  assert.equal(item.status, 'fixed');
  assert.match(item.detail, /1 paragraph of three or more sentences turned into bullet points/);
});

test('two sentences are left as a paragraph', () => {
  const input = deck(textBox(2, { x: 457200, y: 457200, cx: 8229600, cy: 1828800 }, para('Interviews take time. Transcripts were checked twice.')));
  const { files, items } = apply(input);
  assert.equal(paragraphsOf(slideXml(files, 3), 'TextBox 2').length, 1);
  assert.equal(items.find((i) => i.id === 'paragraph-bullets:3'), undefined);
});

test('the paragraph is kept when the bullet points would overlap another object, with a comment', () => {
  // The text box needs to grow to fit the bullet points, and a rectangle sits just below it.
  const box = { x: 457200, y: 457200, cx: 4572000, cy: 900000 };
  const input = deck(textBox(2, box, para(three)) + rect(3, { x: 457200, y: 1400000, cx: 4572000, cy: 900000 }));
  const { files, items } = apply(input);
  const paragraphs = paragraphsOf(slideXml(files, 3), 'TextBox 2');
  assert.equal(paragraphs.length, 1);
  assert.equal(paragraphs[0].text, three);
  const item = items.find((i) => i.id === 'paragraph-bullets:3');
  assert.equal(item.status, 'flag');
  assert.match(item.detail, /overlap another object/);
  assert.match(comments(files), /did not turn it into bullet points/);
});

test('a text box that already overlaps a picture or shape is left as it is', () => {
  const box = { x: 457200, y: 457200, cx: 8229600, cy: 3000000 };
  const input = deck(rect(3, { x: 457200, y: 457200, cx: 2000000, cy: 2000000 }) + textBox(2, box, para(three)));
  const { files } = apply(input);
  assert.equal(paragraphsOf(slideXml(files, 3), 'TextBox 2').length, 1);
});

test('the change can be switched off', () => {
  const input = deck(textBox(2, { x: 457200, y: 457200, cx: 8229600, cy: 1828800 }, para(three)));
  const { files, items } = apply(input, { enabled: { 'paragraph-bullets': false } });
  assert.equal(paragraphsOf(slideXml(files, 3), 'TextBox 2').length, 1);
  assert.equal(items.find((i) => i.id === 'paragraph-bullets:3').status, 'off');
});

test('analysis lists the paragraph without changing anything', () => {
  const input = deck(textBox(2, { x: 457200, y: 457200, cx: 8229600, cy: 1828800 }, para(three)));
  const item = call('analyse', input, '{}').items.find((i) => i.id === 'paragraph-bullets:3');
  assert.equal(item.status, 'found');
  assert.match(item.detail, /can be turned into bullet points/);
});

// --- Background colour ------------------------------------------------------------------------

const bgOf = (xml) => /<p:bg>.*?<a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(xml)?.[1]?.toUpperCase() ?? null;

test('Default keeps the deck’s own backgrounds', () => {
  const { items } = apply(fixture('problem-deck.pptx').toString('base64'));
  assert.equal(items.find((i) => i.checkId === 'background-colour'), undefined);
});

test('Dyslexia gives slides the yellow from Rello and Bigham (2017) before contrast is checked', () => {
  const { files, items } = apply(fixture('problem-deck.pptx').toString('base64'), { settings: { backgroundColour: 'dyslexia' } });
  assert.equal(bgOf(slideXml(files, 1)), 'F8FD89');
  // Slide 2 has a picture, so its background is left alone.
  assert.notEqual(bgOf(slideXml(files, 2)), 'F8FD89');
  assert.ok(items.some((i) => i.checkId === 'background-colour' && i.status === 'fixed'));
  // The soft off-white is not used on top of the chosen colour.
  assert.ok(!items.some((i) => i.checkId === 'soft-background' && i.status === 'fixed'));
});

test('ADHD gives blue and Autism gives white, and text contrast is checked against it', () => {
  const adhd = apply(fixture('problem-deck.pptx').toString('base64'), { settings: { backgroundColour: 'adhd' } });
  assert.equal(bgOf(slideXml(adhd.files, 1)), 'D6E9F8');
  const autism = apply(fixture('problem-deck.pptx').toString('base64'), { settings: { backgroundColour: 'autism' } });
  // The template is already white, so the slides keep it, and the soft off-white is not used.
  assert.ok([null, 'FFFFFF'].includes(bgOf(slideXml(autism.files, 1))));
  assert.ok(!autism.items.some((i) => i.checkId === 'soft-background' && i.status === 'fixed'));
  // Grey text on slide 1 fails against the new colour and is darkened.
  assert.ok(autism.items.some((i) => i.id === 'text-contrast:1' && i.status === 'fixed'));
});

test('with text contrast off, a slide keeps its background when the new colour would make text hard to read', () => {
  const white = `<a:p><a:r><a:rPr lang="en-GB" sz="2400"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>White text</a:t></a:r></a:p>`;
  const slideXmlDark = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="1F2A44"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${textBox(2, { x: 457200, y: 457200, cx: 4572000, cy: 914400 }, white)}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  const input = deck('', { slideXml: slideXmlDark });
  const { files, items } = apply(input, { settings: { backgroundColour: 'dyslexia' }, enabled: { 'text-contrast': false } });
  assert.equal(bgOf(slideXml(files, 3)), '1F2A44');
  assert.match(items.find((i) => i.id === 'background-colour:3').detail, /kept its background/);
  // With text contrast on, the slide turns yellow and the text turns dark.
  const on = apply(input, { settings: { backgroundColour: 'dyslexia' } });
  assert.equal(bgOf(slideXml(on.files, 3)), 'F8FD89');
  assert.ok(on.items.some((i) => i.id === 'text-contrast:3' && i.status === 'fixed'));
});

test('the catalogue names the colours and sources', () => {
  const catalogue = call('catalogue');
  assert.equal(catalogue.settings.backgroundColour, 'default');
  assert.ok(catalogue.sources.some((s) => s.id === 'rello2017' && /3132525\.3132546/.test(s.url)));
  assert.ok(catalogue.checks.some((c) => c.id === 'background-colour'));
});

// --- Reward symbols -----------------------------------------------------------------------------

test('stars and trophies get a comment suggesting gold coins; nothing is changed', () => {
  const input = deck(textBox(2, { x: 457200, y: 457200, cx: 4572000, cy: 914400 }, para('Well done ⭐ 🏆')));
  const { files, items } = apply(input);
  const item = items.find((i) => i.id === 'reward-symbols:3');
  assert.equal(item.status, 'flag');
  assert.match(item.detail, /gold coin/);
  assert.match(comments(files), /consider using gold coins instead/);
  assert.match(slideXml(files, 3), /⭐ 🏆/);
});

test('coins and slides without reward symbols get no comment', () => {
  const input = deck(textBox(2, { x: 457200, y: 457200, cx: 4572000, cy: 914400 }, para('You earned 🪙 three coins')));
  const { files, items } = apply(input);
  assert.equal(items.find((i) => i.id === 'reward-symbols:3'), undefined);
  assert.doesNotMatch(comments(files), /gold coins/);
});
