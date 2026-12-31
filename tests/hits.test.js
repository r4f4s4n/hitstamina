import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hitsDeck,legacyDeck,hostTrack,freshState,startGame,finishCurrentRound,deckProgress,readState} from '../src/game.js';
test('Hits is a distinct 300-song collection and its QR targets resolve',()=>{
 assert.equal(hitsDeck.name,'Hits');assert.equal(hitsDeck.tracks.length,300);
 assert.equal(new Set(hitsDeck.tracks.map(t=>t.id)).size,300);
 assert.ok(hitsDeck.tracks.some(t=>t.title==='Africa'&&t.artist==='Toto'));
 for(const t of hitsDeck.tracks)assert.equal(hostTrack(t.id)?.title,t.title);
});
test('Legacy v2 migration source preserves original per-deck history',()=>{
 let s=startGame(freshState(),hitsDeck,()=>0);s=finishCurrentRound(s,'skipped');
 assert.equal(deckProgress(s,hitsDeck).remaining, hitsDeck.tracks.length - 1);
 assert.equal(deckProgress(s,legacyDeck).remaining,999);
 const restored=readState({getItem:()=>JSON.stringify(s)});
 assert.equal(deckProgress(restored,hitsDeck).remaining, hitsDeck.tracks.length - 1);
 assert.equal(restored.decks.filter(d=>d.id==='hits').length,1);
});
