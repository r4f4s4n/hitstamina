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
import {
  addPersonalDeck,
  renamePersonalDeck,
  gameReferencesTrack,
  savePersonalTrack,
  removePersonalTrack,
} from '../src/decks.js';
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

function playingPersonalDeck() {
  let state = addPersonalDeck(freshState(), 'own', 'QA', demoDeck.tracks);
  state = startGame(state, state.decks.at(-1), () => 0, 2);
  return finishCurrentRound(state, 'skipped');
}
const otherTrack = {
  title: 'Prueba',
  artist: 'QA',
  year: 1987,
  url: 'https://open.qobuz.com/track/123456789',
};
test('adding or editing metadata in a playing deck preserves history, order and score', () => {
  let state = playingPersonalDeck();
  const original = state.game;
  const played = state.decks.at(-1).tracks.find((t) => t.id === state.game.order[0]);
  state = savePersonalTrack(state, 'own', otherTrack);
  state = savePersonalTrack(state, 'own', { ...played, title: 'Título corregido' }, played.id);
  assert.equal(state.game, original);
  assert.equal(state.history.own[0], played.id);
  assert.equal(state.decks.at(-1).tracks.length, 5);
  assert.deepEqual(parseBackup(exportBackup(state)).state, state);
});
test('removing a song outside the saved order preserves the game and other history', () => {
  const state = playingPersonalDeck();
  const outside = state.decks.at(-1).tracks.find((t) => !state.game.order.includes(t.id));
  assert.equal(gameReferencesTrack(state, 'own', outside.id), false);
  const next = removePersonalTrack(state, 'own', outside.id);
  assert.equal(next.game, state.game);
  assert.deepEqual(next.history, state.history);
  assert.equal(next.decks.at(-1).tracks.length, 3);
  assert.deepEqual(parseBackup(exportBackup(next)).state, next);
});
test('invalidating a saved game requires explicit permission; corrected link carries consumed history', () => {
  const state = playingPersonalDeck();
  const id = state.game.order[0];
  const track = state.decks.at(-1).tracks.find((t) => t.id === id);
  const replacement = { ...track, url: otherTrack.url };
  assert.equal(gameReferencesTrack(state, 'own', id), true);
  assert.throws(() => savePersonalTrack(state, 'own', replacement, id), /Confirma/);
  assert.throws(() => removePersonalTrack(state, 'own', id), /Confirma/);
  const edited = savePersonalTrack(state, 'own', replacement, id, { allowClose: true });
  assert.equal(edited.game, null);
  assert.deepEqual(edited.history.own, ['123456789']);
  assert.deepEqual(parseBackup(exportBackup(edited)).state, edited);
  assert.ok(!startGame(edited, edited.decks.at(-1), () => 0).game.order.includes('123456789'));
  const deleted = removePersonalTrack(state, 'own', id, { allowClose: true });
  assert.equal(deleted.game, null);
  assert.equal(deleted.history.own, undefined);
  assert.deepEqual(parseBackup(exportBackup(deleted)).state, deleted);
  assert.equal(state.game.index, 1);
});
test('personal track mutation rejects stale edits, duplicates, and protected decks', () => {
  const state = playingPersonalDeck();
  assert.throws(() => savePersonalTrack(state, 'own', otherTrack, 'missing'), /ya no existe/);
  assert.throws(() => savePersonalTrack(state, 'own', demoDeck.tracks[0]), /ya existe/);
  assert.throws(() => removePersonalTrack(state, 'demo', demoDeck.tracks[0].id), /no se puede/);
  assert.throws(() => savePersonalTrack(state, 'hits', otherTrack), /no se puede/);
});
