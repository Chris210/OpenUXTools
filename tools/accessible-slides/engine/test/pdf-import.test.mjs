// SPDX-License-Identifier: GPL-3.0-or-later
// Decks made from a PDF. The app can ask LibreOffice to turn a PDF into a
// .pptx (only when the person chooses to). The fixture from-pdf.pptx was made
// on 16 December 2026 by exporting problem-deck.pptx to PDF with LibreOffice
// 24.2, then importing that PDF with:
//   soffice --headless --infilter=impress_pdf_import --convert-to pptx deck.pdf
// Such decks have no placeholders, so no slide titles, and text in loose boxes.
// Run with: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, loadEngine } from './harness.mjs';

const { call } = loadEngine();
const deck = fixture('from-pdf.pptx').toString('base64');
const names = (extra = {}) => JSON.stringify({ fileName: 'deck.pdf', outputName: 'deck-accessible.pptx', date: '16 December 2026', ...extra });

test('a deck converted from a PDF can be analysed', () => {
  const analysis = call('analyse', deck, '{}');
  assert.ok(analysis.slideCount > 0);
  // LibreOffice's PDF import makes no title placeholders, so every slide is
  // reported as having no title.
  assert.ok(analysis.slides.every((s) => s.title === ''));
  const untitled = new Set(analysis.items.filter((i) => i.checkId === 'slide-titles').map((i) => i.slide));
  assert.equal(untitled.size, analysis.slideCount);
});

test('a deck converted from a PDF can be fixed and saved', () => {
  const result = call('apply', deck, '{}', names({ convertedFrom: 'pdf' }));
  assert.ok(result.fileBase64.length > 0);
  assert.ok(result.counts.changesApplied > 0);
});

test('the report says when the copy was made from a PDF', () => {
  const report = call('apply', deck, '{}', names({ convertedFrom: 'pdf' })).reportHtml;
  assert.match(report, /Converted from a PDF\./);
  assert.match(report, /Check every slide carefully\./);
  // The warning comes before the general "Before you share" note.
  assert.ok(report.indexOf('Converted from a PDF.') < report.indexOf('Before you share.'));
});

test('the report says nothing about PDFs for an ordinary deck', () => {
  const report = call('apply', fixture('problem-deck.pptx').toString('base64'), '{}', JSON.stringify({ fileName: 'deck.pptx', outputName: 'deck-accessible.pptx', date: '16 December 2026' })).reportHtml;
  assert.doesNotMatch(report, /Converted from a PDF/);
});
