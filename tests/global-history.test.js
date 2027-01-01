import test from 'node:test';
import assert from 'node:assert/strict';
import { freshV3, normalizeV3, snapshot, exportV3, importV3, createDeck, editCustomTrack, setLink } from '../src/v3state.js';
import { globalKeys, historyForState, songIsUsed, usedForDeck } from '../src/globalHistory.js';
import { startMatch, markUsed, activeSongId, pending, clearHistory, skipCard, resetDeck, lockSlot, addChallenge } from '../src/timeline.js';
import { deleteCustomDeck, removeCustomTrack } from '../src/libraryActions.js';
import { createV3Session } from '../src/v3storage.js';

const config = { coop: true, coopName: 'Prueba', goal: 3 };
const fixed = () => .99999;
const find = (state, id) => state.decks.find(d => d.id === id);
const recording = (i, overrides = {}) => ({
  id: 'song-'+i, title: 'Control '+i, artist: 'Grupo de prueba', year: 2000+i,
  youtubeUrl: 'https://youtu.be/'+String(i).padStart(11,'0'), ...overrides
});
const play = (state, deck) => startMatch(state, deck, config, fixed);
const has = (state, deck, id) => pending(state,deck).some(t=>t.id===id);

test('the official catalog consumes shared recordings globally and never consumes the unplayed pile', () => {
  let s = freshV3();
  const hits = find(s,'hits'), legacy = find(s,'legacy'), gen = find(s,'generacion1966');
  s = play(s,hits);
  const seed = s.match.players[0].cards[0], untouched = s.match.pile.at(-1), current = activeSongId(s.match);
  assert.equal(has(s,legacy,seed),false);
  assert.equal(has(s,legacy,untouched),true);
  s = markUsed(s);
  assert.equal(has(s,legacy,current),false);
  assert.equal(usedForDeck(s,legacy).size,2);
  assert.equal(pending(s,hits).length,298);
  assert.equal(pending(s,legacy).length,997);
  assert.equal(pending(s,gen).length,gen.tracks.length-gen.tracks.filter(t=>[seed,current].includes(t.id)).length);
  const next = play(s,legacy);
  assert.ok([next.match.current,...next.match.pile,...next.match.players[0].cards].every(id=>![seed,current].includes(id)));
  assert.equal(historyForState(next).length,3);
  assert.equal(has(next,legacy,untouched),true);
});

test('different IDs, accents/punctuation, direct URLs and recording MBIDs identify shared tracks', () => {
  const mbid = '00000000-0000-4000-8000-000000000001';
  const original = recording(1,{title:'L.A. Woman',artist:'The Doors',mbid});
  const variants = [
    recording(2,{title:'LA Woman',artist:'THE DÓORS'}),
    recording(3,{youtubeUrl:original.youtubeUrl}),
    recording(4,{mbid}),
    recording(5,{title:'L.A. Woman',artist:'Otro artista'}),
  ];
  let s = createDeck(freshV3(),'A',[original,recording(6),recording(7),recording(8)]);
  const a = s.decks.at(-1);
  s = play(s,a);
  s = createDeck(s,'B',variants);
  const b = s.decks.at(-1);
  assert.deepEqual(pending(s,b).map(t=>t.id),['song-5']);
  assert.deepEqual([...usedForDeck(s,b)], ['song-2','song-3','song-4']);
});

test('global history survives deleting songs and decks, restoring backup and reimporting a song', () => {
  let s = createDeck(freshV3(),'A',[recording(1),recording(2),recording(3),recording(4)]);
  const a = s.decks.at(-1);
  s = play(s,a);
  s = removeCustomTrack(s,a.id,'song-1',{allowClose:true});
  s = deleteCustomDeck(s,a.id);
  s = importV3(exportV3(s));
  assert.equal(historyForState(s).length,1);
  s = createDeck(s,'Reimportado',[recording(1,{id:'nuevo-id'}),recording(2)]);
  assert.deepEqual(pending(s,s.decks.at(-1)).map(t=>t.id),['song-2']);
  s = clearHistory(s);
  assert.deepEqual(s.history,{});
  assert.deepEqual(s.globalHistory,[]);
  assert.equal(s.match,null);
  assert.equal(pending(s,s.decks.at(-1)).length,2);
  assert.equal(pending(s,find(s,'legacy')).length,999);
});

test('an old history map and backup migrate to one global history without double counting', () => {
  const s = freshV3();
  const hit = find(s,'hits').tracks[0];
  const old = snapshot(s);
  delete old.globalHistory;
  old.history = { hits:[hit.id], legacy:[hit.id] };
  const migrated = normalizeV3(old);
  assert.equal(migrated.globalHistory.length,1);
  assert.equal(has(migrated,find(migrated,'legacy'),hit.id),false);
  assert.equal(has(migrated,find(migrated,'hits'),hit.id),false);
  const encoded = JSON.stringify({format:'hitsterbrainz-backup',version:2,state:old});
  assert.deepEqual(importV3(encoded),migrated);
  assert.deepEqual(importV3(exportV3(migrated)),migrated);
});

test('global reset is explicit, clears every deck and the current match, and persists', () => {
  let s = play(freshV3(),freshV3().decks[1]);
  s = skipCard(s,true);
  const data = new Map([['hitsterbrainz.v3',JSON.stringify(snapshot(s))]]);
  const storage = { getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v) };
  const session = createV3Session(()=>storage);
  assert.ok(session.getState().globalHistory.length > 0);
  assert.equal(session.update(clearHistory).status,'saved');
  const current = createV3Session(()=>storage).getState();
  assert.equal(current.match,null);
  assert.deepEqual(current.globalHistory,[]);
  assert.deepEqual(current.decks.map(d=>pending(current,d).length),[999,300,368,1185]);
});

test('corrections retain original and updated identity aliases; unsafe history backups are rejected', () => {
  let s = createDeck(freshV3(),'A',[recording(1),recording(2),recording(3),recording(4)]);
  const a=s.decks.at(-1);
  s=play(s,a);
  s=editCustomTrack(s,a.id,'song-1',{title:'Título corregido'});
  s=setLink(s,a.id,'song-1','https://youtu.be/zzzzzzzzzzz');
  s=deleteCustomDeck(s,a.id);
  const old=recording(1,{id:'old'});
  const renamed=recording(11,{title:'Título corregido'});
  const relinked=recording(12,{youtubeUrl:'https://youtu.be/zzzzzzzzzzz'});
  const keys=globalKeys(s);
  assert.ok([old,renamed,relinked].every(t=>songIsUsed(keys,t)));
  assert.equal(historyForState(s).length,1);
  const bad=JSON.parse(exportV3(s));
  bad.state.globalHistory.push(['invalid']);
  assert.throws(()=>importV3(JSON.stringify(bad)),/incompatible/);
});

test('old saved match loses only future reservations that have already sounded in another deck', () => {
  let s = play(freshV3(),freshV3().decks[1]);
  const duplicate = s.match.pile[0], original = s.match.current;
  const old = snapshot(s);
  delete old.globalHistory;
  old.history.legacy = [duplicate];
  s = normalizeV3(old);
  assert.equal(s.match.current,original);
  assert.ok(!s.match.pile.includes(duplicate));
  assert.equal(has(s,find(s,'hits'),duplicate),false);
});

test('editing a future reserved song to a consumed recording removes it from the current pile', () => {
  let s=createDeck(freshV3(),'A',[recording(1),recording(2),recording(3),recording(4),recording(5)]);
  const deck=s.decks.at(-1);
  s=play(s,deck);
  const seedId=s.match.players[0].cards[0], duplicate=s.match.pile[0];
  const seed=deck.tracks.find(t=>t.id===seedId);
  s=setLink(s,deck.id,duplicate,seed.youtubeUrl);
  assert.ok(!s.match.pile.includes(duplicate));
  assert.equal(usedForDeck(s,find(s,deck.id)).has(duplicate),true);
  assert.equal(s.match.players[0].cards[0],seedId);
});

test('old current reservation already played elsewhere is replaced without losing the turn', () => {
  let s = play(freshV3(),freshV3().decks[1]);
  const duplicate = s.match.current, replacement = s.match.pile[0];
  const old = snapshot(s);
  delete old.globalHistory;
  old.history.legacy = [duplicate];
  s = normalizeV3(old);
  assert.equal(s.match.current,replacement);
  assert.equal(s.match.phase,'place');
  assert.equal(s.match.round,old.match.round);
  assert.deepEqual(s.match.players,old.match.players);
  assert.ok(!s.history.hits.includes(duplicate));
  assert.equal(has(s,find(s,'hits'),duplicate),false);
  assert.deepEqual(normalizeV3(snapshot(s)),s);
});

test('old current already opened in its saved match is preserved', () => {
  let s = play(freshV3(),freshV3().decks[1]);
  s = markUsed(s);
  const old = snapshot(s);
  delete old.globalHistory;
  old.history.legacy = [s.match.current];
  const restored = normalizeV3(old);
  assert.equal(restored.match.current,s.match.current);
  assert.deepEqual(restored.match.players,s.match.players);
});

test('an old untouched current with no remaining cards ends rather than repeats', () => {
  const s = play(freshV3(),freshV3().decks[1]);
  const old = snapshot(s);
  delete old.globalHistory;
  old.history.legacy = [s.match.current,...s.match.pile];
  const restored = normalizeV3(old);
  assert.equal(restored.match.phase,'finished');
  assert.equal(restored.match.reason,'exhausted');
  assert.equal(restored.match.pile.length,0);
  assert.deepEqual(normalizeV3(snapshot(restored)),restored);
});

test('migration replaces a never-opened reservation while preserving warmup, and refunds an abandoned challenge', () => {
  const fresh=freshV3(), deck=find(fresh,'hits');
  const warmup=startMatch(fresh,deck,{players:[{name:'A',mode:'original'},{name:'B',mode:'original'}],goal:3,tokens:true},fixed);
  const old=snapshot(warmup);
  delete old.globalHistory;
  old.history.legacy=[warmup.match.current];
  const recovered=normalizeV3(old);
  assert.equal(recovered.match.phase,'warmup');
  assert.equal(recovered.match.turn,warmup.match.turn);
  assert.deepEqual(recovered.match.players,warmup.match.players);
  assert.equal(recovered.match.current,warmup.match.pile[0]);

  let advanced=startMatch(fresh,deck,{players:[{name:'A',mode:'pro'},{name:'B',mode:'pro'}],goal:3,tokens:true},fixed);
  advanced=lockSlot(advanced,0);
  const rival=advanced.match.players.find(p=>p.id!==advanced.match.players[advanced.match.turn].id);
  advanced=addChallenge(advanced,rival.id,1);
  assert.equal(advanced.match.challenges.length,1);
  const oldChallenge=snapshot(advanced);
  delete oldChallenge.globalHistory;
  oldChallenge.history.legacy=[advanced.match.current];
  const reset=normalizeV3(oldChallenge);
  assert.equal(reset.match.phase,'place');
  assert.equal(reset.match.slot,null);
  assert.equal(reset.match.challenges.length,0);
  assert.equal(reset.match.players.find(p=>p.id===rival.id).tokens,rival.tokens);
  assert.equal(reset.match.turn,advanced.match.turn);
});

test('resetting one deck preserves other decks, archives, shares and unrelated saved matches',()=>{
  const base=freshV3(), [legacy,hits]=base.decks;
  const played=markUsed(play(base,hits));
  const other=resetDeck(played,legacy.id);
  assert.equal(other.match,played.match);
  assert.equal(other.globalHistory,played.globalHistory);
  assert.equal(other.archive,played.archive);
  assert.equal(pending(other,legacy).length,999);
  assert.equal(pending(other,hits).length,298);
  const both=resetDeck(other,hits.id);
  assert.equal(both.match,null);
  assert.equal(pending(both,hits).length,300);
  const resumed=importV3(exportV3(play(both,hits)));
  assert.equal(resumed.match.current,hits.tracks[1].id);
  assert.equal(pending(resumed,legacy).length,998);
  assert.equal(pending(resumed,hits).length,299);
  const replayed=markUsed(resumed);
  assert.deepEqual(replayed.replays,{});
  assert.equal(pending(replayed,legacy).length,997);
  assert.equal(pending(replayed,hits).length,298);
  assert.deepEqual(clearHistory(other).replays,{});
});

test('one-deck replay survives reload and is consumed across imported aliases',()=>{
  const base=freshV3(), [,hits]=base.decks;
  const played=markUsed(play(base,hits));
  const custom=createDeck(played,'Otra copia',hits.tracks.slice(0,5).map((t,i)=>({...t,id:'copy-'+i})));
  const copy=custom.decks.at(-1);
  const local=normalizeV3(snapshot(resetDeck(custom,copy.id)));
  assert.equal(pending(local,copy).length,5);
  assert.equal(pending(local,hits).length,298);
  assert.deepEqual(deleteCustomDeck(local,copy.id).replays,{});
  assert.deepEqual(removeCustomTrack(local,copy.id,'copy-1').replays[copy.id],['copy-0']);
  const both=resetDeck(local,hits.id);
  assert.equal(pending(play(both,copy),hits).length,299);
  const broken=JSON.parse(exportV3(local));
  broken.state.replays[copy.id].push('unknown');
  assert.throws(()=>importV3(JSON.stringify(broken)));
});
