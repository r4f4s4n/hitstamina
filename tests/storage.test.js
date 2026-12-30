import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshState,startGame,finishCurrentRound,recordCurrentTrack,normalizeTrack,hitsDeck,demoDeck,readState,STORAGE_KEY} from '../src/game.js';
import {persistentSnapshot,serializeState,saveState} from '../src/storage.js';
import {exportBackup,parseBackup} from '../src/backup.js';

const own={id:'own',name:'Personal',tracks:[normalizeTrack({title:'Track',artist:'Artist',year:1990,url:'https://open.qobuz.com/track/1'})]};
function fixture(){
 let state={...freshState(),decks:[...freshState().decks,own]};
 state=finishCurrentRound(startGame(state,hitsDeck,()=>0,10),'skipped');
 return recordCurrentTrack(state);
}

test('compact storage round trip retains custom decks, active game and per-deck history',()=>{
 const state=fixture();
 const compact=serializeState(state);
 assert.deepEqual(JSON.parse(compact).decks.map(deck=>deck.id),['demo','own']);
 assert.ok(compact.length<JSON.stringify(state).length*.05);
 assert.deepEqual(readState({getItem:()=>compact}),state);
 assert.deepEqual(readState({getItem:()=>JSON.stringify(state)}),state);
 assert.deepEqual(parseBackup(exportBackup(state)).state,state);
});

test('legacy-compatible demo selection and game survive compact storage',()=>{
 const state=recordCurrentTrack(startGame(freshState(),demoDeck,()=>0));
 assert.deepEqual(readState({getItem:()=>serializeState(state)}),state);
 assert.deepEqual(persistentSnapshot(state,{includeDemo:false}).decks,[]);
});

test('save writes immediately, skips identical snapshots and preserves storage on write error',()=>{
 let data=null,writes=0,fail=false;
 const storage={getItem:key=>{assert.equal(key,STORAGE_KEY);return data},setItem(key,value){assert.equal(key,STORAGE_KEY);if(fail)throw Error('quota');writes++;data=value;}};
 const state=fixture();
 assert.equal(saveState(storage,state),data);
 assert.equal(writes,1);
 saveState(storage,state);assert.equal(writes,1);
 const before=data;fail=true;
 assert.throws(()=>saveState(storage,finishCurrentRound(state,'skipped')),/quota/);
 assert.equal(data,before);
});

test('orphaned history is removed without touching valid histories or source state',()=>{
 const state=fixture();
 state.history={...state.history,hits:[...state.history.hits,'unknown'],deleted:['1']};
 const snapshot=persistentSnapshot(state);
 assert.ok(!snapshot.history.hits.includes('unknown'));
 assert.ok(!snapshot.history.deleted);
 assert.ok(state.history.hits.includes('unknown'));
 assert.deepEqual(snapshot.history.hits,fixture().history.hits);
});
