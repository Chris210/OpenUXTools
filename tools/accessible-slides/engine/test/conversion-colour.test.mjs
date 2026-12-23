// SPDX-License-Identifier: GPL-3.0-or-later
// Colours and sizes measured the way PowerPoint draws them (bug hunt of
// 23 December 2026). Each test names the bug it guards against.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, box, deckFiles, edit, engine, onSlide, para, picture, rect, run, shapeXml, slideXml, unzip, wrapped, XFRM } from './deck.mjs';

const { call, apply } = engine();
const only = (...ids) => ({ enabled: Object.fromEntries(call('catalogue').checks.map((c) => [c.id, ids.includes(c.id)])) });
const analyse = (files) => call('analyse', b64(files), '{}').items;
const item = (items, id, slide) => items.find((i) => i.checkId === id && i.slide === slide);

test('the second column of a Two Content slide takes its size from the template’s body text, not its date', () => {
  // Bug: placeholder idx 2 on a slide was matched to idx 2 on the master,
  // which is the date (12 pt), whenever the layout set no size itself, as
  // PowerPoint's own templates since 2013 do not. 28 pt text was "enlarged" to 24.
  const files = deckFiles();
  edit(files, 'ppt/slideLayouts/slideLayout4.xml', (x) => x.replace(/<a:lstStyle>[\s\S]*?<\/a:lstStyle>/g, '<a:lstStyle/>'));
  edit(files, 'ppt/slides/_rels/slide5.xml.rels', (x) => x.replace(/slideLayout\d+\.xml/, 'slideLayout4.xml'));
  files['ppt/slides/slide5.xml'] = slideXml(box({ id: 2, name: 'Left', ph: '<p:ph sz="half" idx="1"/>', paras: para(run('Left text')) })
    + box({ id: 3, name: 'Right', ph: '<p:ph sz="half" idx="2"/>', paras: para(run('Right text')) }));
  assert.equal(item(analyse(files), 'larger-text', 5), undefined);
  const { slide } = apply(files, only('larger-text'), 5);
  assert.doesNotMatch(shapeXml(slide, 'Right'), / sz="\d/);
});

test('tints and shades of theme colours are worked out as PowerPoint does', () => {
  // Bug: tint and shade were mixed in sRGB, not linear light, so the 75% tint
  // of black many templates use (#898989, 3.5:1 on white) was read as #404040.
  const grey = '<a:solidFill><a:srgbClr val="000000"><a:tint val="75000"/></a:srgbClr></a:solidFill>';
  const files = onSlide(2, box({ id: 60, name: 'Tinted', y: 4500000, paras: para(run('Grey text', { sz: 1600, fill: grey })) }));
  assert.match(item(analyse(files), 'text-contrast', 2)?.detail ?? '', /Lowest ratio 3\.\d:1/);
  // 50% shade of Office blue is #2F528F, which has enough contrast on white
  // but not as text on black.
  const shade = '<a:solidFill><a:srgbClr val="4472C4"><a:shade val="50000"/></a:srgbClr></a:solidFill>';
  const dark = onSlide(2, rect({ id: 59, name: 'Band', y: 4400000, cy: 1200000, fill: '000000' })
    + box({ id: 60, name: 'Shaded', y: 4500000, paras: para(run('Blue text', { sz: 1600, fill: shade })) }));
  assert.match(item(analyse(dark), 'text-contrast', 2)?.detail ?? '', /Lowest ratio 2\.7:1/);
});

test('highlighted text is measured against its highlight', () => {
  // Bug: black text on a yellow highlight over a dark band was measured
  // against the band and turned white, which cannot be read on yellow.
  const lit = '<a:solidFill><a:srgbClr val="000000"/></a:solidFill><a:highlight><a:srgbClr val="FFFF00"/></a:highlight>';
  const files = onSlide(2, rect({ id: 59, name: 'Band', y: 4400000, cy: 1200000, fill: '101010' })
    + box({ id: 60, name: 'Lit', y: 4500000, paras: para(run('Key point', { fill: lit })) }));
  const { slide } = apply(files, only('text-contrast'), 2);
  assert.match(shapeXml(slide, 'Lit'), /<a:srgbClr val="000000"\/>/);
});

test('a link’s new colour is one PowerPoint shows', () => {
  // Bug: PowerPoint draws links in the theme's link colour whatever colour
  // the text has, unless the link says to use the text's own colour. The
  // colour was changed without saying so, and the link looked as before.
  const link = '<a:hlinkClick r:id="rId3"/>';
  const files = onSlide(2, rect({ id: 59, name: 'Band', y: 4400000, cy: 1200000, fill: '101010' })
    + box({ id: 60, name: 'Link', y: 4500000, paras: para(run('Reading list', { fill: link })) }));
  const { slide } = apply(files, only('text-contrast'), 2);
  const link1 = shapeXml(slide, 'Link');
  assert.match(link1, /<a:srgbClr val="FFFFFF"\/>/);
  assert.match(link1, /<a:hlinkClick r:id="rId3"><a:extLst><a:ext uri="\{A12FA001-AC4F-418D-AE19-62706E023703\}"><ahyp:hlinkClr val="tx"[^>]*\/>/);
  // An explicit colour without that setting does not show, so the link colour is still what is measured.
  const painted = onSlide(2, rect({ id: 59, name: 'Band', y: 4400000, cy: 1200000, fill: '101010' })
    + box({ id: 60, name: 'Link', y: 4500000, paras: para(run('Reading list', { fill: `<a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>${link}` })) }));
  assert.ok(item(analyse(painted), 'text-contrast', 2));
  // Running again on the result finds nothing.
  const again = call('analyse', apply(files, only('text-contrast'), 2).base64, '{}').items;
  assert.equal(item(again, 'text-contrast', 2), undefined);
});

test('text over a picture or band that PowerPoint wrapped for compatibility is not measured against the slide', () => {
  // Bug: shapes inside mc:AlternateContent were not seen as being behind
  // text, and text inside one was thought to have nothing behind it.
  const white = run('White on a photo', { colour: 'FFFFFF' });
  const above = onSlide(2, wrapped(picture({ id: 59, name: 'Photo', y: 4400000, cy: 1500000 })) + box({ id: 60, name: 'Caption', y: 4500000, paras: para(white) }));
  assert.match(shapeXml(apply(above, only('text-contrast'), 2).slide, 'Caption'), /val="FFFFFF"/);
  const inside = onSlide(2, picture({ id: 59, name: 'Photo', y: 4400000, cy: 1500000 }) + wrapped(box({ id: 60, name: 'Caption', y: 4500000, paras: para(white) })));
  assert.match(shapeXml(apply(inside, only('text-contrast'), 2).slide, 'Caption'), /val="FFFFFF"/);
});

test('a turned shape counts where it is drawn', () => {
  // Bug: a shape turned by 90 degrees was placed where it was before turning,
  // so a dark band behind white text was missed and the text went dark.
  // Drawn at x 400000 to 8400000, y 4400000 to 5600000.
  const band = rect({ id: 59, name: 'Band', x: 3800000, y: 1000000, cx: 1200000, cy: 8000000, rot: 5400000, fill: '101010' });
  const files = onSlide(2, band + box({ id: 60, name: 'On band', x: 500000, y: 4500000, cx: 7000000, paras: para(run('White text', { colour: 'FFFFFF' })) }));
  assert.match(shapeXml(apply(files, only('text-contrast'), 2).slide, 'On band'), /val="FFFFFF"/);
  // Reading order: a turned shape is not moved in front of text it covers.
  const order = onSlide(2, rect({ id: 59, name: 'Band', x: 3800000, y: 1000000, cx: 1200000, cy: 8000000, rot: 5400000, fill: '101010' })
    + box({ id: 60, name: 'On band', x: 500000, y: 900000, cx: 1500000, cy: 4500000, paras: para(run('White text', { colour: 'FFFFFF' })) }));
  const { slide } = apply(order, only('reading-order'), 2);
  assert.ok(slide.indexOf('name="Band"') < slide.indexOf('name="On band"'));
});

test('a line drawn on a dark band is measured against the band', () => {
  // Bug: every line was measured against the slide background, so a white
  // line on a dark band was turned dark and disappeared.
  const line = `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="60" name="Rule"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${XFRM(600000, 5000000, 6000000, 0)}<a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="25400"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></p:spPr></p:cxnSp>`;
  const on = onSlide(2, rect({ id: 59, name: 'Band', y: 4400000, cy: 1200000, fill: '101010' }) + line);
  assert.match(shapeXml(apply(on, only('non-text-contrast'), 2).slide, 'Rule', 'cxnSp'), /val="FFFFFF"/);
  // Beside the band it is still fixed, and a dark line on the band becomes light.
  const off = onSlide(2, line);
  assert.doesNotMatch(shapeXml(apply(off, only('non-text-contrast'), 2).slide, 'Rule', 'cxnSp'), /val="FFFFFF"/);
  const faint = onSlide(2, rect({ id: 59, name: 'Band', y: 4400000, cy: 1200000, fill: '101010' }) + line.replace('FFFFFF', '202020'));
  assert.match(shapeXml(apply(faint, only('non-text-contrast'), 2).slide, 'Rule', 'cxnSp'), /val="FFFFFF"/);
});
