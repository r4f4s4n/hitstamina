import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshV3, normalizeV3, makeTrack, editCustomTrack, yearChangeClosesMatch, snapshot } from '../src/v3state.js';
import { matchReferencesTrack, startMatch } from '../src/timeline.js';
import { appendCustomTrack, removeCustomTrack, renameCustomDeck, deleteCustomDeck } from '../src/libraryActions.js';
import { createV3Session } from '../src/v3storage.js';

function fixture() {
  const tracks = Array.from({ length: 10 }, (_, i) =>
    makeTrack({ id: 'song-' + i, title: 'Canción ' + i, artist: 'José', year: 1970 + i, youtubeUrl: 'https://youtu.be/' + String(i).padStart(11, '0') }),
  );
  const deck = { id: 'custom-test', name: 'Mi mazo', tracks };
  const other = { id: 'other-test', name: 'Otro mazo', tracks };
  const state = {
    ...freshV3(), decks: [...freshV3().decks, deck, other],
    history: { [deck.id]: ['song-9'], [other.id]: ['song-9'] },
  };
  return startMatch(normalizeV3(state), deck, {
    players: [{ name: 'A', mode: 'original' }, { name: 'B', mode: 'original' }],
    goal: 3, tokens: true,
  }, () => 0.99999);
}
const deckId = 'custom-test';
const findDeck = (state) => state.decks.find((d) => d.id === deckId);

test('custom deck rename and append preserve active match and existing history without mutation', () => {
  const original = fixture();
  const before = JSON.stringify(original);
  const renamed = renameCustomDeck(original, deckId, '  Nuevo nombre  ');
  assert.equal(findDeck(renamed).name, 'Nuevo nombre');
  const added = appendCustomTrack(renamed, deckId, makeTrack({ title: 'Nueva', artist: 'Grupo', year: 2001 }));
  assert.equal(findDeck(added).tracks.length, 11);
  assert.throws(() => appendCustomTrack(added, deckId, makeTrack({ title: 'CANCION 1', artist: 'JOSE', year: 2000 })), /ya existe/);
  assert.throws(() => renameCustomDeck(original, 'hits', 'Otro'), /modificar/);
  assert.strictEqual(added.match, original.match);
  assert.strictEqual(added.history, original.history);
  assert.equal(JSON.stringify(original), before);
});

test('match references include undealt pile, current and hidden warmup seed cards, only for this deck', () => {
  const state = fixture();
  assert.equal(state.match.phase, 'warmup');
  const ids = [state.match.current, ...state.match.pile, ...state.match.players.flatMap(p => p.cards)];
  for (const id of ids) {
    assert.equal(matchReferencesTrack(state.match, deckId, id), true);
    assert.equal(matchReferencesTrack(state.match, 'other-test', id), false);
    assert.equal(yearChangeClosesMatch(state, deckId, id, 1900), true);
    assert.equal(yearChangeClosesMatch(state, deckId, id, findDeck(state).tracks.find(t => t.id === id).year), false);
  }
  assert.equal(matchReferencesTrack(state.match, deckId, 'song-9'), false);
  assert.equal(matchReferencesTrack(null, deckId, 'song-9'), false);
});

test('metadata editing preserves match unless referenced year changes; cancellation leaves state intact', () => {
  const state = fixture();
  const id = state.match.players[0].cards[0];
  const before = JSON.stringify(state);
  const changedTitle = editCustomTrack(state, deckId, id, { title: 'Título corregido' });
  assert.strictEqual(changedTitle.match, state.match);
  assert.throws(() => editCustomTrack(state, deckId, id, { year: 1999 }), /cerrar la partida/);
  const changedYear = editCustomTrack(state, deckId, id, { year: 1999 }, { allowClose: true });
  assert.equal(changedYear.match, null);
  assert.deepEqual(changedYear.history, state.history);
  assert.equal(JSON.stringify(state), before);
});

test('removing a song clears only its history and requires consent if reserved by match', () => {
  const state = fixture();
  const before = JSON.stringify(state);
  const removedUnused = removeCustomTrack(state, deckId, 'song-9');
  assert.strictEqual(removedUnused.match, state.match);
  assert.equal(removedUnused.history[deckId].includes('song-9'), false);
  assert.deepEqual(removedUnused.history['other-test'], ['song-9']);
  const id = state.match.players[0].cards[0];
  assert.throws(() => removeCustomTrack(state, deckId, id), /cerrar la partida/);
  const removedReserved = removeCustomTrack(state, deckId, id, { allowClose: true });
  assert.equal(removedReserved.match, null);
  assert.equal(removedReserved.history[deckId].includes(id), false);
  const deletedOther = deleteCustomDeck(state, 'other-test');
  assert.strictEqual(deletedOther.match, state.match);
  const deleted = deleteCustomDeck(state, deckId);
  assert.equal(deleted.match, null);
  assert.equal(deleted.selectedId, 'hits');
  assert.equal(findDeck(deleted), undefined);
  assert.equal(Object.hasOwn(deleted.history, deckId), false);
  assert.deepEqual(deleted.history['other-test'], ['song-9']);
  assert.throws(() => deleteCustomDeck(state, 'hits'), /modificar/);
  assert.equal(JSON.stringify(state), before);
});

test('library actions survive a storage round trip without losing reserved cards or other decks', () => {
  const state = fixture();
  const data = new Map([['hitsterbrainz.v3', JSON.stringify(snapshot(state))]]);
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const session = createV3Session(() => storage);
  assert.equal(session.update(s => renameCustomDeck(s, deckId, 'Renombrado')).status, 'saved');
  assert.equal(session.update(s => removeCustomTrack(s, deckId, 'song-9')).status, 'saved');
  const reloaded = createV3Session(() => storage).getState();
  assert.equal(findDeck(reloaded).name, 'Renombrado');
  assert.equal(findDeck(reloaded).tracks.length, 9);
  assert.deepEqual(reloaded.match, state.match);
  assert.deepEqual(reloaded.history['other-test'], ['song-9']);
});
