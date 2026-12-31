import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  freshState,
  startGame,
  finishCurrentRound,
  recordCurrentTrack,
  deckProgress,
  hitsDeck,
  demoDeck,
  readState,
  newGame,
} from '../src/game.js';
import { exportBackup, parseBackup } from '../src/backup.js';

test('short games use only their own round count, never consume unplayed songs and never repeat across sessions', () => {
  let state = startGame(freshState(), hitsDeck, () => 0, 10);
  const first = [...state.game.order];
  assert.equal(first.length, 10);
  assert.equal(deckProgress(state, hitsDeck).used, 0);
  for (let i = 0; i < 10; i++) state = finishCurrentRound(state, 'skipped');
  assert.equal(state.game.index, 10);
  assert.equal(deckProgress(state, hitsDeck).remaining, hitsDeck.tracks.length - 10);
  state = startGame(state, hitsDeck, () => 0, 20);
  assert.equal(state.game.order.length, 20);
  assert.ok(state.game.order.every((id) => !first.includes(id)));
  assert.equal(deckProgress(state, hitsDeck).used, 10);
});
test('duration is clamped to available songs; all is backwards compatible', () => {
  assert.equal(newGame(demoDeck, () => 0, [], 10).order.length, 4);
  assert.equal(newGame(demoDeck, () => 0, [], Infinity).order.length, 4);
  assert.deepEqual(
    newGame(demoDeck, () => 0),
    newGame(demoDeck, () => 0, [], Infinity),
  );
  assert.throws(() => newGame(demoDeck, () => 0, [], 0), /Duración/);
  assert.throws(() => newGame(demoDeck, () => 0, [], 2.5), /Duración/);
});
test('limited unfinished sessions survive reload and backup without changing history', () => {
  let state = startGame(freshState(), hitsDeck, () => 0, 10);
  state = finishCurrentRound(state, 'skipped');
  state = recordCurrentTrack(state);
  assert.deepEqual(readState({ getItem: () => JSON.stringify(state) }), state);
  assert.deepEqual(parseBackup(exportBackup(state)).state, state);
  state = startGame(state, hitsDeck, () => 0, 10);
  assert.equal(state.game.order.length, 10);
  assert.equal(deckProgress(state, hitsDeck).used, 2);
});

import { endGame, revealCurrentRound } from '../src/game.js';
test('ending early preserves scored rounds and excludes the unplayed remainder', () => {
  let state = startGame(freshState(), hitsDeck, () => 0, 10);
  const order = [...state.game.order];
  state = revealCurrentRound(state);
  state = finishCurrentRound(state, 'correct');
  state = endGame(state);
  assert.deepEqual(state.game.order, [order[0]]);
  assert.equal(state.game.index, 1);
  assert.deepEqual(state.game.results, [{ id: order[0], outcome: 'correct' }]);
  assert.deepEqual(state.history.hits, [order[0]]);
  assert.equal(deckProgress(state, hitsDeck).remaining, hitsDeck.tracks.length - 1);
  assert.deepEqual(readState({ getItem: () => JSON.stringify(state) }), state);
  assert.deepEqual(parseBackup(exportBackup(state)).state, state);
  assert.equal(endGame(state), state);
});
test('ending after accessing the current song keeps it used without scoring it', () => {
  let state = startGame(freshState(), hitsDeck, () => 0, 10);
  const order = [...state.game.order];
  state = finishCurrentRound(state, 'skipped');
  state = recordCurrentTrack(state);
  state = endGame(state);
  assert.deepEqual(state.game.order, [order[0]]);
  assert.deepEqual(state.history.hits, order.slice(0, 2));
  assert.equal(state.game.results.length, 1);
  const next = startGame(state, hitsDeck, () => 0, 10);
  assert.ok(next.game.order.every((id) => !order.slice(0, 2).includes(id)));
});
test('ending before the first scored round returns home without inventing results', () => {
  const state = startGame(freshState(), hitsDeck, () => 0, 10);
  const empty = endGame(state);
  assert.equal(empty.game, null);
  assert.deepEqual(empty.history, {});
  const used = endGame(revealCurrentRound(state));
  assert.equal(used.game, null);
  assert.deepEqual(used.history.hits, [state.game.order[0]]);
  assert.deepEqual(parseBackup(exportBackup(used)).state, used);
  assert.equal(endGame(empty), empty);
});
