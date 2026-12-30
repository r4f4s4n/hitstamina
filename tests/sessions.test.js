import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshState,startGame,finishCurrentRound,recordCurrentTrack,deckProgress,hitsDeck,demoDeck,readState,newGame} from '../src/game.js';
import {exportBackup,parseBackup} from '../src/backup.js';

test('short games use only their own round count, never consume unplayed songs and never repeat across sessions',()=>{
 let state=startGame(freshState(),hitsDeck,()=>0,10);
 const first=[...state.game.order];
 assert.equal(first.length,10);
 assert.equal(deckProgress(state,hitsDeck).used,0);
 for(let i=0;i<10;i++) state=finishCurrentRound(state,'skipped');
 assert.equal(state.game.index,10);
 assert.equal(deckProgress(state,hitsDeck).remaining,249);
 state=startGame(state,hitsDeck,()=>0,20);
 assert.equal(state.game.order.length,20);
 assert.ok(state.game.order.every(id=>!first.includes(id)));
 assert.equal(deckProgress(state,hitsDeck).used,10);
});
test('duration is clamped to available songs; all is backwards compatible',()=>{
 assert.equal(newGame(demoDeck,()=>0,[],10).order.length,4);
 assert.equal(newGame(demoDeck,()=>0,[],Infinity).order.length,4);
 assert.deepEqual(newGame(demoDeck,()=>0),newGame(demoDeck,()=>0,[],Infinity));
 assert.throws(()=>newGame(demoDeck,()=>0,[],0),/Duración/);
 assert.throws(()=>newGame(demoDeck,()=>0,[],2.5),/Duración/);
});
test('limited unfinished sessions survive reload and backup without changing history',()=>{
 let state=startGame(freshState(),hitsDeck,()=>0,10);
 state=finishCurrentRound(state,'skipped');
 state=recordCurrentTrack(state);
 assert.deepEqual(readState({getItem:()=>JSON.stringify(state)}),state);
 assert.deepEqual(parseBackup(exportBackup(state)).state,state);
 state=startGame(state,hitsDeck,()=>0,10);
 assert.equal(state.game.order.length,10);
 assert.equal(deckProgress(state,hitsDeck).used,2);
});
