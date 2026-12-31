import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshState, demoDeck, legacyDeck, startGame, recordCurrentTrack, revealCurrentRound, finishCurrentRound, resetDeckHistory, deckProgress, usedTracks, readState, newGame, revealRound, finishRound } from '../src/game.js';
const fixed=()=>0;
test('link/QR access consumes current song and persists between games and reloads',()=>{
 let s=startGame(freshState(),demoDeck,fixed);
 const current=s.game.order[0];
 s=recordCurrentTrack(s);
 assert.equal(recordCurrentTrack(s),s);
 assert.deepEqual(deckProgress(s,demoDeck),{used:1,remaining:3,total:4});
 s=readState({getItem:()=>JSON.stringify(s)});
 assert.equal(s.game.order[0],current);
 s=startGame(s,demoDeck,fixed);
 assert.equal(s.game.order.length,3);
 assert.ok(!s.game.order.includes(current));
});
test('revealing and skipping consume songs, but unused future songs stay available',()=>{
 let s=startGame(freshState(),demoDeck,fixed);
 const [first,second,third,fourth]=s.game.order;
 s=finishCurrentRound(revealCurrentRound(s),'correct');
 s=finishCurrentRound(s,'skipped');
 assert.deepEqual(usedTracks(s,demoDeck.id),[first,second]);
 s=startGame(s,demoDeck,fixed);
 assert.deepEqual(new Set(s.game.order),new Set([third,fourth]));
});
test('only the selected deck is reset; the other game history and active game are preserved',()=>{
 let s=recordCurrentTrack(startGame(freshState(),demoDeck,fixed));
 s=recordCurrentTrack(startGame(s,legacyDeck,fixed));
 const legacyGame=s.game, legacyHistory=usedTracks(s,legacyDeck.id);
 s=resetDeckHistory(s,demoDeck.id);
 assert.equal(deckProgress(s,demoDeck).remaining,4);
 assert.deepEqual(usedTracks(s,legacyDeck.id),legacyHistory);
 assert.equal(s.game,legacyGame);
 s=resetDeckHistory(s,legacyDeck.id);
 assert.equal(s.game,null);
 assert.equal(deckProgress(s,legacyDeck).remaining,999);
});
test('exhausted deck prevents restart until explicit reset; no implicit repetitions',()=>{
 let s=startGame(freshState(),demoDeck,fixed);
 while(s.game.index<s.game.order.length)s=finishCurrentRound(s,'skipped');
 assert.equal(deckProgress(s,demoDeck).remaining,0);
 assert.throws(()=>startGame(s,demoDeck),/No quedan canciones/);
 s=resetDeckHistory(s,demoDeck.id);
 assert.equal(startGame(s,demoDeck,fixed).game.order.length,4);
});
test('migration recovers consumed results and the revealed unfinished round from old state',()=>{
 let old={...freshState(),history:undefined,game:revealRound(finishRound(newGame(demoDeck,fixed),'skipped'))};
 const [first,second]=old.game.order;
 const migrated=readState({getItem:()=>JSON.stringify(old)});
 assert.deepEqual(usedTracks(migrated,demoDeck.id),[first,second]);
 assert.equal(migrated.game.index,1);
});
