// SPDX-License-Identifier: GPL-3.0-or-later
// Contrast on gradients, pictures and table styles; merged cells, gaps in header rows and section names.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8 } from 'fflate';
import { XFRM, b64, box, deckFiles, edit, engine, para, part, picture, rect, run, shapeXml, slideXml } from './deck.mjs';

const { call, apply } = engine();
const deck = (shapes) => { const files = deckFiles(); files['ppt/slides/slide1.xml'] = slideXml(shapes); return files; };
const only = (...ids) => ({ enabled: Object.fromEntries(call('catalogue').checks.map((c) => [c.id, ids.includes(c.id)])) });
const item = (result, id) => result.items.find((i) => i.id === id);
const contrastOnly = only('text-contrast');

const gradient = (from, to, ang = 0) => `<a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="${from}"/></a:gs><a:gs pos="100000"><a:srgbClr val="${to}"/></a:gs></a:gsLst><a:lin ang="${ang}" scaled="0"/></a:gradFill>`;
const panel = (fill, y = 1000000) => rect({ id: 8, name: 'Panel', y, cy: 3000000, fill: 'FFFFFF' }).replace(/<a:solidFill>.*?<\/a:solidFill>/, fill);
const words = (colour, extra = {}) => box({ id: 9, name: 'Words', y: 1500000, cy: 900000, paras: para(run('Words to read', { sz: 2000, colour })), ...extra });

test('a gradient passes when its lowest contrast does, and fails when its highest does', () => {
  assert.equal(item(apply(deck(panel(gradient('000000', '333333')) + words('FFFFFF')), contrastOnly).result, 'text-contrast:1'), undefined);
  const { result, slide } = apply(deck(panel(gradient('FFFFFF', 'DDDDDD')) + words('CCCCCC')), contrastOnly);
  assert.deepEqual([item(result, 'text-contrast:1').status, item(result, 'text-contrast:1').severity], ['fixed', 'fail']);
  assert.match(shapeXml(slide, 'Words'), /val="1D1F23"/);
});

test('a gradient no text colour suits is listed with its range, and a panel is put behind the words only when chosen', () => {
  const files = deck(panel(gradient('333333', '999999')) + words('', { x: 0, cx: 12192000, paras: para(run('A long line of words '.repeat(12), { sz: 1600, colour: '666666' })) }));
  const { result, slide } = apply(files, contrastOnly);
  const found = item(result, 'text-contrast:1');
  assert.deepEqual([found.status, found.offer, found.severity], ['needs-review', 'panel', 'fail']);
  assert.match(found.detail, /contrast is from 1\.0:1 to/);
  assert.doesNotMatch(shapeXml(slide, 'Words').split('<p:txBody>')[0], /solidFill/);
  const taken = apply(files, { ...contrastOnly, offers: ['text-contrast:1'] });
  assert.match(shapeXml(taken.slide, 'Words').split('<p:txBody>')[0], /<a:solidFill><a:srgbClr val="FFFFFF"\/>/);
  assert.deepEqual([item(taken.result, 'text-contrast:1').status, item(taken.result, 'text-contrast:1').offer], ['fixed', 'panel']);
  assert.equal(call('analyse', taken.base64, '{}').items.find((i) => i.id === 'text-contrast:1'), undefined);
});

test('only what is behind the words counts, not the rest of their box', () => {
  // Words at the left of a wide box, whose right half is over black.
  const half = rect({ id: 8, name: 'Half', x: 6096000, cx: 6096000, y: 1000000, cy: 3000000, fill: '000000' });
  const wide = { x: 0, cx: 12192000, paras: para(run('Short', { sz: 2000, colour: '000000' })) };
  assert.equal(item(apply(deck(half + words('', wide)), contrastOnly).result, 'text-contrast:1'), undefined);
  const right = { ...wide, paras: para(run('Short', { sz: 2000, colour: '000000' }), '<a:pPr algn="r"/>') };
  assert.match(shapeXml(apply(deck(half + words('', right)), contrastOnly).slide, 'Words'), /val="FFFFFF"/);
});

// --- Pictures ------------------------------------------------------------------

const photo = (colour, inside = '') => {
  const files = deck(picture({ id: 8, name: 'Photo', y: 0, cy: 6858000 }).replace('<a:blip/>', `<a:blip r:embed="rId77">${inside}</a:blip><a:stretch><a:fillRect/></a:stretch>`) + words(colour));
  files['ppt/media/photo.png'] = strToU8('not opened by the engine');
  return edit(files, 'ppt/slides/_rels/slide1.xml.rels', (x) => x.replace('</Relationships>', '<Relationship Id="rId77" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/photo.png"/></Relationships>'));
};
/** Two squares side by side: the words are over the left one. */
const colours = (left, right) => ({ 'ppt/media/photo.png': { width: 2, height: 1, rgba: Buffer.from([...left, 255, ...right, 255]).toString('base64') } });

test('contrast on a picture is measured from the colours sent, where the words are', () => {
  const files = photo('555555');
  assert.deepEqual(call('analyse', b64(files), '{}').backdrops, ['ppt/media/photo.png']);
  assert.match(item(apply(files, contrastOnly).result, 'text-contrast:1').detail, /not measured/);
  const { result, slide } = apply(files, { ...contrastOnly, pictureColours: colours([20, 20, 20], [250, 250, 250]) });
  assert.equal(item(result, 'text-contrast:1').status, 'fixed');
  assert.match(shapeXml(slide, 'Words'), /val="FFFFFF"/);
  assert.match(shapeXml(apply(photo('BBBBBB'), { ...contrastOnly, pictureColours: colours([250, 250, 250], [20, 20, 20]) }).slide, 'Words'), /val="1D1F23"/);
});

test('a recoloured picture is left to check by eye', () => {
  const files = photo('555555', '<a:duotone><a:prstClr val="black"/><a:prstClr val="white"/></a:duotone>');
  assert.match(item(apply(files, { ...contrastOnly, pictureColours: colours([20, 20, 20], [250, 250, 250]) }).result, 'text-contrast:1').detail, /not measured/);
});

// --- Tables ---------------------------------------------------------------------

const cell = (text, { colour = '', attrs = '' } = {}) => `<a:tc${attrs}><a:txBody><a:bodyPr/><a:lstStyle/><a:p>${text ? run(text, { sz: 1800, colour }) : ''}</a:p></a:txBody><a:tcPr/></a:tc>`;
const table = (rows, { flags = 'firstRow="1" bandRow="1"', style = '{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}' } = {}) =>
  deck(`<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="20" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm>${XFRM(500000, 1500000, 6000000, 1200000).slice(8, -9)}</p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr ${flags}><a:tableStyleId>${style}</a:tableStyleId></a:tblPr><a:tblGrid>${rows[0].map(() => '<a:gridCol w="2000000"/>').join('')}</a:tblGrid>${rows.map((r) => `<a:tr h="400000">${r.join('')}</a:tr>`).join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`);

test('cells take their colours from the table style, with PowerPoint’s default known when the file leaves it out', () => {
  // The header row is dark with white text and the bands are pale with dark text, so nothing needs changing.
  const fine = [[cell('Name'), cell('Score')], [cell('Ann'), cell('3')], [cell('Bo'), cell('4')]];
  assert.equal(item(apply(table(fine), contrastOnly).result, 'text-contrast:1'), undefined);
  // Pale text on a pale band is found and fixed.
  const { result, slide } = apply(table([fine[0], [cell('Ann', { colour: 'DDDDDD' }), cell('3')]]), contrastOnly);
  assert.deepEqual([item(result, 'text-contrast:1').count, item(result, 'text-contrast:1').status], [1, 'fixed']);
  assert.match(slide, /val="1D1F23"\/><\/a:solidFill><\/a:rPr><a:t>Ann/);
  // A style nobody can look up is still left to check.
  assert.match(item(apply(table(fine, { style: '{00000000-0000-0000-0000-000000000001}' }), contrastOnly).result, 'text-contrast:1').detail, /not measured/);
});

test('merged cells are listed, and a label over several rows is repeated only when chosen', () => {
  const files = table([[cell('Group'), cell('Name')], [cell('Red', { attrs: ' rowSpan="2"' }), cell('Ann')], [cell('', { attrs: ' vMerge="1"' }), cell('Bo')], [cell('All', { attrs: ' gridSpan="2"' }), cell('', { attrs: ' hMerge="1"' })]]);
  const { result, slide } = apply(files, only('merged-cells'));
  const found = item(result, 'merged-cells:1');
  assert.deepEqual([found.count, found.status, found.severity, found.offer], [2, 'flag', 'review', 'repeat']);
  assert.match(slide, /rowSpan="2"/);
  const taken = apply(files, { ...only('merged-cells'), offers: ['merged-cells:1'] });
  assert.equal(taken.slide.match(/<a:t>Red<\/a:t>/g).length, 2);
  assert.doesNotMatch(taken.slide, /rowSpan|vMerge/);
  assert.match(taken.slide, /gridSpan="2"/, 'a heading over several columns is left');
  assert.equal(item(taken.result, 'merged-cells:1').status, 'needs-review');
});

test('a gap in the first row can be filled, and then the row becomes the header row', () => {
  const files = table([[cell(''), cell('Score')], [cell('Ann'), cell('3')]], { flags: '' });
  const [gap] = call('analyse', b64(files), '{}').headings;
  assert.deepEqual(gap, { key: 's1:0:0', slide: 1, column: 1, values: ['Ann'], others: ['Score'] });
  assert.equal(item(apply(files, only('table-headers')).result, 'table-headers:1').status, 'flag');
  const { result, slide } = apply(files, { ...only('table-headers'), headings: { [gap.key]: ' Student ' } });
  assert.equal(item(result, 'table-headers:1').status, 'fixed');
  assert.match(slide, /firstRow="1"/);
  assert.match(slide, /sz="1800"[^>]*\/?>(<\/a:rPr>)?<a:t>Student</);
});

// --- Sections --------------------------------------------------------------------

test('sections with PowerPoint’s own name take the title of their first slide, and repeated names are listed', () => {
  const files = edit(deckFiles(), 'ppt/presentation.xml', (x) => {
    const ids = [...x.matchAll(/<p:sldId [^>]*?\bid="(\d+)"/g)].map(([, id]) => id);
    const section = (name, id, i) => `<p14:section name="${name}" id="{0000000${i}-0000-0000-0000-000000000000}"><p14:sldIdLst><p14:sldId id="${id}"/></p14:sldIdLst></p14:section>`;
    const list = `<p:ext uri="{521415D9-36F7-43E2-AB2F-B90AF26B5E84}"><p14:sectionLst xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main">${['Default Section', 'Results', 'results'].map((n, i) => section(n, ids[i], i)).join('')}</p14:sectionLst></p:ext>`;
    return x.includes('<p:extLst>') ? x.replace('<p:extLst>', `<p:extLst>${list}`) : x.replace('</p:presentation>', `<p:extLst>${list}</p:extLst></p:presentation>`);
  });
  files['ppt/slides/slide1.xml'] = slideXml(box({ id: 2, name: 'Title', ph: '<p:ph type="title"/>', paras: para(run('Why it matters')) }));
  const { result, files: out } = apply(files, only('section-names'));
  assert.match(part(out, 'ppt/presentation.xml'), /name="Why it matters"/);
  const found = item(result, 'section-names:0');
  assert.deepEqual([found.count, found.changed, found.status], [2, 1, 'needs-review']);
  assert.match(apply(files, { ...only('section-names'), excluded: ['section-names:0'] }).files && part(apply(files, { ...only('section-names'), excluded: ['section-names:0'] }).files, 'ppt/presentation.xml'), /Default Section/);
});
