// SPDX-License-Identifier: GPL-3.0-or-later
// Text PowerPoint had shrunk to fit, 1.5 line spacing, and the number of
// changes the app reports (bug hunt of 23 December 2026). Each test names the
// bug it guards against.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { box, engine, onSlide, para, run, shapeXml } from './deck.mjs';

const { call, apply } = engine();
const shrunk = (attrs) => `<a:bodyPr><a:normAutofit ${attrs}/></a:bodyPr>`;
const spacing = (pct) => `<a:pPr><a:lnSpc><a:spcPct val="${pct}"/></a:lnSpc></a:pPr>`;
const item = (result, id) => result.items.find((i) => i.id === id);
/** Settings that switch every check off but these. */
const only = (...on) => Object.fromEntries(call('catalogue').checks.map((c) => [c.id, on.includes(c.id)]));

test('text that is large enough keeps the size PowerPoint drew it at', () => {
  // Bug: enlarging one small run removed the scale from the whole box, so a
  // 40 pt line drawn at 28 pt jumped to 40 pt.
  const { slide } = apply(onSlide(2, box({ id: 60, name: 'Mix', cy: 3000000, bodyPr: shrunk('fontScale="70000"'),
    paras: para(`${run('Large', { sz: 4000 })}<a:br><a:rPr lang="en-GB" sz="4000"/></a:br>${run('small', { sz: 2000 })}<a:endParaRPr lang="en-GB" sz="4000"/>`) })), { enabled: only('larger-text') }, 2);
  const xml = shapeXml(slide, 'Mix');
  assert.match(xml, /sz="2800"[^>]*>(?:(?!<a:t>).)*<a:t>Large/);
  assert.match(xml, /sz="2400"[^>]*>(?:(?!<a:t>).)*<a:t>small/);
  assert.match(xml, /<a:br><a:rPr [^>]*sz="2800"/);
  assert.match(xml, /<a:endParaRPr [^>]*sz="2800"/);
  assert.doesNotMatch(xml, /fontScale/);
});

test('1.5 line spacing is 1.5 where PowerPoint had reduced the spacing', () => {
  // Bug: PowerPoint's 20% reduction was still taken off, giving 1.3, and
  // text at a stated 1.5 but drawn at 1.3 was passed as good enough.
  const paras = para(run('Tight line', { sz: 2400 }), spacing(100000)) + para(run('Stated as wide', { sz: 2400 }), spacing(150000)) + para(run('Wide already', { sz: 2400 }), spacing(200000));
  const { slide, result } = apply(onSlide(2, box({ id: 60, name: 'Reduced', cy: 3000000, bodyPr: shrunk('lnSpcReduction="20000"'), paras })), { enabled: only('line-spacing') }, 2);
  const xml = shapeXml(slide, 'Reduced');
  assert.deepEqual([...xml.matchAll(/<a:spcPct val="(\d+)"/g)].map((m) => m[1]), ['150000', '150000', '180000']);
  assert.doesNotMatch(xml, /lnSpcReduction/);
  assert.equal(item(result, 'line-spacing:2').status, 'fixed');
});

test('spacing set in points is compared with the size of the text', () => {
  // Bug: any exact spacing counted as below 1.5, so 36 pt lines of 18 pt text were made tighter.
  const exact = (pts) => `<a:pPr><a:lnSpc><a:spcPts val="${pts}"/></a:lnSpc></a:pPr>`;
  const paras = para(run('Wide', { sz: 1800 }), exact(3600)) + para(run('Tight', { sz: 1800 }), exact(2000));
  const files = () => onSlide(2, box({ id: 60, name: 'Exact', cy: 3000000, paras }));
  const spacings = (...on) => [...shapeXml(apply(files(), { enabled: only(...on) }, 2).slide, 'Exact').matchAll(/<a:lnSpc><a:(\w+) val="(\d+)"/g)].map(([, kind, val]) => `${kind} ${val}`);
  assert.deepEqual(spacings('line-spacing'), ['spcPts 3600', 'spcPct 150000']);
  // At 24 pt, 36 pt lines are too tight as well.
  assert.deepEqual(spacings('line-spacing', 'larger-text'), ['spcPct 150000', 'spcPct 150000']);
});

test('text given back its size goes back to exactly how it was drawn', () => {
  // The shrunk size, not the stated one, comes back when larger text does not fit.
  const long = 'Many words that need room on the slide. '.repeat(12);
  const { slide } = apply(onSlide(2, box({ id: 60, name: 'Full', y: 5000000, cx: 3000000, cy: 1500000, bodyPr: shrunk('fontScale="50000" lnSpcReduction="20000"'),
    paras: para(run(long, { sz: 2000 }) + '<a:endParaRPr lang="en-GB" sz="2000"/>') })), { enabled: only('larger-text', 'line-spacing') }, 2);
  const xml = shapeXml(slide, 'Full');
  assert.match(xml, /<a:rPr [^>]*sz="1000"/);
  assert.match(xml, /<a:endParaRPr [^>]*sz="1000"/);
  assert.match(xml, /<a:spcPct val="80000"/);
});

test('a comment never claims line spacing that was not set', () => {
  // Bug: with the line spacing check off, the comment still said the text
  // "now has 1.5 line spacing".
  const long = 'Many words that need room on the slide. '.repeat(12);
  const { files } = apply(onSlide(2, box({ id: 60, name: 'Full', y: 5000000, cx: 3000000, cy: 1500000, paras: para(run(long, { sz: 1000 })) })), { enabled: only('larger-text') }, 2);
  const comments = Object.entries(files).filter(([name]) => /comments\/comment/.test(name)).map(([, bytes]) => new TextDecoder().decode(bytes)).join('');
  assert.match(comments, /The text in "Full" was left at its original size \(smallest 10 pt\), because at 24 pt it would not fit/);
  assert.doesNotMatch(comments, /1\.5 line spacing/);
});

test('the number of changes counts what changed, not what was found', () => {
  // Bug: text that was only listed, or was given back because it would not
  // fit, was counted in "changes on … slides".
  const long = 'Many words that need room on the slide. '.repeat(12);
  const shapes = box({ id: 60, name: 'Fits', cy: 900000, paras: para(run('One', { sz: 1200 })) + para(run('Two', { sz: 1200 })) })
    + box({ id: 61, name: 'Full', y: 5000000, cx: 3000000, cy: 1500000, paras: para(run(long, { sz: 1000 })) });
  const { result, slide } = apply(onSlide(2, shapes), { enabled: only('larger-text') }, 2);
  assert.match(shapeXml(slide, 'Fits'), /sz="2400"/);
  assert.match(shapeXml(slide, 'Full'), /sz="1000"/);
  // Six small pieces of text: these three, and three in a box that "Fits" leaves no room to grow.
  assert.deepEqual([item(result, 'larger-text:2').count, item(result, 'larger-text:2').changed], [6, 2]);
  assert.equal(result.counts.changesApplied, result.items.reduce((n, i) => n + i.changed, 0));
  assert.ok(result.items.every((i) => i.changed <= i.count && (i.changed > 0) === ['fixed', 'needs-review'].includes(i.status)));
});

test('Chinese text is measured at its real width', () => {
  // Bug: each character was taken as under half as wide as it is, so text
  // that needed twice the room was enlarged and ran off the slide.
  const words = '这个段落需要更多的空间'.repeat(9);
  const paras = para(run(words, { sz: 1800 }));
  const { slide } = apply(onSlide(2, box({ id: 60, name: 'Full', y: 5000000, cx: 6000000, cy: 1500000, paras })), { enabled: only('larger-text') }, 2);
  assert.match(shapeXml(slide, 'Full'), /sz="1800"/);
});

test('an oversized mark at the end of a paragraph does not count as text', () => {
  // Bug: the hidden end mark's size set the height of every line, so text
  // that fitted was given back its small size.
  const paras = para(`${run('Two short lines of text that fit well in this box', { sz: 1800 })}<a:endParaRPr lang="en-GB" sz="9600"/>`);
  const { slide, result } = apply(onSlide(2, box({ id: 60, name: 'Fits', y: 5000000, cx: 6000000, cy: 1100000, paras })), { enabled: only('larger-text') }, 2);
  assert.match(shapeXml(slide, 'Fits'), /<a:rPr [^>]*sz="2400"/);
  assert.match(shapeXml(slide, 'Fits'), /cy="1100000"/);
  assert.deepEqual(result.commentedSlides, []);
});
