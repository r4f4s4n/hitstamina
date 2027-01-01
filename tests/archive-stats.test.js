import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveStats } from '../src/archiveStats.js';

test('archive coverage, timed games, manual scores and recovered songs stay independent',()=>{
  const players=[{id:'p',members:['Ana'],score:10},{id:'q',members:['Rafa'],score:9}];
  const base={players,winner:'p',deckName:'Uno',deckId:'a',sharedIds:[]};
  const real={...base,started:100,ended:60100,sharedIds:['1','2'],events:[
    {type:'turn',year:1994,correct:true,identity:true,earned:true},
    {type:'turn',year:1998,correct:false,rivals:['q'],won:'q'},
    {type:'buy'},{type:'skip'}]};
  const recovered={...base,recovered:true,players:[],winner:null,sharedIds:['1','missing']};
  const personal={...base,deckId:'b',deckName:'Otro',sharedIds:['3'],songs:[{id:'3',year:1970}]};
  const a=archiveStats([real,recovered,personal,{...base,manual:true}],[{id:'a',tracks:[{id:'1',year:1994},{id:'2',year:1998}]}]);
  assert.deepEqual([a.total,a.people,a.wins,a.cards,a.songs,a.dated,a.withList],[4,2,3,57,5,4,3]);
  assert.deepEqual([a.timed,a.time,a.margin,a.logged,a.skips],[1,60000,1,1,1]);
  assert.deepEqual(a.decades,[{year:1970,songs:1,hits:0,turns:0},{year:1990,songs:3,hits:1,turns:2}]);
  assert.deepEqual(a.usage.map(d=>d.count),[3,1]);
  assert.equal(a.play.spent,5);
  assert.equal(a.play.stolen,1);
});
test('no estimated times or competitive margins for untimed cooperative games',()=>{
  const a=archiveStats([{players:[{score:3}],sharedIds:[],coop:true,winner:'p'}],[]);
  assert.equal(a.longest,null);
  assert.equal(a.closest,null);
  assert.equal(a.logged,0);
  assert.equal(archiveStats([],[]).total,0);
});
