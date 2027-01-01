import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generacionDeck,hostTrack,freshState,startGame,finishCurrentRound,deckProgress,readState,legacyDeck,hitsDeck} from '../src/game.js';
test('Generación 66 has unique tracks, mostly 1970–1999, and valid DJ targets',()=>{
 const tracks=generacionDeck.tracks;
 assert.equal(generacionDeck.name,'Generación 66');
 assert.equal(new Set(tracks.map(t=>t.id)).size,tracks.length);
 assert.equal(tracks.length,368);
 assert.ok(tracks.filter(t=>t.year>=1970&&t.year<=1999).length/tracks.length>.70);
 for(const t of tracks)assert.equal(hostTrack(t.id)?.title,t.title);
 assert.ok(tracks.some(t=>t.title==='Yo soy aquel'&&t.artist==='Raphael'));
});
test('Legacy v2 migration source preserves Generación per-deck history',()=>{
 let s=startGame(freshState(),generacionDeck,()=>0);s=finishCurrentRound(s,'skipped');
 assert.equal(deckProgress(s,generacionDeck).remaining,generacionDeck.tracks.length-1);
 assert.equal(deckProgress(s,hitsDeck).remaining,hitsDeck.tracks.length);
 assert.equal(deckProgress(s,legacyDeck).remaining,999);
 const restored=readState({getItem:()=>JSON.stringify(s)});
 assert.equal(restored.decks.filter(d=>d.id===generacionDeck.id).length,1);
 assert.equal(deckProgress(restored,generacionDeck).remaining,generacionDeck.tracks.length-1);
});
