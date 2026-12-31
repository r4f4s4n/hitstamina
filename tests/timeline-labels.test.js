import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gapLabel } from '../src/components/game/timelineLabels.js';

const deck = { tracks: [
  { id: 'early', year: 1975 },
  { id: 'middle', year: 1986 },
  { id: 'late', year: 2000 },
  { id: 'same-year', year: 1986 },
] };

test('timeline gap labels explain the edges and interior of the visible line', () => {
  const cards = ['early', 'middle', 'late'];
  assert.equal(gapLabel(deck, cards, 0), 'Antes de 1975');
  assert.equal(gapLabel(deck, cards, 1), 'Entre 1975 y 1986');
  assert.equal(gapLabel(deck, cards, 2), 'Entre 1986 y 2000');
  assert.equal(gapLabel(deck, cards, 3), 'Después de 2000');
});

test('one card and same-year cards use their original years in accessible labels', () => {
  assert.equal(gapLabel(deck, ['middle'], 0), 'Antes de 1986');
  assert.equal(gapLabel(deck, ['middle'], 1), 'Después de 1986');
  assert.equal(gapLabel(deck, ['middle', 'same-year'], 1), 'Entre 1986 y 1986');
});
