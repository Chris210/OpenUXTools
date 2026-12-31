// SPDX-License-Identifier: GPL-3.0-or-later
// Regression tests for the bug hunt of 10 December 2026. Each test names the
// bug it guards against. Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { fixture, loadEngine } from './harness.mjs';

const { call } = loadEngine();
const names = JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '10 December 2026' });
const SLIDE_HEIGHT = 6858000;
const xfrm = (x, y, cx, cy, rot) => `<a:xfrm${rot ? ` rot="${rot}"` : ''}><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`;
const b64 = (files) => Buffer.from(zipSync(files)).toString('base64');
const unzip = (base64) => unzipSync(Buffer.from(base64, 'base64'));
const text = (files, name) => strFromU8(files[name]);

/** The test deck's files, with extra shapes added to the top of one slide. */
function filesWith(slide, shapesXml) {
  const files = unzipSync(fixture('problem-deck.pptx'));
  const name = `ppt/slides/slide${slide}.xml`;
  files[name] = strToU8(strFromU8(files[name]).replace('</p:spTree>', `${shapesXml}</p:spTree>`));
  return files;
}
const deckWith = (slide, shapesXml) => b64(filesWith(slide, shapesXml));

const textBox = ({ id, name, x = 400000, y = 1500000, cx = 8000000, cy = 900000, rot, vert, run }) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(x, y, cx, cy, rot)}</p:spPr>` +
  `<p:txBody><a:bodyPr${vert ? ` vert="${vert}"` : ''}/><a:lstStyle/><a:p>${run}</a:p></p:txBody></p:sp>`;
const run = (t, { sz = 2800, colour, font, alpha } = {}) =>
  `<a:r><a:rPr lang="en-GB" sz="${sz}">${colour ? `<a:solidFill><a:srgbClr val="${colour}">${alpha ? `<a:alpha val="${alpha}"/>` : ''}</a:srgbClr></a:solidFill>` : ''}${font ? `<a:latin typeface="${font}"/>` : ''}</a:rPr><a:t>${t}</a:t></a:r>`;
const rect = ({ id, name, x, y, cx, cy, fill, alpha }) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(x, y, cx, cy)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${fill}">${alpha ? `<a:alpha val="${alpha}"/>` : ''}</a:srgbClr></a:solidFill></p:spPr></p:sp>`;
const shapeXml = (slideXml, name) => {
  const start = slideXml.indexOf(`name="${name}"`);
  return slideXml.slice(start, slideXml.indexOf('</p:sp>', start));
};

// --- Slide numbers -----------------------------------------------------------

test('slide numbers are not added to slides that already show one', () => {
  // Bug: the check ignored slide-number placeholders and fields, so slides
  // that already had a number got a second one.
  const placeholder = `<p:sp><p:nvSpPr><p:cNvPr id="80" name="Slide Number Placeholder 79"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldNum" sz="quarter" idx="12"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="en-GB"/><a:t>2</a:t></a:fld><a:endParaRPr lang="en-GB"/></a:p></p:txBody></p:sp>`;
  const field = textBox({ id: 81, name: 'Page', run: `<a:r><a:rPr lang="en-GB"/><a:t>Page </a:t></a:r><a:fld id="{C6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="en-GB"/><a:t>3</a:t></a:fld>` });
  const files = filesWith(2, placeholder);
  files['ppt/slides/slide3.xml'] = strToU8(text(files, 'ppt/slides/slide3.xml').replace('</p:spTree>', `${field}</p:spTree>`));
  const result = call('apply', b64(files), JSON.stringify({ enabled: { 'slide-numbers': true } }), names);
  const out = unzip(result.fileBase64);
  for (const n of [2, 3]) assert.doesNotMatch(text(out, `ppt/slides/slide${n}.xml`), /Slide number \(Accessible Slides\)/, `slide ${n}`);
  assert.ok(!result.items.some((i) => i.id === 'slide-numbers:2' || i.id === 'slide-numbers:3'));
  // Slides without one still get a number.
  assert.match(text(out, 'ppt/slides/slide1.xml'), /<a:t>Slide 1 of 5<\/a:t>/);
});

// --- Running twice ------------------------------------------------------------

test('running the engine on its own output adds no second review slide and no duplicate comments', () => {
  // Bug: a second run commented the same text again and added another
  // "Slides to review" slide.
  const caption = `<p:sp><p:nvSpPr><p:cNvPr id="92" name="Caption"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="7"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(400000, SLIDE_HEIGHT - 400000, 4000000, 400000)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="1200"/><a:t>Source: survey, 2026</a:t></a:r></a:p></p:txBody></p:sp>`;
  const first = call('apply', deckWith(5, caption), '{}', names);
  assert.equal(first.slidesAddedAtStart, 1);
  const second = call('apply', first.fileBase64, '{}', names);
  assert.equal(second.slidesAddedAtStart, 0, 'the existing review slide is reused');
  assert.equal(call('analyse', second.fileBase64, '{}').slideCount, 6);
  const out = unzip(second.fileBase64);
  const comments = Object.keys(out).filter((k) => /^ppt\/comments\/comment\d+\.xml$/.test(k)).map((k) => (text(out, k).match(/<p:cm /g) ?? []).length);
  assert.deepEqual(comments, [1], 'one comment, not two');
  assert.equal(second.items.filter((i) => i.status === 'fixed' || i.status === 'needs-review').filter((i) => i.checkId !== 'alt-text').length, 0, 'nothing else changes');
});

test('images with no alt text and no answer are listed, not counted as changed', () => {
  // Bug: alt-text was marked as changed ("needs review") even when no alt
  // text was written, which inflated the change count in Automatic mode.
  const result = call('apply', fixture('problem-deck.pptx').toString('base64'), '{}', names);
  const item = result.items.find((i) => i.id === 'alt-text:2');
  assert.equal(item.status, 'flag');
  assert.match(item.detail, /0 have alt text now/);
});

// --- Contrast: what is really behind the text -----------------------------------

test('text on a see-through shape is measured against what shows through it', () => {
  // Bug: alpha was ignored, so a 20% white overlay counted as solid white
  // and white text on it was turned dark.
  const overlay = rect({ id: 70, name: 'Overlay', x: 0, y: 1000000, cx: 12191695, cy: 2000000, fill: 'FFFFFF', alpha: '20000' });
  const words = textBox({ id: 71, name: 'Words on overlay', y: 1200000, run: run('White words', { colour: 'FFFFFF' }) });
  const result = call('apply', deckWith(5, overlay + words), '{}', names);
  // White on 20% white over a pale slide cannot be read, whatever the overlay's own colour.
  assert.match(shapeXml(text(unzip(result.fileBase64), 'ppt/slides/slide5.xml'), 'Words on overlay'), /val="1D1F23"/);
  const band = rect({ id: 72, name: 'Band', x: 0, y: 1000000, cx: 12191695, cy: 2000000, fill: '111111' });
  const dark = call('apply', deckWith(5, band + overlay + words), '{}', names);
  assert.match(shapeXml(text(unzip(dark.fileBase64), 'ppt/slides/slide5.xml'), 'Words on overlay'), /val="FFFFFF"/);
  assert.equal(dark.items.find((i) => i.id === 'text-contrast:5'), undefined);
});

test('see-through text is measured as it looks, blended with the background', () => {
  // Bug: alpha was ignored, so 30% black text on white counted as black and
  // passed, although it looks pale grey.
  const words = textBox({ id: 72, name: 'Faint words', y: 6100000, cy: 600000, run: run('Faint', { colour: '000000', alpha: '30000' }) });
  const files = filesWith(3, words);
  const result = call('apply', b64(files), '{}', names);
  assert.ok(result.items.some((i) => i.id === 'text-contrast:3'), 'reported');
  assert.doesNotMatch(shapeXml(text(unzip(result.fileBase64), 'ppt/slides/slide3.xml'), 'Faint words'), /<a:alpha/, 'fixed with a solid colour');
});

test('text that is only partly over a coloured band is left alone', () => {
  // Bug: a band under a quarter or more of the box decided the colour, so
  // dark text half on a black band and half on white was turned white.
  const band = rect({ id: 73, name: 'Half band', x: 0, y: 2000000, cx: 12191695, cy: 500000, fill: '000000' });
  const words = textBox({ id: 74, name: 'Straddling text', y: 1500000, cy: 1000000, run: run('Dark words', { colour: '1D1F23' }) });
  const result = call('apply', deckWith(5, band + words), '{}', names);
  assert.match(shapeXml(text(unzip(result.fileBase64), 'ppt/slides/slide5.xml'), 'Straddling text'), /val="1D1F23"/);
});

test('dark text in a dark table cell becomes light, measured against the cell', () => {
  // Known bug 1, second half: text that inherits a dark colour in a cell
  // with a dark fill of its own is fixed against the cell, not the slide.
  const cell = (t) => `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="2400"/><a:t>${t}</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="1F3864"/></a:solidFill></a:tcPr></a:tc>`;
  const table = `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="75" name="Dark table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="400000" y="1800000"/><a:ext cx="6000000" cy="600000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1"/><a:tblGrid><a:gridCol w="3000000"/><a:gridCol w="3000000"/></a:tblGrid><a:tr h="600000">${cell('Name')}${cell('Score')}</a:tr></a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  const result = call('apply', deckWith(5, table), '{}', names);
  const xml = text(unzip(result.fileBase64), 'ppt/slides/slide5.xml');
  const frame = xml.slice(xml.indexOf('Dark table'), xml.indexOf('</p:graphicFrame>', xml.indexOf('Dark table')));
  assert.equal((frame.match(/<a:rPr[^>]*><a:solidFill><a:srgbClr val="FFFFFF"\/>/g) ?? []).length, 2);
});

// --- Fonts -------------------------------------------------------------------------

test('icon and symbol fonts are never replaced', () => {
  // Bug: icon fonts such as Segoe MDL2 Assets and Font Awesome were replaced,
  // which turns their icons into empty boxes or wrong letters.
  const icons = textBox({ id: 76, name: 'Icons', run: run('', { font: 'Segoe MDL2 Assets' }) + run('', { font: 'Font Awesome 6 Brands' }) + run('', { font: 'Material Symbols Outlined' }) + run('Words', { font: 'Times New Roman' }) });
  const result = call('apply', deckWith(5, icons), '{}', names);
  const shape = shapeXml(text(unzip(result.fileBase64), 'ppt/slides/slide5.xml'), 'Icons');
  for (const face of ['Segoe MDL2 Assets', 'Font Awesome 6 Brands', 'Material Symbols Outlined']) assert.match(shape, new RegExp(`typeface="${face}"`));
  assert.doesNotMatch(shape, /Times New Roman/);
});

// --- Room for text ------------------------------------------------------------------

test('rotated and vertical text is reported but not enlarged', () => {
  // Bug: the room check measures upright boxes, so rotated or vertical text
  // could be enlarged past the edge of the slide.
  const rotated = textBox({ id: 77, name: 'Rotated label', rot: '5400000', run: run('Side label', { sz: 1200 }) });
  const vertical = textBox({ id: 78, name: 'Vertical label', y: 3000000, vert: 'vert270', run: run('Up the side', { sz: 1200 }) });
  const result = call('apply', deckWith(5, rotated + vertical), '{}', names);
  const xml = text(unzip(result.fileBase64), 'ppt/slides/slide5.xml');
  for (const name of ['Rotated label', 'Vertical label']) {
    assert.match(shapeXml(xml, name), /sz="1200"/, name);
    assert.doesNotMatch(shapeXml(xml, name), /<a:lnSpc>/, name);
  }
});

test('line breaks inside a paragraph count when checking that larger text fits', () => {
  // Bug: lines split with Shift+Return (a:br) were counted as one line, so
  // larger text could run off the bottom of the slide.
  const h = 3 * 20 * 1.2 * 12700 + 91440;
  const lines = `<a:r><a:rPr lang="en-GB" sz="2000"/><a:t>One</a:t></a:r><a:br><a:rPr lang="en-GB" sz="2000"/></a:br><a:r><a:rPr lang="en-GB" sz="2000"/><a:t>Two</a:t></a:r><a:br><a:rPr lang="en-GB" sz="2000"/></a:br><a:r><a:rPr lang="en-GB" sz="2000"/><a:t>Three</a:t></a:r>`;
  const box = `<p:sp><p:nvSpPr><p:cNvPr id="79" name="Broken lines"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(400000, SLIDE_HEIGHT - h, 6000000, h)}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p>${lines}</a:p></p:txBody></p:sp>`;
  const result = call('apply', deckWith(5, box), '{}', names);
  assert.deepEqual(result.commentedSlides, [5]);
  assert.match(shapeXml(text(unzip(result.fileBase64), 'ppt/slides/slide5.xml'), 'Broken lines'), /sz="2000"/);
});

// --- Packages ------------------------------------------------------------------------

test('pictures whose file names have spaces are found', () => {
  // Bug: relationship targets are URIs (a space is %20) but were used as
  // file names, so the picture could not be read for alt text suggestions.
  const files = unzipSync(fixture('problem-deck.pptx'));
  files['ppt/media/image 1.png'] = files['ppt/media/image1.png'];
  delete files['ppt/media/image1.png'];
  for (const name of Object.keys(files).filter((k) => k.endsWith('.rels'))) {
    files[name] = strToU8(text(files, name).replace(/media\/image1\.png/g, 'media/image%201.png'));
  }
  const input = b64(files);
  const image = call('analyse', input, '{}').images.find((i) => i.mediaPath?.includes('image 1'));
  assert.equal(image?.mediaPath, 'ppt/media/image 1.png');
  assert.ok(call('media', input, JSON.stringify([image.mediaPath]))[image.mediaPath]);
});

test('a deck saved as Strict Open XML gives a clear error instead of finding nothing', () => {
  const files = unzipSync(fixture('problem-deck.pptx'));
  files['ppt/presentation.xml'] = strToU8(text(files, 'ppt/presentation.xml').replace('http://schemas.openxmlformats.org/presentationml/2006/main', 'http://purl.oclc.org/ooxml/presentationml/main'));
  assert.throws(() => call('analyse', b64(files), '{}'), /not-pptx: .*Strict Open XML/);
});

test('a PowerPoint show (.ppsx) or template (.potx) is saved as an ordinary presentation', () => {
  const files = unzipSync(fixture('problem-deck.pptx'));
  const types = text(files, '[Content_Types].xml');
  files['[Content_Types].xml'] = strToU8(types.replace('presentationml.presentation.main+xml', 'presentationml.slideshow.main+xml'));
  const out = unzip(call('apply', b64(files), '{}', names).fileBase64);
  assert.match(text(out, '[Content_Types].xml'), /presentationml\.presentation\.main\+xml/);
  assert.doesNotMatch(text(out, '[Content_Types].xml'), /slideshow\.main/);
});

test('animations are kept, and listed, on a slide where they also play a video or sound', () => {
  // Bug: removing every animation removed the timing that starts the media,
  // so the video or sound no longer played in the slide show.
  const files = unzipSync(fixture('problem-deck.pptx'));
  const name = 'ppt/slides/slide1.xml';
  const timing = `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:video><p:cMediaNode vol="80000"><p:cTn id="2" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="2"/></p:tgtEl></p:cMediaNode></p:video></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
  let xml = text(files, name).replace(/<p:timing>.*?<\/p:timing>/s, '');
  xml = xml.replace('</p:clrMapOvr>', `</p:clrMapOvr>${timing}`);
  if (!xml.includes(timing)) xml = xml.replace('</p:sld>', `${timing}</p:sld>`);
  // Add one animation effect alongside the media node.
  xml = xml.replace('</p:video>', '</p:video><p:par><p:cTn id="3" presetClass="entr"><p:childTnLst><p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="4" dur="500"/><p:tgtEl><p:spTgt spid="2"/></p:tgtEl></p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par>');
  files[name] = strToU8(xml);
  const result = call('apply', b64(files), '{}', names);
  assert.match(text(unzip(result.fileBase64), name), /<p:video>/, 'the media timing is kept');
  assert.match(result.items.find((i) => i.id === 'reduce-motion:1').detail, /video or sound/);
});

test('two pictures that share a shape id each get their own alt text', () => {
  // Bug: alt text was keyed by shape id, and copied slides can repeat ids,
  // so the second picture never got its alt text.
  const files = unzipSync(fixture('problem-deck.pptx'));
  const name = 'ppt/slides/slide2.xml';
  const xml = text(files, name);
  const pic = xml.match(/<p:pic>.*?<\/p:pic>/s)[0];
  files[name] = strToU8(xml.replace('</p:spTree>', `${pic.replace(/name="[^"]*"/, 'name="Copy of picture"')}</p:spTree>`));
  const input = b64(files);
  const images = call('analyse', input, '{}').images.filter((i) => i.slide === 2);
  assert.equal(images.length, 2);
  assert.notEqual(images[0].key, images[1].key);
  const altText = Object.fromEntries(images.map((i, n) => [i.key, { text: `Picture ${n === 0 ? 'one' : 'two'} described`, decorative: false, reviewed: true }]));
  const after = call('analyse', call('apply', input, JSON.stringify({ altText }), names).fileBase64, '{}').images.filter((i) => i.slide === 2);
  assert.deepEqual(after.map((i) => i.altText).sort(), ['Picture one described', 'Picture two described']);
});

test('slide copies for the preview keep the deck\'s own first slide number', () => {
  const files = unzipSync(fixture('problem-deck.pptx'));
  files['ppt/presentation.xml'] = strToU8(text(files, 'ppt/presentation.xml').replace('<p:presentation ', '<p:presentation firstSlideNum="0" '));
  const third = unzip(call('slide', b64(files), 3));
  assert.match(text(third, 'ppt/presentation.xml'), /firstSlideNum="2"/);
});

test('preview resolves theme fonts and honours explicit faces', () => {
  const files = filesWith(1, textBox({id: 801, name: 'Heading', run: run('A', {font:'+mj-lt'}) + run('B',{font:'Georgia'}) + run('C')}));
  const theme = text(files, 'ppt/theme/theme1.xml');
  const major = theme.match(/<a:majorFont>.*?<a:latin typeface="([^"]+)"/s)[1];
  const minor = theme.match(/<a:minorFont>.*?<a:latin typeface="([^"]+)"/s)[1];
  const slide = text(unzip(call('slide', b64(files), 1)), 'ppt/slides/slide1.xml');
  assert.deepEqual([...shapeXml(slide,'Heading').matchAll(/<a:latin typeface="([^"]+)"/g)].map(m => m[1]), [major, 'Georgia', minor]);
});

test('softening a shared white background leaves the slide master unchanged, and reaches slides with text and a picture', () => {
  const result = call('apply', fixture('problem-deck.pptx').toString('base64'), '{}', names);
  const files = unzip(result.fileBase64);
  assert.match(text(files,'ppt/slides/slide1.xml'), /<p:bg>/);
  assert.match(text(files,'ppt/slides/slide2.xml'), /<p:bg>/);
  assert.equal(text(files,'ppt/slideMasters/slideMaster1.xml').match(/<p:bg>.*?<\/p:bg>/s)[0], text(unzipSync(fixture('problem-deck.pptx')), 'ppt/slideMasters/slideMaster1.xml').match(/<p:bg>.*?<\/p:bg>/s)[0]);
});

for (const kind of ['footer', 'picture']) test('avoid enlarging a caption into a ' + kind, () => {
  const caption = textBox({id:812, name:'Tight caption', x:9400000, y:4800000, cx:2000000, cy:300000, run:run('Caption',{sz:1200})});
  const obstacle = kind === 'footer' ? textBox({id:813, name:'Footer', x:9400000, y:5130000, cx:2100000, cy:700000, run:run('Footer')}) :
    '<p:pic><p:nvPicPr><p:cNvPr id="814" name="Photo"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:spPr>'+xfrm(9400000,5130000,2100000,700000)+'</p:spPr></p:pic>';
  const result=call('apply',deckWith(5,caption+obstacle),'{}',names);
  const xml=shapeXml(text(unzip(result.fileBase64),'ppt/slides/slide5.xml'),'Tight caption');
  assert.match(xml,/sz="1200"/);
  assert.match(xml,/cy="300000"/);
  assert.ok(result.commentedSlides.includes(5));
});
