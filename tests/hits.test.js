import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hitsDeck,legacyDeck,hostTrack,freshState,startGame,finishCurrentRound,deckProgress,readState} from '../src/game.js';
test('Hits is a distinct 259-song collection and its QR targets resolve',()=>{
 assert.equal(hitsDeck.name,'Hits');assert.equal(hitsDeck.tracks.length,259);
 assert.equal(new Set(hitsDeck.tracks.map(t=>t.id)).size,259);
 assert.ok(hitsDeck.tracks.some(t=>t.title==='Africa'&&t.artist==='Toto'));
 for(const t of hitsDeck.tracks)assert.equal(hostTrack(t.id)?.title,t.title);
});
test('Hits has independent history even for songs shared with Legacy',()=>{
 let s=startGame(freshState(),hitsDeck,()=>0);s=finishCurrentRound(s,'skipped');
 assert.equal(deckProgress(s,hitsDeck).remaining,258);
 assert.equal(deckProgress(s,legacyDeck).remaining,378);
 const restored=readState({getItem:()=>JSON.stringify(s)});
 assert.equal(deckProgress(restored,hitsDeck).remaining,258);
 assert.equal(restored.decks.filter(d=>d.id==='hits').length,1);
});
