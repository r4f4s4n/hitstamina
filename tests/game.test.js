import { test } from 'node:test';
import assert from 'node:assert/strict';
import { qobuzTrackLink, normalizeTrack, importTracks, newGame, revealRound, finishRound, demoDeck, readState, STORAGE_KEY, freshState, startGame, revealCurrentRound, finishCurrentRound } from '../src/game.js';
const a = {title:'Canción', artist:'Artista', year:1999, url:'https://open.qobuz.com/track/123'};
test('validates and canonicalizes track-only URLs', () => {
  assert.deepEqual(qobuzTrackLink('https://open.qobuz.com/track/123?utm_source=x'), {id:'123',url:'https://open.qobuz.com/track/123'});
  assert.deepEqual(qobuzTrackLink('https://play.qobuz.com/album/foo123?track=123&x=1'), {id:'123',url:'https://play.qobuz.com/album/foo123?track=123'});
  for(const bad of ['javascript:alert(1)','http://open.qobuz.com/track/1','https://qobuz.com.evil.test/track/1','https://user@open.qobuz.com/track/1','https://open.qobuz.com/playlist/1','https://open.qobuz.com/track/abc']) assert.equal(qobuzTrackLink(bad),null);
});
test('accepts Soundiiz track metadata and Qobuz platform IDs', () => {
  assert.deepEqual(normalizeTrack({title:'Hit',artist:'Artist',releasedDate:'2001-02-01',platform:'qobuz',trackId:'42'}),{title:'Hit',artist:'Artist',year:2001,album:'',id:'42',url:'https://open.qobuz.com/track/42'});
  assert.throws(()=>normalizeTrack({title:'Hit',artist:'Artist',platform:'spotify',trackId:'42'}));
});
test('parses quoted CSV, handles BOM and duplicates, reports invalid rows',()=>{
  const r=importTracks('\uFEFFtitle;artist;year;url\n"A; B";"A ""B""";1988;https://open.qobuz.com/track/123\nOther;Name;1990;https://open.qobuz.com/track/123\nBad;Test;1990;https://example.com/');
  assert.equal(r.tracks.length,1); assert.equal(r.tracks[0].title,'A; B'); assert.equal(r.tracks[0].artist,'A "B"'); assert.equal(r.errors.length,2);
});
test('JSON import with unknown year and malformed rows',()=>{
  assert.equal(importTracks(JSON.stringify({tracks:[{...a,year:''}]})).tracks[0].year,null);
  assert.throws(()=>importTracks('[]')); assert.throws(()=>importTracks('{"tracks":null}'));
});
test('each song appears once even when skipped, and scoring requires reveal',()=>{
  let g=newGame(demoDeck,()=>0); const ids=g.order;
  assert.equal(new Set(ids).size,demoDeck.tracks.length);
  assert.throws(()=>finishRound(g,'correct')); g=finishRound(g,'skipped'); g=finishRound(revealRound(g),'correct');
  while(g.index<g.order.length) g=finishRound(revealRound(g),'incorrect');
  assert.deepEqual(g.results.map(r=>r.id),ids); assert.equal(g.results.length,ids.length); assert.equal(finishRound(g,'skipped'),g);
});
test('game state restores after reload and corrupt storage falls back',()=>{
  const state=finishCurrentRound(revealCurrentRound(startGame(freshState(),demoDeck,()=>0)),'correct');
  const storage = {getItem:k=>k===STORAGE_KEY?JSON.stringify(state):null};
  assert.deepEqual(readState(storage),state);
  assert.deepEqual(readState({getItem:()=>'{invalid'}),freshState());
});
