import test from 'node:test';
import assert from 'node:assert/strict';
import { freshV3, exportV3, importV3 } from '../src/v3state.js';
import { songAliases, usedForDeck } from '../src/globalHistory.js';
import { shareIndex } from '../src/data/shareIndex.js';
import { shareLinks, readShare, previewShare } from '../src/shareHistory.js';
import { startMatch, markUsed, endMatch, revealWarmup, skipCard, lockSlot, revealCard,
  resolveCard, undoTurn, buyCard, nextTurn } from '../src/timeline.js';

const href = 'https://example.test/hitstamina/?private=hidden#old';
const send = (s, full = false) => shareLinks(s, full, href);
const fragment = (s, full) => new URL(send(s, full).links[0].url).hash;
const play = (s, config = { coop:true, coopName:'Private name', goal:5 }) =>
  startMatch(s, s.decks[1], config, () => .99999);

test('one compact link for all 999, independent of order and without URL parameters', () => {
  const s = freshV3();
  assert.equal(shareIndex.length,999);
  assert.equal(new Set(shareIndex).size,999);
  s.globalHistory = [...s.decks[0].tracks].reverse().map(songAliases);
  const {links,total} = send(s,true);
  assert.equal(links.length,1);
  assert.equal(total,999);
  assert.ok(links[0].url.length < 260);
  assert.ok(!links[0].url.includes('private'));
  assert.equal(readShare(fragment(s,true)).tracks.length,999);
});

test('share only the finished match, union across decks and idempotent on reload', () => {
  const prior = endMatch(markUsed(play(freshV3())));
  const match = play(prior);
  assert.equal(send(match).total,0);
  const finished = endMatch(markUsed(match));
  const hash = fragment(finished);
  assert.equal(send(finished,true).total,4);
  assert.equal(send(finished).total,2);
  assert.ok(!hash.includes('Private'));
  const guest = freshV3();
  const {added,next} = previewShare(guest,hash);
  assert.equal(added,2);
  assert.equal(guest.globalHistory.length,0);
  assert.equal(next.match,null);
  assert.equal(usedForDeck(next,next.decks[0]).size,2);
  assert.equal(usedForDeck(next,next.decks[1]).size,2);
  const restored = importV3(exportV3(next));
  assert.equal(previewShare(restored,hash).next,restored);
  assert.equal(previewShare(restored,fragment(finished,true)).added,2);
});

test('warmup shares only revealed or opened seeds, never hidden reserves', () => {
  const start = play(freshV3(), {players:[{name:'a'},{name:'b'}]});
  assert.equal(send(endMatch(start)).total,0);
  const after = endMatch(revealWarmup(start));
  assert.equal(send(after).total,1);
  assert.equal(readShare(fragment(after)).tracks[0].id,start.match.players[0].cards[0]);
});

test('discard, replay, canje and skip remain distinct without exposing the next song', () => {
  let s = play(freshV3(), {players:[{name:'a',mode:'pro'},{name:'b',mode:'pro'}]});
  s = skipCard(s,true);
  s = skipCard(s);
  s = buyCard(s,'p0');
  const played = resolveCard(revealCard(lockSlot(s,0)));
  const replay = undoTurn(played);
  s = nextTurn(resolveCard(revealCard(lockSlot(replay,0))));
  const done = endMatch(importV3(exportV3(s)));
  const tracks = readShare(fragment(done)).tracks;
  assert.equal(tracks.length,5);
  assert.ok(!tracks.some(t=>t.id===s.match.current));
});

test('import protects active turn across reload and prunes the upcoming pile', () => {
  const s = play(freshV3());
  const from = freshV3();
  const ids = [s.match.current, s.match.pile[0]];
  from.globalHistory = from.decks[1].tracks.filter(t=>ids.includes(t.id)).map(songAliases);
  const next = importV3(exportV3(previewShare(s,fragment(from,true)).next));
  assert.equal(next.match.current,s.match.current);
  assert.deepEqual(next.match.players,s.match.players);
  assert.deepEqual(next.match.pile,s.match.pile.slice(1));
  assert.equal(next.match.round,1);
});

test('custom songs split into independent links and survive without the original deck', () => {
  const s = freshV3();
  s.globalHistory = Array.from({length:69},(_,i)=>['yt:'+String(i).padStart(11,'0')]);
  s.globalHistory.push(['id:obsolete']);
  const {links,omitted} = send(s,true);
  assert.equal(omitted,1);
  assert.equal(links.length,3);
  let guest=freshV3();
  for (const {url} of links.reverse()) guest=previewShare(guest,new URL(url).hash).next;
  assert.equal(guest.globalHistory.length,69);
  assert.equal(importV3(exportV3(guest)).globalHistory.length,69);
});

test('malformed, incomplete and oversized fragments are rejected', () => {
  const hash = fragment(endMatch(play(freshV3())));
  for(const bad of [hash.slice(0,-1),hash+'x',hash.replace('1.s.', '1.g.'),'#escuchadas='+ 'x'.repeat(10000),'#other'])
    assert.throws(()=>readShare(bad));
});

test('King Gizzard sharing keeps the original bitmap and video references together', () => {
  const s = freshV3(), deck = s.decks[3];
  const shared = deck.tracks.find(t=>shareIndex.includes(t.id));
  const ids = [deck.tracks[0].id, shared.id];
  const hash = fragment({...s,match:{deckId:deck.id,phase:'finished',sharedIds:ids}});
  assert.equal(readShare(hash).label,'King Gizzard');
  const {added,next} = previewShare(freshV3(),hash);
  assert.equal(added,2);
  assert.equal(usedForDeck(next,deck).size,2);
  assert.equal(usedForDeck(next,s.decks[0]).size,1);
});
