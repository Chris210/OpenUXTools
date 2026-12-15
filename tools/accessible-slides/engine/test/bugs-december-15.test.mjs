// SPDX-License-Identifier: GPL-3.0-or-later
// Regression tests for the bug hunt of 15 December 2026. Each test names the
// bug it guards against. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const { call } = loadEngine();
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '15 December 2026' });
const b64 = (files) => Buffer.from(zipSync(files)).toString('base64');
const unzip = (base64) => unzipSync(Buffer.from(base64, 'base64'));
const text = (files, name) => strFromU8(files[name]);
const deckFiles = () => unzipSync(fixture('problem-deck.pptx'));
const addShapes = (files, slide, xml) => {
  const name = `ppt/slides/slide${slide}.xml`;
  files[name] = strToU8(text(files, name).replace('</p:spTree>', `${xml}</p:spTree>`));
};
const xfrm = (x, y, cx, cy) => `<a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`;
const picture = (id, name, y) =>
  `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip/></p:blipFill>` +
  `<p:spPr>${xfrm(400000, y, 2000000, 1000000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
const box = (id, x, y) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Box ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(x, y, 100000, 100000)}` +
  `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="333333"/></a:solidFill></p:spPr></p:sp>`;

// --- Alt text on the right image -----------------------------------------------------

test('alt text goes on the image it was written for when two images share a shape id', () => {
  // Bug: image keys (s2:70, s2:70.2) were worked out again after the reading
  // order check had reordered the shapes, so alt text written for one image
  // was saved on the other. Copied slides often repeat shape ids.
  const files = deckFiles();
  // The lower picture comes first in the file, so reading order moves it after the upper one.
  addShapes(files, 2, picture(70, 'Lower picture', 5000000) + picture(70, 'Upper picture', 1200000));
  const deck = b64(files);
  const images = call('analyse', deck, '{}').images.filter((i) => i.name.endsWith(' picture'));
  assert.equal(images.length, 2);
  const altText = Object.fromEntries(images.map((i) => [i.key, { text: `Alt text for the ${i.name.toLowerCase()}`, decorative: false, reviewed: true }]));
  const result = call('apply', deck, JSON.stringify({ altText }), names);
  const slide = text(unzip(result.fileBase64), 'ppt/slides/slide2.xml');
  assert.match(slide, /name="Lower picture" descr="Alt text for the lower picture"/);
  assert.match(slide, /name="Upper picture" descr="Alt text for the upper picture"/);
  // The upper picture is now read first, so the reorder really happened.
  assert.ok(slide.indexOf('Upper picture') < slide.indexOf('Lower picture'));
});

// --- Reading order on very busy slides ---------------------------------------------

test('reading order stays quick on a slide with thousands of shapes', () => {
  // Bug: the reading order check compared every shape with every other shape
  // once per shape placed (cubic time), so a slide with a few thousand shapes
  // (an ungrouped diagram, for example) took minutes or seemed to hang.
  const files = deckFiles();
  let shapes = '';
  // 2000 small boxes in rows, bottom row first in the file, so all are reordered.
  for (let i = 0; i < 2000; i++) shapes += box(1000 + i, 200000 * (i % 50), 400000 * (39 - Math.floor(i / 50)));
  addShapes(files, 2, shapes);
  const started = Date.now();
  const result = call('apply', b64(files), JSON.stringify({ enabled: { 'reading-order': true } }), names);
  const seconds = (Date.now() - started) / 1000;
  assert.ok(seconds < 10, `took ${seconds} s`);
  // The top row now comes first, in order from left to right.
  const slide = text(unzip(result.fileBase64), 'ppt/slides/slide2.xml');
  const order = [...slide.matchAll(/name="Box (\d+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(order.slice(0, 3), [2950, 2951, 2952]);
  assert.equal(order.length, 2000);
});

test('reading order still never moves a shape in front of one it overlaps', () => {
  // Guards the rewrite above: overlapping shapes keep their stacking order.
  const files = deckFiles();
  // A banner first, then a caption on top of it but higher up on the slide.
  const banner = `<p:sp><p:nvSpPr><p:cNvPr id="90" name="Banner"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(0, 3000000, 9000000, 3000000)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="DDDDDD"/></a:solidFill></p:spPr></p:sp>`;
  const caption = `<p:sp><p:nvSpPr><p:cNvPr id="91" name="Caption"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(100000, 2900000, 3000000, 500000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB"/><a:t>On the banner</a:t></a:r></a:p></p:txBody></p:sp>`;
  addShapes(files, 2, banner + caption);
  const result = call('apply', b64(files), JSON.stringify({ enabled: { 'reading-order': true } }), names);
  const slide = text(unzip(result.fileBase64), 'ppt/slides/slide2.xml');
  assert.ok(slide.indexOf('name="Banner"') < slide.indexOf('name="Caption"'));
});

// --- Report ------------------------------------------------------------------------

test('the report names the slide that was added at the start', () => {
  // Bug: the report always said slide 1 was a "Slides to review" slide, even
  // when the slide added was the "In this presentation" overview slide.
  const files = deckFiles();
  const pres = text(files, 'ppt/presentation.xml');
  const ids = [...pres.matchAll(/<p:sldId id="(\d+)"/g)].map((m) => m[1]);
  const ext = `<p:ext uri="{521415D9-36F7-43E2-AB2F-B90AF26B5E84}"><p14:sectionLst xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main">` +
    `<p14:section name="Introduction" id="{11111111-1111-1111-1111-111111111111}"><p14:sldIdLst>${ids.slice(0, 2).map((id) => `<p14:sldId id="${id}"/>`).join('')}</p14:sldIdLst></p14:section>` +
    `<p14:section name="Findings" id="{22222222-2222-2222-2222-222222222222}"><p14:sldIdLst>${ids.slice(2).map((id) => `<p14:sldId id="${id}"/>`).join('')}</p14:sldIdLst></p14:section>` +
    `</p14:sectionLst></p:ext>`;
  files['ppt/presentation.xml'] = strToU8(pres.includes('<p:extLst>') ? pres.replace('<p:extLst>', `<p:extLst>${ext}`) : pres.replace('</p:presentation>', `<p:extLst>${ext}</p:extLst></p:presentation>`));
  // Only the overview slide: nothing that could add a review slide.
  const enabled = { 'overview-slide': true, 'larger-text': false, 'line-spacing': false };
  const result = call('apply', b64(files), JSON.stringify({ enabled }), names);
  assert.equal(result.slidesAddedAtStart, 1);
  assert.equal(result.commentedSlides.length, 0);
  assert.match(result.reportHtml, /Slide 1 of the copy is an “In this presentation” overview slide added by EverySlide\./);
  assert.doesNotMatch(result.reportHtml, /Slides to review/);
});

// --- One-slide preview copies ---------------------------------------------------------

test('a preview of slide N shows the same slide the checks call slide N when a listed slide is missing', () => {
  // Bug: the engine skips a slide that is listed but whose file is missing
  // (as PowerPoint does), but the one-slide preview counted it, so the
  // preview showed the slide after the one asked for, and the last slide
  // could not be previewed at all.
  const files = deckFiles();
  const pres = text(files, 'ppt/presentation.xml');
  files['ppt/presentation.xml'] = strToU8(pres.replace('<p:sldIdLst>', '<p:sldIdLst><p:sldId id="900" r:id="rId900"/>'));
  files['ppt/_rels/presentation.xml.rels'] = strToU8(text(files, 'ppt/_rels/presentation.xml.rels').replace('</Relationships>',
    '<Relationship Id="rId900" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/missing.xml"/></Relationships>'));
  const deck = b64(files);
  const analysis = call('analyse', deck, '{}');
  assert.equal(analysis.slideCount, 5);
  for (let n = 1; n <= analysis.slideCount; n++) {
    const copy = unzip(call('slide', deck, n));
    const listed = [...text(copy, 'ppt/presentation.xml').matchAll(/<p:sldId [^>]*r:id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(listed.length, 1, `slide ${n}`);
    const target = new RegExp(`Id="${listed[0]}"[^>]*Target="([^"]+)"`).exec(text(copy, 'ppt/_rels/presentation.xml.rels'))?.[1]
      ?? new RegExp(`Target="([^"]+)"[^>]*Id="${listed[0]}"`).exec(text(copy, 'ppt/_rels/presentation.xml.rels'))?.[1];
    assert.equal(target, `slides/slide${n}.xml`, `slide ${n}`);
  }
});

test('a one-slide preview copy has no links to slides it left out', () => {
  // Bug: a hyperlink from the previewed slide to another slide kept its
  // relationship, which then pointed at a part that was not in the copy.
  const files = deckFiles();
  const link = `<p:sp><p:nvSpPr><p:cNvPr id="95" name="Link"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(400000, 5600000, 4000000, 500000)}</p:spPr>` +
    `<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB"><a:hlinkClick r:id="rId90" action="ppaction://hlinksldjump"/></a:rPr><a:t>Go to the results</a:t></a:r></a:p></p:txBody></p:sp>`;
  addShapes(files, 2, link);
  files['ppt/slides/_rels/slide2.xml.rels'] = strToU8(text(files, 'ppt/slides/_rels/slide2.xml.rels').replace('</Relationships>',
    '<Relationship Id="rId90" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slide4.xml"/></Relationships>'));
  const copy = unzip(call('slide', b64(files), 2));
  assert.ok(!copy['ppt/slides/slide4.xml'], 'the other slide is left out');
  assert.doesNotMatch(text(copy, 'ppt/slides/_rels/slide2.xml.rels'), /slide4\.xml/);
  const slide = text(copy, 'ppt/slides/slide2.xml');
  assert.doesNotMatch(slide, /r:id="rId90"/);
  assert.match(slide, /Go to the results/);
  // The full deck keeps the link.
  const full = call('apply', b64(files), '{}', names);
  assert.match(text(unzip(full.fileBase64), 'ppt/slides/_rels/slide2.xml.rels'), /slide4\.xml/);
});
