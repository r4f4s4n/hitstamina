import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshState,normalizeTrack,normalizeSavedState,readState,startGame,finishCurrentRound,revealCurrentRound,recordCurrentTrack,demoDeck,hitsDeck,legacyDeck} from '../src/game.js';

const track = id => normalizeTrack({title:'T'+id,artist:'Artist',year:1999,url:'https://open.qobuz.com/track/'+id});
const own = {id:'custom',name:'Personal',tracks:[track(11),track(12)]};
const other = {id:'other',name:'Otro',tracks:[track(22)]};
const loaded = value => readState({getItem:()=>JSON.stringify(value)});

test('one damaged row or deck cannot wipe independent saved decks, game or history',()=>{
 let state={...freshState(),decks:[...freshState().decks,own,other]};
 state=finishCurrentRound(startGame(state,hitsDeck,()=>0),'skipped');
 state=recordCurrentTrack(startGame(state,other,()=>0));
 const broken={...state,decks:[null,{id:'bad',name:'Bad',tracks:null},...state.decks.map(d=>d.id===own.id?{...d,tracks:[d.tracks[0],null,{title:'broken'}]}:d)]};
 const result=loaded(broken);
 assert.deepEqual(result.decks.find(d=>d.id===own.id).tracks,[own.tracks[0]]);
 assert.deepEqual(result.decks.find(d=>d.id===other.id),other);
 assert.deepEqual(result.history,state.history);
 assert.deepEqual(result.game,state.game);
 assert.equal(result.selectedId,other.id);
});

test('built-in catalogues are canonical and purposefully empty own decks survive',()=>{
 const state=loaded({version:2,decks:[{id:'hits',name:'broken',tracks:[]},{id:'demo',name:'broken'},own,own,{id:'empty',name:'Empty',tracks:[]},{id:'__proto__',name:'Bad',tracks:[]},{...own,id:'constructor'}],selectedId:'missing'});
 assert.deepEqual(state.decks,[...freshState().decks,own,{id:'empty',name:'Empty',tracks:[]}]);
 assert.equal(state.selectedId,hitsDeck.id);
});

test('duplicate track IDs are deduplicated and invalid histories are isolated',()=>{
 const raw={version:2,decks:[{...own,tracks:[track(11),track(11),track(12)]}],selectedId:own.id,history:{custom:['11','11','missing'],hits:null,legacy:[legacyDeck.tracks[0].id]}};
 const result=loaded(raw);
 assert.deepEqual(result.decks.at(-1),own);
 assert.deepEqual(result.history,{custom:['11'],legacy:[legacyDeck.tracks[0].id]});
});

test('invalid game recovers completed and revealed current tracks, but not future songs',()=>{
 let state={...freshState(),decks:[...freshState().decks,own]};
 state=startGame(state,hitsDeck,()=>0);
 state=finishCurrentRound(state,'skipped');
 state=revealCurrentRound(state);
 const [first,second,third]=state.game.order;
 const raw={...state,history:undefined,game:{...state.game,order:[...state.game.order.slice(0,2),'missing',...state.game.order.slice(3)]}};
 const result=loaded(raw);
 assert.equal(result.game,null);
 assert.deepEqual(result.history.hits,[first,second]);
 assert.ok(!result.history.hits.includes(third));
});

test('null result in a broken game does not erase the other deck histories',()=>{
 const state=finishCurrentRound(startGame(freshState(),demoDeck,()=>0),'skipped');
 const history={...state.history,hits:[hitsDeck.tracks[0].id]};
 const result=loaded({...state,history,game:{...state.game,results:[null]}});
 assert.equal(result.game,null);
 assert.deepEqual(result.history,history);
});

test('missing deck array can still recover official deck game and history',()=>{
 const state=recordCurrentTrack(startGame(freshState(),demoDeck,()=>0));
 const result=loaded({...state,decks:null});
 assert.deepEqual(result,state);
 assert.deepEqual(normalizeSavedState(null),freshState());
 assert.deepEqual(loaded({version:100,decks:[]}),freshState());
 assert.deepEqual(readState({getItem(){throw Error('disabled');}}),freshState());
});

test('normalization is idempotent and preserves a valid completed game',()=>{
 let state=startGame(freshState(),demoDeck,()=>0);
 while(state.game.index<state.game.order.length)state=finishCurrentRound(state,'skipped');
 assert.deepEqual(normalizeSavedState(state),state);
 assert.deepEqual(normalizeSavedState(normalizeSavedState(state)),state);
});
