// SPDX-License-Identifier: GPL-3.0-or-later
// Text in a font whose width is not known (such as Helvetica Neue Light) must
// not run off the slide after the fixes. Slide 5 of Chris's Common UI Elements
// deck lost "Account Information" below its bottom edge (23 December 2026).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const { call } = loadEngine();
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '23 December 2026' });
const ITEMS = ['Headers', 'Top Line Branding', 'Primary Navigation', 'Secondary Navigation', 'Search Functions', 'Account Information'];

/** The sample deck with slide 5's list as on Chris's slide, at half the scale (his slides are 1920 by 1080 pt). */
function deckIn(font) {
  const files = unzipSync(fixture('problem-deck.pptx'));
  const paragraphs = ITEMS.map((t) => `<a:p><a:pPr marL="317500" indent="-317500"><a:lnSpc><a:spcPct val="100000"/></a:lnSpc><a:spcBef><a:spcPts val="2950"/></a:spcBef><a:spcAft><a:spcPts val="0"/></a:spcAft></a:pPr><a:r><a:rPr lang="en-GB" sz="2500"><a:latin typeface="${font}"/></a:rPr><a:t>${t}</a:t></a:r></a:p>`).join('');
  files['ppt/slides/slide5.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>`
    + '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB"/><a:t>Building blocks</a:t></a:r></a:p></p:txBody></p:sp>'
    + `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Headers"/><p:cNvSpPr/><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="533400" y="1562100"/><a:ext cx="3375545" cy="4686300"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`
    + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>');
  return Buffer.from(zipSync(files)).toString('base64');
}

/** The list items on each slide that original slide 5 became. */
function pagesOf(result) {
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  const rels = strFromU8(files['ppt/_rels/presentation.xml.rels']);
  const order = [...strFromU8(files['ppt/presentation.xml']).matchAll(/<p:sldId [^>]*r:id="([^"]+)"/g)]
    .map(([, id]) => rels.match(new RegExp(`<Relationship [^>]*Id="${id}"[^>]*>`))[0].match(/Target="([^"]+)"/)[1]);
  const first = result.slideMap[4] - 1;
  return order.slice(first, first + result.slideParts[4]).map((target) => {
    const xml = strFromU8(files[`ppt/${target.replace(/^\/ppt\//, '')}`]);
    return ITEMS.filter((item) => xml.includes(`<a:t>${item}</a:t>`));
  });
}

for (const font of ['Helvetica Neue Light', 'Helvetica Neue']) {
  test(`a list in ${font} that no longer fits moves its last bullet to a new slide`, () => {
    const pages = pagesOf(call('apply', deckIn(font), '{}', names));
    assert.deepEqual(pages, [ITEMS.slice(0, 5), ITEMS.slice(5)]);
  });
}

test('text left in an unlisted font, with nothing changed, is not said to overflow', () => {
  const off = Object.fromEntries(call('catalogue').checks.map((c) => [c.id, false]));
  const result = call('apply', deckIn('Helvetica Neue Light'), JSON.stringify({ enabled: off }), names);
  assert.deepEqual(pagesOf(result), [ITEMS]);
  assert.deepEqual(result.commentedSlides, []);
});

test('text sizes set in a list style are read, so text is measured at its real size', () => {
  const files = unzipSync(Buffer.from(deckIn('Arial'), 'base64'));
  const slide = 'ppt/slides/slide5.xml';
  // The size comes only from the box's own list style, as layouts set it too.
  files[slide] = strToU8(strFromU8(files[slide]).replaceAll(' sz="2500"', '')
    .replace(/(name="Headers"[\s\S]*?)<a:lstStyle\/>/, '$1<a:lstStyle><a:lvl1pPr><a:defRPr sz="1300"/></a:lvl1pPr></a:lstStyle>'));
  const { items } = call('analyse', Buffer.from(zipSync(files)).toString('base64'), '{}');
  assert.match(items.find((i) => i.checkId === 'larger-text' && i.slide === 5).detail, /Smallest body text is 13 pt/);
});

/** Slide 5 with the list as a placeholder and, beside it, `other` items in a plain text box. */
function deckWithColumns(other, { top = 1562100 } = {}) {
  const files = unzipSync(Buffer.from(deckIn('Arial'), 'base64'));
  const slide = 'ppt/slides/slide5.xml';
  const xml = strFromU8(files[slide]);
  const paragraph = xml.match(/<a:p><a:pPr marL[\s\S]*?<\/a:p>/)[0];
  const box = `<p:sp><p:nvSpPr><p:cNvPr id="4" name="Beside"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="4408228" y="${top}"/><a:ext cx="3375545" cy="4686300"/></a:xfrm></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${other.map((t) => paragraph.replace('Headers', t)).join('')}</p:txBody></p:sp>`;
  files[slide] = strToU8(xml.replace('</p:spTree>', `${box}</p:spTree>`));
  return Buffer.from(zipSync(files)).toString('base64');
}
/** The line spacing of each written paragraph on original slide 5, by box. */
function spacingOf(result) {
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  const xml = strFromU8(files['ppt/slides/slide5.xml']);
  return Object.fromEntries(['Headers', 'Beside'].map((name) => {
    const shape = xml.split('<p:sp>').find((part) => part.includes(`name="${name}"`));
    return [name, [...new Set([...shape.matchAll(/<a:lnSpc><a:spcPct val="(\d+)"/g)].map(([, v]) => v))]];
  }));
}

test('lists side by side all give back 1.5 line spacing when one has no room for it', () => {
  const result = call('apply', deckWithColumns(['Menus', 'Tabs', 'Trees']), '{}', names);
  assert.deepEqual(spacingOf(result), { Headers: ['100000'], Beside: ['100000'] });
  assert.equal(result.slideParts[4], 1, 'the lists stay on one slide');
  assert.ok(result.commentedSlides.includes(5), 'a comment on the slide says why');
});

test('a list that is not level with the one that runs over keeps its own 1.5 line spacing', () => {
  const result = call('apply', deckWithColumns(['Menus', 'Tabs'], { top: 3000000 }), '{}', names);
  assert.deepEqual(spacingOf(result).Beside, ['150000']);
});
