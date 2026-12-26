// SPDX-License-Identifier: GPL-3.0-or-later
// The copy can have more slides than the deck, and everyone is told how many.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture, loadEngine } from './harness.mjs';
import { growthNote } from '../src/report.ts';

test('the note adds up, and says nothing when no slide was added', () => {
  assert.equal(growthNote({ slideParts: [1, 1, 1], slidesAddedAtStart: 0 }), '');
  assert.equal(growthNote({ slideParts: [1, 3, 1], slidesAddedAtStart: 1 }), 'Your 3 slides became 6. 2 continue text that ran over, and 1 was added at the start.');
  assert.equal(growthNote({ slideParts: [2], slidesAddedAtStart: 0 }), 'Your 1 slide became 2. 1 continues text that ran over.');
  assert.equal(growthNote({ slideParts: [1], slidesAddedAtStart: 2 }), 'Your 1 slide became 3. 2 were added at the start.');
});

test('the report gives the same total as the copy', () => {
  const { call } = loadEngine();
  const result = call('apply', fixture('problem-deck.pptx').toString('base64'), '{}', JSON.stringify({ fileName: 'a.pptx', outputName: 'b.pptx', date: '' }));
  const note = growthNote(result);
  assert.equal(result.reportHtml.includes(note), true);
  if (note) assert.ok(result.reportHtml.includes(`${note.match(/became (\d+)/)[1]} slides. Made with`));
});
