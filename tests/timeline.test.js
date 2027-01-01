import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  freshV3,
  normalizeV3,
  migrateV2,
  snapshot,
  exportV3,
  importV3,
  createDeck,
  validateImport,
  setLink,
  V3_KEY,
  OLD_KEY,
} from '../src/v3state.js';
import { createV3Session } from '../src/v3storage.js';
import {
  startMatch, correctCard, correctTokens, undoTurn, validUndo,
  isWarmup, activeSongId, visibleCardCount, revealWarmup, resolveWarmup, replaceWarmupCard,
  validSlot,
  lockSlot,
  markUsed,
  addChallenge,
  revealCard,
  resolveCard,
  nextTurn,
  skipCard,
  buyCard,
  endMatch,
  pending,
  clearHistory,
} from '../src/timeline.js';
import { youtubeTrackUrl, playbackLink } from '../src/youtube.js';
const config = {
  players: [
    { name: 'Rafa', mode: 'original' },
    { name: 'Raquel', mode: 'original' },
  ],
  goal: 3,
  tokens: true,
};
function fixture(c = config, playWarmup = true) {
  const tracks = [1970, 1980, 1975, 1990, 1960, 1980, 2000, 1950, 1985, 1995].map((year, i) => ({
    id: 't' + i,
    title: 'Título ' + i,
    artist: 'Artista',
    year,
    album: '',
    url: null,
    mbid: null,
    youtubeUrl: 'https://music.youtube.com/watch?v=' + String(i).padStart(11, '0'),
  }));
  const deck = { id: 'test', name: 'Prueba', tracks };
  const state = { ...freshV3(), decks: [...freshV3().decks, deck] };
  let game = startMatch(state, deck, c, () => 0.99999);
  while (playWarmup && isWarmup(game.match)) game = resolveWarmup(revealWarmup(game), true);
  return game;
}
test('start deals distinct initial cards and keeps unplayed cards available', () => {
  const s = fixture();
  assert.deepEqual(s.history.test, ['t0', 't1']);
  assert.equal(s.match.turn, 0);
  assert.equal(s.match.current, 't2');
  assert.equal(pending(s, s.decks.at(-1)).length, 8);
});
test('card zero begins with one token, hides reserved cards, and grants the bonus only on correct identity', () => {
  let s = fixture(config, false);
  assert.equal(s.match.phase, 'warmup');
  assert.equal(s.match.turn, 0);
  assert.deepEqual(s.match.players.map(p => p.tokens), [1, 1]);
  assert.equal(activeSongId(s.match), 't0');
  assert.deepEqual(s.match.players.map((p, i) => visibleCardCount(s.match, p, i)), [0, 0]);
  assert.equal(lockSlot(s, 1), s);
  assert.equal(resolveWarmup(s, true), s);
  assert.equal(skipCard(s), s);
  assert.equal(buyCard(s, 'p0'), s);
  s = revealWarmup(s);
  assert.equal(s.match.phase, 'warmupReveal');
  assert.deepEqual(importV3(exportV3(s)), s);
  s = resolveWarmup(s, true);
  assert.equal(s.match.turn, 1);
  assert.equal(activeSongId(s.match), 't1');
  assert.deepEqual(s.match.players.map((p, i) => visibleCardCount(s.match, p, i)), [1, 0]);
  assert.deepEqual(s.match.players.map(p => p.tokens), [2, 1]);
  assert.equal(resolveWarmup(s, true), s); // repeated tap cannot grant another token
  s = resolveWarmup(revealWarmup(s), false);
  assert.equal(s.match.phase, 'place');
  assert.equal(s.match.round, 1);
  assert.equal(s.match.turn, 0); // oldest starting card
  assert.equal(s.match.current, 't2'); // normal first draw was never consumed
  assert.deepEqual(s.history.test, ['t0', 't1']);
  assert.deepEqual(s.match.players.map(p => p.cards), [['t0'], ['t1']]);
  assert.deepEqual(s.match.players.map(p => p.tokens), [2, 1]);
  assert.deepEqual(normalizeV3(snapshot(s)), s);
});
test('warmup technical replacement consumes the broken track but costs no token or normal turn', () => {
  let s = fixture(config, false);
  const old = s.match;
  s = replaceWarmupCard(s);
  assert.equal(s.match.current, old.current);
  assert.equal(activeSongId(s.match), 't3');
  assert.deepEqual(s.history.test, ['t0', 't1', 't3']);
  assert.equal(s.match.players[0].tokens, 1);
  assert.equal(s.match.pile.includes('t3'), false);
  assert.deepEqual(normalizeV3(snapshot(s)), s);
  s = resolveWarmup(revealWarmup(s), true);
  s = resolveWarmup(revealWarmup(s), true);
  assert.equal(s.match.turn, 1); // oldest actual seed after replacement
  assert.equal(s.match.current, 't2');
});
test('warmup applies only to original with quesitos; preserves advanced and cooperative starts', () => {
  const mixed = { ...config, players: [
    {name:'P',mode:'pro'}, {name:'O',mode:'original'}, {name:'E',mode:'expert'},
  ] };
  let s = fixture(mixed, false);
  assert.equal(s.match.turn, 1);
  assert.equal(activeSongId(s.match), 't1');
  assert.deepEqual(s.match.players.map(p => p.tokens), [5, 1, 3]);
  s = resolveWarmup(revealWarmup(s), true);
  assert.equal(s.match.phase, 'place');
  assert.deepEqual(s.match.players.map(p => p.tokens), [5, 2, 3]);
  assert.equal(fixture({ ...config, tokens: false }, false).match.phase, 'place');
  assert.equal(fixture({ coop: true, goal: 5 }, false).match.phase, 'place');
});
test('ordinary title and artist rewards are independent of chronology and capped at five', () => {
  let s = fixture();
  s = { ...s, match: { ...s.match, players: s.match.players.map((p, i) => i === 0 ? { ...p, tokens: 4 } : p) } };
  s = resolveCard(revealCard(lockSlot(s, 0)), {p0:{identity:true}});
  assert.equal(s.match.result.wonBy, null);
  assert.equal(s.match.players[0].tokens, 5);
  s = nextTurn(s);
  s = resolveCard(revealCard(lockSlot(s, 1)), {});
  s = nextTurn(s);
  s = resolveCard(revealCard(lockSlot(s, 0)), {p0:{identity:true}});
  assert.equal(s.match.players[0].tokens, 5);
});
test('timeline uses inclusive year boundaries, not exact year', () => {
  const { decks } = fixture(),
    d = decks.at(-1);
  assert.ok(validSlot(['t0', 't1'], 1, d.tracks[2], d));
  assert.ok(validSlot(['t0', 't1'], 1, d.tracks[5], d));
  assert.ok(validSlot(['t0', 't1'], 2, d.tracks[5], d));
  assert.ok(!validSlot(['t0', 't1'], 0, d.tracks[2], d));
});
test('correct placement grants card and title/artist earn a token; next turn is independent', () => {
  let s = fixture();
  s = lockSlot(s, 1);
  s = revealCard(s);
  s = resolveCard(s, { p0: { identity: true } });
  assert.deepEqual(s.match.players[0].cards, ['t0', 't2']);
  assert.equal(s.match.players[0].tokens, 3);
  assert.deepEqual(s.history.test, ['t0', 't1', 't2']);
  assert.equal(s.match.phase, 'result');
  s = nextTurn(s);
  assert.equal(s.match.turn, 1);
  assert.equal(s.match.current, 't3');
  assert.deepEqual(normalizeV3(snapshot(s)), s);
});
test('wrong placement can be stolen; token is spent, and winner uses own timeline', () => {
  let s = fixture();
  s = lockSlot(s, 0);
  s = addChallenge(s, 'p1', 1);
  s = revealCard(s);
  s = resolveCard(s, {});
  assert.equal(s.match.result.wonBy, 'p1');
  assert.deepEqual(s.match.players[1].cards, ['t2', 't1']);
  assert.equal(s.match.players[1].tokens, 1);
});
test('correct active player wins even when both slots are valid; challenges cannot reuse a slot', () => {
  let s = fixture();
  s = lockSlot(s, 1);
  const same = addChallenge(s, 'p1', 1);
  assert.equal(same, s);
  s = addChallenge(s, 'p1', 0);
  s = revealCard(s);
  s = resolveCard(s, {});
  assert.equal(s.match.result.wonBy, 'p0');
  assert.equal(s.match.players[1].tokens, 1);
});
test('Pro/Expert require verbal identification or year; cannot earn extra tokens', () => {
  let s = fixture({
    ...config,
    players: [
      { name: 'P', mode: 'expert' },
      { name: 'Q', mode: 'pro' },
    ],
  });
  s = lockSlot(s, 1);
  s = revealCard(s);
  s = resolveCard(s, { p0: { identity: true } });
  assert.equal(s.match.result.wonBy, null);
  assert.equal(s.match.players[0].tokens, 3);
  let t = fixture({
    ...config,
    players: [
      { name: 'P', mode: 'expert' },
      { name: 'Q', mode: 'pro' },
    ],
  });
  t = lockSlot(t, 1);
  t = revealCard(t);
  t = resolveCard(t, { p0: { identity: true, year: true } });
  assert.equal(t.match.result.wonBy, 'p0');
  assert.equal(t.match.players[0].tokens, 3);
});
test('cooperative mistakes cost one shared token and five mistakes lose', () => {
  let s = fixture({ coop: true, goal: 10 });
  for (let i = 0; i < 5; i++) {
    const d = s.decks.at(-1),
      year = d.tracks.find((t) => t.id === s.match.current).year;
    s = lockSlot(s, year >= 1970 ? 0 : 1);
    s = revealCard(s);
    s = resolveCard(s, {});
    if (i < 4) s = nextTurn(s);
  }
  assert.equal(s.match.phase, 'finished');
  assert.equal(s.match.reason, 'tokens');
  assert.equal(s.match.players[0].tokens, 0);
});
test('skip, technical failure, buy and early end preserve non-repetition', () => {
  let s = fixture();
  s = skipCard(s);
  assert.equal(s.match.turn, 0);
  assert.equal(s.match.players[0].tokens, 1);
  assert.equal(s.match.current, 't3');
  s = skipCard(s, true);
  assert.equal(s.match.players[0].tokens, 1);
  assert.equal(s.match.current, 't4');
  s = markUsed(s);
  const next = endMatch(s);
  assert.deepEqual(next.history.test, ['t0', 't1', 't2', 't3', 't4']);
  let t = fixture({
    ...config,
    players: [
      { name: 'P', mode: 'pro' },
      { name: 'Q', mode: 'original' },
    ],
  });
  t = buyCard(t, 'p0');
  assert.equal(t.match.players[0].tokens, 2);
  assert.equal(t.match.players[0].cards.length, 2);
  assert.ok(t.history.test.includes('t3'));
  assert.equal(t.match.current, 't2');
});
test('reaching the goal ends the match; saved state and backup preserve score and history', () => {
  let s = fixture();
  s = lockSlot(s, 1);
  s = revealCard(s);
  s = resolveCard(s, {});
  s = nextTurn(s);
  s = lockSlot(s, 1);
  s = revealCard(s);
  s = resolveCard(s, {});
  s = nextTurn(s);
  s = lockSlot(s, 0);
  s = revealCard(s);
  s = resolveCard(s, {});
  assert.equal(s.match.phase, 'finished');
  assert.equal(s.match.winner, 'p0');
  assert.deepEqual(importV3(exportV3(s)), s);
});
test('migrates 2.0 history and private metadata, preserves old key, uses v3 independently', () => {
  const old = {
    version: 2,
    decks: [
      {
        id: 'my',
        name: 'Mío',
        tracks: [
          {
            id: '123',
            title: 'Canción',
            artist: 'Artista',
            year: 1990,
            url: 'https://open.qobuz.com/track/123',
          },
        ],
      },
    ],
    history: { my: ['123'] },
    selectedId: 'my',
    game: null,
  };
  const map = new Map([[OLD_KEY, JSON.stringify(old)]]),
    storage = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  const a = createV3Session(() => storage),
    b = createV3Session(() => storage);
  assert.equal(a.getState().selectedId, 'my');
  assert.deepEqual(a.getState().history.my, ['123']);
  a.update((s) => ({ ...s, selectedId: 'hits' }));
  assert.equal(b.update((s) => s).status, 'conflict');
  assert.equal(map.get(OLD_KEY), JSON.stringify(old));
  assert.equal(b.reload().state.selectedId, 'hits');
  assert.equal(migrateV2(old).match, null);
});
test('YouTube URLs accept only exact video IDs and reject unsafe lookalikes; no search fallback', () => {
  assert.equal(
    youtubeTrackUrl('https://www.youtube.com/watch?v=abcdefghijk&t=9'),
    'https://music.youtube.com/watch?v=abcdefghijk',
  );
  assert.equal(
    youtubeTrackUrl('https://youtu.be/abcdefghijk'),
    'https://music.youtube.com/watch?v=abcdefghijk',
  );
  assert.equal(youtubeTrackUrl('https://music.youtube.com.evil.test/watch?v=abcdefghijk'), null);
  assert.equal(youtubeTrackUrl('javascript:alert(1)'), null);
  assert.equal(playbackLink({ title: 'La canción', artist: 'Artista' }).direct, false);
  assert.equal(playbackLink({ title: 'La canción', artist: 'Artista' }).url, null);
});
test('personal import, direct-only draw, history reset and stored link survive', () => {
  const imported = validateImport(
    'title,artist,year,youtubeUrl\nA,B,1990,https://music.youtube.com/watch?v=abcdefghijk\nC,D,1991,',
    () => Math.random().toString(),
  );
  assert.equal(imported.missingLinks, 1);
  assert.equal(imported.tracks.length, 1);
  const old = { id: 'old', title: 'C', artist: 'D', year: 1991 };
  let s = createDeck(freshV3(), 'Mío', [...imported.tracks, old]);
  const id = s.selectedId;
  s = setLink(s, id, old.id, 'https://youtu.be/abcdefghijk');
  const r = importV3(exportV3(s));
  assert.equal(
    r.decks.at(-1).tracks[1].youtubeUrl,
    'https://music.youtube.com/watch?v=abcdefghijk',
  );
  assert.throws(
    () => startMatch(s, s.decks.at(-1), config),
    /suficientes/,
  );
  assert.equal(clearHistory(r, id).match, null);
});

test('all official catalogue cards have a safe direct YouTube Music association and stable IDs', () => {
  const s = freshV3();
  assert.deepEqual(s.decks.map((d) => [d.id, d.name]), [['legacy', 'Legacy'], ['hits', 'Hits'], ['generacion1966', 'Generación 66'], ['king-gizzard', 'King Gizzard']]);
  assert.deepEqual(
    s.decks.map((d) => d.tracks.length),
    [999, 300, 368, 1185],
  );
  const ids = new Map(s.decks.flatMap((d) => d.tracks.map((t) => [t.id, t])));
  assert.equal(ids.size, 2167);
  for (const t of ids.values()) assert.ok(playbackLink(t).direct, t.title);
});
test('MusicBrainz JSON import recognises credits, original year and explicit streaming links', () => {
  const d = {
    recordings: [
      {
        id: 'mbid-example',
        title: 'Ejemplo',
        'artist-credit': [{ name: 'Artista' }],
        'first-release-date': '1984-05-01',
        relations: [
          {
            type: 'free streaming',
            url: { resource: 'https://www.youtube.com/watch?v=abcdefghijk' },
          },
        ],
      },
    ],
  };
  const r = validateImport(JSON.stringify(d), () => 'new-id');
  assert.equal(r.tracks[0].artist, 'Artista');
  assert.equal(r.tracks[0].year, 1984);
  assert.equal(r.tracks[0].youtubeUrl, 'https://music.youtube.com/watch?v=abcdefghijk');
});

test('player palette assigns unique colours, preserving all valid explicit choices', () => {
  const s = fixture({ ...config, players: [
    { name: 'Rafa', mode: 'original', color: 'violet' },
    { name: 'Raquel', mode: 'original', color: 'copper' },
  ] });
  assert.deepEqual(s.match.players.map((p) => p.color), ['violet', 'copper']);
  const result = nextTurn(resolveCard(revealCard(lockSlot(s, 1)), {}));
  assert.deepEqual(result.match.players.map((p) => p.color), ['violet', 'copper']);
  assert.deepEqual(importV3(exportV3(result)), result);
});

test('older saved matches receive colours without losing cards, scores or history', () => {
  let s = fixture();
  s = nextTurn(resolveCard(revealCard(lockSlot(s, 1)), { p0: { identity: true } }));
  const old = JSON.parse(JSON.stringify(snapshot(s)));
  for (const p of old.match.players) delete p.color;
  const restored = normalizeV3(old);
  assert.deepEqual(restored, s);
  const oldBackup = JSON.stringify({ format: 'hitsterbrainz-backup', version: 2, state: old });
  assert.deepEqual(importV3(oldBackup), s);
});

test('invalid and duplicate colour data is repaired without dropping a match', () => {
  const s = fixture();
  const raw = JSON.parse(JSON.stringify(snapshot(s)));
  raw.match.players[0].color = 'invalid; color: red';
  raw.match.players[1].color = 'gold';
  const restored = normalizeV3(raw);
  assert.deepEqual(restored.match.players.map((p) => p.color), ['sky', 'gold']);
  assert.deepEqual(restored.history, s.history);
  raw.match.players[0].color = 'gold';
  const deduplicated = normalizeV3(raw);
  assert.deepEqual(deduplicated.match.players.map((p) => p.color), ['gold', 'sky']);
});

test('cooperative colour survives recovery and backup', () => {
  const s = fixture({ coop: true, goal: 5, coopColor: 'mint' });
  assert.equal(s.match.players[0].color, 'mint');
  assert.deepEqual(importV3(exportV3(s)), s);
});

test('only direct tracks survive import, save and restore (120, 103 or zero)', () => {
  for (const count of [120, 103, 0]) {
    const tracks = Array.from({ length: 120 }, (_, i) => ({
      title: 'Prueba ' + i, artist: 'Grupo', year: 2000,
      youtubeUrl: i < count ? 'https://youtu.be/' + String(i).padStart(11, '0')
        : [null, '', 'https://music.youtube.com/search?q=a', 'invalid'][i % 4],
    }));
    const result = validateImport(JSON.stringify({ tracks }), () => crypto.randomUUID());
    assert.equal(result.total, 120);
    assert.equal(result.missingLinks, 120 - count);
    assert.equal(result.tracks.length, count);
    assert.equal(result.errors.length, 0);
    if (!count) continue;
    const saved = importV3(exportV3(createDeck(freshV3(), 'Prueba', result.tracks)));
    const deck = saved.decks.at(-1);
    assert.equal(deck.tracks.length, count);
    assert.ok(deck.tracks.every(t => playbackLink(t).direct));
  }
});

test('legacy decks keep unlinked cards for editing but never deal them', () => {
  const state = freshV3();
  const deck = { ...state.decks[0], tracks: state.decks[0].tracks.slice(0, 4) };
  deck.tracks[0] = { ...deck.tracks[0], youtubeUrl: null };
  assert.equal(pending(state, deck).length, 3);
  assert.throws(() => startMatch(state, deck, { ...config, directOnly: false }), /suficientes/);
});

test('recover a discarded card several turns later, transfer and remove it without charging a second time', () => {
  let s = nextTurn(resolveCard(revealCard(lockSlot(fixture(), 0))));
  s = nextTurn(resolveCard(revealCard(lockSlot(s, 1))));
  const before = s;
  s = correctCard(normalizeV3(snapshot(s)), 't2', 'p1');
  assert.deepEqual(s.match.players[1].cards, ['t2', 't1', 't3']);
  assert.equal(s.match.winner, 'p1');
  assert.deepEqual(s.history, before.history);
  assert.equal(s.match.players[1].tokens, 2);
  s = correctCard(importV3(exportV3(s)), 't2', 'p0');
  assert.equal(s.match.phase, 'place');
  assert.deepEqual(s.match.players.map(p => p.cards), [['t0', 't2'], ['t1', 't3']]);
  s = correctCard(s, 't2', null);
  assert.deepEqual(s.match.players, before.match.players);
  assert.equal(s.match.current, before.match.current);
  assert.deepEqual(s.match.pile, before.match.pile);
});

test('only settled songs are editable, including canjes but excluding skipped and hidden cards', () => {
  let s = skipCard(fixture(), true);
  s = buyCard(correctTokens(s, [3, 5]), 'p0');
  assert.deepEqual(s.match.resolved, ['t4']);
  for (const id of ['t0', 't1', 't2', 't3', 't5']) assert.equal(correctCard(s, id, 'p1'), s);
  assert.equal(correctCard(s, 't4', 'bogus'), s);
  assert.deepEqual(correctCard(s, 't4', 'p1').match.players[1].cards, ['t4', 't1']);
  const inFlight = lockSlot(s, 0);
  assert.equal(correctCard(inFlight, 't4', null), inFlight);
  assert.equal(undoTurn(inFlight), inFlight);
});

test('undo after a successful reto restores both balances, same song and next draw after reload', () => {
  const s = fixture();
  const won = resolveCard(revealCard(addChallenge(lockSlot(s, 0), 'p1', 1)), {p0:{identity:true}});
  assert.equal(won.match.result.wonBy, 'p1');
  assert.deepEqual(won.match.players.map(p => p.tokens), [3, 1]);
  for (const step of [won, nextTurn(won)]) {
    const replay = undoTurn(normalizeV3(snapshot(step)));
    assert.deepEqual(replay.match.players, s.match.players);
    assert.deepEqual(replay.match.pile, s.match.pile);
    assert.equal(replay.match.current, 't2');
    assert.equal(replay.match.turn, 0);
    assert.equal(replay.match.phase, 'place');
    assert.deepEqual(replay.match.challenges, []);
    assert.deepEqual(replay.history, won.history);
    assert.equal(undoTurn(replay), replay);
    assert.deepEqual(nextTurn(resolveCard(revealCard(lockSlot(replay, 1)))).match.current, 't3');
  }
  assert.ok(!validUndo(skipCard(nextTurn(won)).match));
  assert.ok(!validUndo(buyCard(nextTurn(won), 'p0').match));
});

test('final result can be reassigned, reopened or undone', () => {
  let s = resolveCard(revealCard(lockSlot(fixture(), 1)));
  s = nextTurn(s);
  s = correctCard(resolveCard(revealCard(lockSlot(s, 0))), 't3', 'p0');
  assert.equal(s.match.phase, 'finished');
  assert.equal(s.match.result.wonBy, 'p0');
  const reopened = correctCard(s, 't3', null);
  assert.equal(reopened.match.phase, 'result');
  assert.equal(reopened.match.result.wonBy, null);
  assert.equal(reopened.match.winner, null);
  assert.equal(undoTurn(s).match.phase, 'place');
});

test('quesito boundaries, disabled teams, coop loss and recovery', () => {
  const off = fixture({...config, tokens:false});
  assert.equal(correctTokens(off,[1,0]), off);
  const s = fixture({coop:true,goal:3});
  for (const values of [[-1],[6],[1.5],[],[2,3]]) assert.equal(correctTokens(s,values),s);
  const loss = correctTokens(s,[0]);
  assert.equal(loss.match.reason, 'tokens');
  assert.equal(correctTokens(loss,[5]).match.phase, 'place');
});

test('recovery filters hidden cards and malformed undo without discarding the match', () => {
  const s = nextTurn(resolveCard(revealCard(lockSlot(fixture(), 0))));
  s.match.resolved.push(s.match.current, ...s.match.pile, 'bogus');
  s.match.undo.tokens = [-1, 8];
  const restored = normalizeV3(snapshot(s));
  assert.deepEqual(restored.match.resolved,['t2']);
  assert.equal(restored.match.undo,null);
  delete s.match.resolved;
  delete s.match.undo;
  assert.deepEqual(normalizeV3(snapshot(s)).match.resolved, []);
});
