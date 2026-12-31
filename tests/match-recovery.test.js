import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshV3, snapshot, normalizeV3, exportV3, importV3 } from '../src/v3state.js';
import { startMatch, revealWarmup, resolveWarmup, lockSlot, revealCard } from '../src/timeline.js';
import { recoverMatch } from '../src/matchRecovery.js';
import { validateImport } from '../src/trackImport.js';

function fixture() {
  const state = freshV3();
  const deck = state.decks.find(d => d.id === 'hits');
  return startMatch(state, deck, {
    players: [{ name: 'A', mode: 'original' }, { name: 'B', mode: 'original' }],
    goal: 3, tokens: true,
  }, () => 0.99999);
}

test('match recovery reconciles reserved and revealed cards without mutating input history', () => {
  let state = fixture();
  for (let i = 0; i < 2; i++) state = resolveWarmup(revealWarmup(state), true);
  state = revealCard(lockSlot(state, 0));
  assert.equal(state.match.phase, 'reveal');
  const history = { hits: ['already-played'], other: ['unrelated'] };
  const original = JSON.stringify({ match: state.match, history });
  const result = recoverMatch(state.match, state.decks, history);
  assert.deepEqual(result.match, state.match);
  assert.deepEqual(result.usedIds, ['already-played', ...state.match.players.flatMap(p => p.cards), state.match.current]);
  assert.equal(JSON.stringify({ match: state.match, history }), original);
});

test('damaged match recovery rejects invalid reservations and leaves history and decks intact', () => {
  const state = fixture();
  const invalid = [
    { ...state.match, phase: 'unknown' },
    { ...state.match, pile: [state.match.current, ...state.match.pile] },
    { ...state.match, players: state.match.players.map(p => ({ ...p, tokens: 6 })) },
    { ...state.match, players: state.match.players.map(p => ({ ...p, cards: state.match.players[0].cards })) },
    { ...state.match, challenges: [{ playerId: 'p1', slot: 0 }] },
  ];
  for (const match of invalid) {
    const raw = { ...snapshot(state), match };
    const before = JSON.stringify(raw);
    assert.equal(recoverMatch(match, state.decks, raw.history), null);
    const restored = normalizeV3(raw);
    assert.equal(restored.match, null);
    assert.deepEqual(restored.history, state.history);
    assert.deepEqual(restored.decks, state.decks);
    assert.equal(JSON.stringify(raw), before);
  }
  assert.deepEqual(importV3(exportV3(state)), state);
});

test('track import uses the same normalization for accents, aliases, MusicBrainz relationships and unsafe rows', () => {
  const raw = JSON.stringify({name:'  Prueba  ',recordings:[
    { id:'00000000-0000-4000-8000-000000000001', title:'  Prueba  ', 'artist-credit':[{name:'Artista A',joinphrase:' & '},{artist:{name:'Artista B'}}], 'first-release-date':'1984-05-01', relations:[{type:'streaming page',url:{resource:'https://music.youtube.com/watch?v=abcdefghijk'}}] },
    { 'Título':'Otra', 'Artista':'Grupo', 'Año':'2000', youtubeUrl:'https://youtu.be/abcdefghijk' },
    { id:'__proto__', title:'No', artist:'Artista', year:2000 },
    { title:'No seguro', artist:'Artista', year:2000, youtubeUrl:'javascript:alert(1)' },
  ]});
  let id = 0;
  const result = validateImport(raw, () => 'local-' + ++id);
  assert.equal(result.name, 'Prueba');
  assert.equal(result.tracks.length, 2);
  assert.equal(result.tracks[0].artist, 'Artista A & Artista B');
  assert.equal(result.tracks[0].year, 1984);
  assert.equal(result.tracks[0].youtubeUrl, 'https://music.youtube.com/watch?v=abcdefghijk');
  assert.equal(result.tracks[1].year, 2000);
  assert.equal(result.missingLinks, 1);
  assert.deepEqual(result.errors, ['Fila 3: Identificador inválido']);
});
