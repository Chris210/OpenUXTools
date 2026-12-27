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
  test(`a list in ${font} that no longer fits moves its last two bullets to a new slide, so neither is alone`, () => {
    const pages = pagesOf(call('apply', deckIn(font), '{}', names));
    assert.deepEqual(pages, [ITEMS.slice(0, 4), ITEMS.slice(4)]);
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

/** Slide 5 where paragraphs name `own` as their default size, the list style gives 30 pt and the runs name none. */
function deckWithTwoSizes(own, bodyPr = '<a:bodyPr/>') {
  const files = unzipSync(Buffer.from(deckIn('Arial'), 'base64'));
  const slide = 'ppt/slides/slide5.xml';
  files[slide] = strToU8(strFromU8(files[slide]).replaceAll(' sz="2500"', '').replaceAll('</a:spcAft></a:pPr>', `</a:spcAft><a:defRPr sz="${own}"/></a:pPr>`)
    .replace(/(name="Headers"[\s\S]*?)<a:bodyPr\/><a:lstStyle\/>/, `$1${bodyPr}<a:lstStyle><a:lvl1pPr><a:defRPr sz="3000"/></a:lvl1pPr></a:lstStyle>`));
  return Buffer.from(zipSync(files)).toString('base64');
}
/** The sizes written on the runs of the list, on every slide it became. */
function sizesOf(result) {
  const files = unzipSync(Buffer.from(result.fileBase64, 'base64'));
  return new Set(Object.keys(files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).flatMap((n) =>
    [...strFromU8(files[n]).matchAll(/<a:r>(?:(?!<\/a:r>)[\s\S])*<a:t>([^<]*)<\/a:t><\/a:r>/g)].filter(([, t]) => ITEMS.includes(t)).map(([r]) => r.match(/ sz="(\d+)"/)?.[1])));
}

// PowerPoint may ignore a paragraph's own default size, and draw the template's.
// Slide 42 of the User Interface Design lecture went from 50 pt to 48 pt (27 December 2026).
test('larger text is never set below the size the template gives', () => {
  const only = JSON.stringify({ enabled: { 'line-spacing': false } });
  assert.deepEqual([...sizesOf(call('apply', deckWithTwoSizes(2000), only, names))], ['3000']);
});

test('text that PowerPoint shrinks to fit is written out at the template size, scaled', () => {
  const off = Object.fromEntries(call('catalogue').checks.map((c) => [c.id, false]));
  const deck = deckWithTwoSizes(2000, '<a:bodyPr><a:normAutofit fontScale="90000"/></a:bodyPr>');
  assert.deepEqual([...sizesOf(call('apply', deck, JSON.stringify({ enabled: off }), names))], ['2700']);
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

/**
 * Lists side by side in a 25 pt font narrower than the new one, placed
 * as on Chris's slide 5 at half the scale. `extra` goes in every box's
 * properties and `algn` is every paragraph's alignment.
 */
function deckWithRow({ lists, top = 1562100, before = 2950, algn = 'l', extra = '', shapes = '' }) {
  const files = unzipSync(fixture('problem-deck.pptx'));
  const slide = 'ppt/slides/slide5.xml';
  const xml = strFromU8(unzipSync(Buffer.from(deckIn('Arial'), 'base64'))[slide]);
  const start = xml.indexOf('<p:sp><p:nvSpPr><p:cNvPr id="3"');
  const boxes = lists.map((items, i) => `<p:sp><p:nvSpPr><p:cNvPr id="${10 + i}" name="List ${i + 1}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${533400 + i * 3874828}" y="${top}"/><a:ext cx="3375545" cy="4686300"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${extra}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>`
    + items.map((t) => `<a:p><a:pPr marL="317500" indent="-317500" algn="${algn}"><a:lnSpc><a:spcPct val="150000"/></a:lnSpc><a:spcBef><a:spcPts val="${before}"/></a:spcBef></a:pPr><a:r><a:rPr lang="en-GB" sz="2500"><a:latin typeface="Helvetica Neue Light"/></a:rPr><a:t>${t}</a:t></a:r></a:p>`).join('')
    + '</p:txBody></p:sp>').join('');
  files[slide] = strToU8(`${xml.slice(0, start)}${shapes}${boxes}${xml.slice(xml.indexOf('</p:spTree>'))}`);
  return Buffer.from(zipSync(files)).toString('base64');
}
/** Width in EMU and spaces before paragraphs of each list on original slide 5. */
function rowOf(result) {
  const xml = strFromU8(unzipSync(Buffer.from(result.fileBase64, 'base64'))['ppt/slides/slide5.xml']);
  return xml.split('<p:sp>').filter((part) => part.includes('name="List ')).map((part) => ({
    width: Number(part.match(/<a:ext cx="(\d+)"/)[1]),
    spaces: [...part.matchAll(/<a:spcBef><a:spcPts val="(\d+)"/g)].map(([, v]) => Number(v)),
  }));
}
const SHORT = ['Menus', 'Tabs', 'Trees'];
const LONG = ['Headers', 'Secondary Navigation', 'Search'];
const WIDTH = 3375545;
const GAP = 3874828 - WIDTH;

test('a list item that may wrap in the new font gets room from the gap beside its list', () => {
  const [first, second] = rowOf(call('apply', deckWithRow({ lists: [LONG, SHORT] }), '{}', names));
  assert.ok(first.width > WIDTH, 'the list with the long item is wider');
  assert.ok(first.width <= WIDTH + GAP / 2 + 1, 'at least half the gap stays empty');
  assert.equal(second.width, WIDTH, 'a list with room to spare is left alone');
});

test('a list is not widened where that would show, or past the panel it sits on', () => {
  const widthWith = (options) => rowOf(call('apply', deckWithRow({ lists: [LONG, SHORT], ...options }), '{}', names))[0].width;
  assert.equal(widthWith({ extra: '<a:solidFill><a:srgbClr val="EEEEEE"/></a:solidFill>' }), WIDTH, 'filled box');
  assert.equal(widthWith({ extra: '<a:ln w="12700"><a:solidFill><a:srgbClr val="333333"/></a:solidFill></a:ln>' }), WIDTH, 'outlined box');
  assert.equal(widthWith({ algn: 'ctr' }), WIDTH, 'centred text would move');
  const panel = `<p:sp><p:nvSpPr><p:cNvPr id="30" name="Panel"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="533400" y="1562100"/><a:ext cx="${WIDTH}" cy="4686300"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></p:spPr></p:sp>`;
  assert.equal(widthWith({ shapes: panel }), WIDTH, 'list on a panel of its own width');
});

test('lists side by side that a taller font brings close to the bottom keep their steps, all alike', () => {
  const lists = [SHORT, ['Galleries', 'Forms', 'Tabs', 'Lights']];
  // Single-spaced text needs 1.5 spacing, so that check is off here: only the font changes.
  const off = JSON.stringify({ enabled: { 'line-spacing': false } });
  const low = rowOf(call('apply', deckWithRow({ lists, top: 3480000 }), off, names));
  for (const { spaces } of low) assert.deepEqual([...new Set(spaces.slice(1))], [spaces[1]]);
  assert.equal(low[0].spaces[1], low[1].spaces[1]);
  assert.ok(low[0].spaces[1] < 2950 && low[0].spaces[1] >= 1475);
  const high = rowOf(call('apply', deckWithRow({ lists }), off, names));
  for (const { spaces } of high) assert.deepEqual([...new Set(spaces)], [2950]);
});
