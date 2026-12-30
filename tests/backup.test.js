import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshState,startGame,finishCurrentRound,recordCurrentTrack,readState,STORAGE_KEY,hitsDeck,normalizeTrack} from '../src/game.js';
import {exportBackup,parseBackup,restoreBackup,backupSummary} from '../src/backup.js';

const own={id:'deck-test',name:'Mi mazo',tracks:[normalizeTrack({title:'T1',artist:'A1',year:1990,url:'https://open.qobuz.com/track/1'}),normalizeTrack({title:'T2',artist:'A2',url:'https://open.qobuz.com/track/2'})]};
function fixture(){
 let state=freshState();
 state={...state,decks:[...state.decks,own]};
 state=startGame(state,hitsDeck,()=>0);state=finishCurrentRound(state,'skipped');
 state=startGame(state,own,()=>0);state=recordCurrentTrack(state);
 return state;
}
const modify=(state,change)=>{const backup=JSON.parse(exportBackup(state));change(backup);return JSON.stringify(backup);};

test('backup round trip restores own decks, per-deck history, selection and unfinished round',()=>{
 const state=fixture();const raw=exportBackup(state,new Date('2026-12-30T00:00:00Z'));
 assert.equal(JSON.parse(raw).state.decks.length,1);
 const result=parseBackup(raw);
 assert.deepEqual(result.state,state);
 assert.deepEqual(result.summary,backupSummary(state));
 assert.equal(result.summary.usedTracks,2);
});
test('empty own deck and completed game are preserved',()=>{
 let state={...fixture(),decks:[...fixture().decks,{id:'empty',name:'Vacío',tracks:[]}]};
 state=finishCurrentRound(state,'skipped');state=finishCurrentRound(state,'skipped');
 assert.deepEqual(parseBackup(exportBackup(state)).state,state);
});
test('rejects unknown format, invalid JSON, duplicates, incompatible IDs or unsafe links',()=>{
 const state=fixture();
 for(const bad of ['{','[]','{"format":"other","version":1}'])assert.throws(()=>parseBackup(bad));
 for(const change of [
  b=>b.version=2,
  b=>b.state.decks.push(b.state.decks[0]),
  b=>b.state.decks[0].id='legacy',
  b=>b.state.decks[0].id='__proto__',
  b=>b.state.decks[0].id=' deck-test ',
  b=>b.state.decks[0].tracks[0].url='javascript:alert(1)',
  b=>b.state.decks[0].tracks[0].url='https://invalid.example/track/1',
  b=>b.state.history['deck-test']=['not-a-track'],
  b=>b.state.history['deck-test']=['1','1'],
  b=>b.state.game.order.push(b.state.game.order[0]),
  b=>b.state.game.index=99,
  b=>b.state.game.revealed='yes',
  b=>b.state.selectedId='missing',
 ])assert.throws(()=>parseBackup(modify(state,change)));
});
test('restore only writes on deliberate action, and a quota failure cannot mutate old storage',()=>{
 const current=fixture();const parsed=parseBackup(exportBackup(current));
 let saved='old';
 const storage={setItem(key,value){assert.equal(key,STORAGE_KEY);saved=value;}};
 assert.equal(saved,'old');
 assert.equal(restoreBackup(storage,parsed.state),parsed.state);
 assert.deepEqual(readState({getItem:()=>saved}),current);
 const before=saved;
 assert.throws(()=>restoreBackup({setItem(){throw Error('quota');}},parsed.state),/quota/);
 assert.equal(saved,before);
});

test('export ignores orphaned history entries from a deleted song or mazo',()=>{
 const state=fixture();state.history={...state.history,'deck-test':[...state.history['deck-test'],'removed'],deleted:['9']};
 const restored=parseBackup(exportBackup(state));
 assert.equal(restored.summary.usedTracks,2);
 assert.ok(!restored.state.history.deleted);
 assert.ok(!restored.state.history['deck-test'].includes('removed'));
});
