import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generacionDeck,hostTrack,freshState,startGame,finishCurrentRound,deckProgress,readState,legacyDeck,hitsDeck} from '../src/game.js';
test('Generación 1966 has unique tracks, mostly 1970–1999, and valid DJ targets',()=>{
 const tracks=generacionDeck.tracks;
 assert.equal(generacionDeck.name,'Generación 1966');
 assert.equal(new Set(tracks.map(t=>t.id)).size,tracks.length);
 assert.ok(tracks.length>=300);
 assert.ok(tracks.filter(t=>t.year>=1970&&t.year<=1999).length/tracks.length>.70);
 for(const t of tracks)assert.equal(hostTrack(t.id)?.title,t.title);
 assert.ok(tracks.some(t=>t.title==='Yo soy aquel'&&t.artist==='Raphael'));
});
test('new deck survives updates and its used history remains separate',()=>{
 let s=startGame(freshState(),generacionDeck,()=>0);s=finishCurrentRound(s,'skipped');
 assert.equal(deckProgress(s,generacionDeck).remaining,generacionDeck.tracks.length-1);
 assert.equal(deckProgress(s,hitsDeck).remaining,259);
 assert.equal(deckProgress(s,legacyDeck).remaining,378);
 const restored=readState({getItem:()=>JSON.stringify(s)});
 assert.equal(restored.decks.filter(d=>d.id===generacionDeck.id).length,1);
 assert.equal(deckProgress(restored,generacionDeck).remaining,generacionDeck.tracks.length-1);
});
