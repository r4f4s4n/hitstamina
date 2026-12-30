import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  freshState,
  startGame,
  finishCurrentRound,
  demoDeck,
  readState,
  deckProgress,
} from '../src/game.js';
import { addPersonalDeck, renamePersonalDeck } from '../src/decks.js';
import { exportBackup, parseBackup } from '../src/backup.js';

test('create an empty personal deck without interrupting an existing game', () => {
  let state = startGame(freshState(), demoDeck, () => 0);
  state = finishCurrentRound(state, 'skipped');
  const next = addPersonalDeck(state, 'own', '  Mi selección  ');
  assert.equal(next.selectedId, 'own');
  assert.deepEqual(next.decks.at(-1), { id: 'own', name: 'Mi selección', tracks: [] });
  assert.equal(next.game, state.game);
  assert.equal(next.history, state.history);
  assert.deepEqual(parseBackup(exportBackup(next)).state, next);
});
test('rename preserves identity, song order, score, history and persistence', () => {
  let state = addPersonalDeck(freshState(), 'own', 'Antes', demoDeck.tracks);
  state = startGame(state, state.decks.at(-1), () => 0);
  state = finishCurrentRound(state, 'skipped');
  const renamed = renamePersonalDeck(state, 'own', '  Después  ');
  assert.equal(renamed.decks.at(-1).name, 'Después');
  assert.equal(renamed.decks.at(-1).id, 'own');
  assert.equal(renamed.decks.at(-1).tracks, state.decks.at(-1).tracks);
  assert.equal(renamed.game, state.game);
  assert.equal(renamed.history, state.history);
  assert.equal(deckProgress(renamed, renamed.decks.at(-1)).used, 1);
  assert.deepEqual(readState({ getItem: () => JSON.stringify(renamed) }), renamed);
  assert.deepEqual(parseBackup(exportBackup(renamed)).state, renamed);
});
test('invalid names, duplicate identifiers and built-in edits are rejected', () => {
  const state = freshState();
  assert.throws(() => addPersonalDeck(state, 'own', '  '), /nombre/);
  assert.throws(() => addPersonalDeck(state, 'own', 'a'.repeat(71)), /nombre/);
  assert.throws(() => addPersonalDeck(state, 'hits', 'Otro'), /identificador/);
  assert.throws(() => addPersonalDeck(state, '__proto__', 'Otro'), /identificador/);
  assert.throws(() => renamePersonalDeck(state, 'hits', 'Otro'), /nombre/);
  assert.throws(() => renamePersonalDeck(state, 'missing', 'Otro'), /nombre/);
});
