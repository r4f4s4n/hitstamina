import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshV3, snapshot, exportV3, importV3, V3_KEY } from '../src/v3state.js';
import { createV3Session } from '../src/v3storage.js';
import { filteredRanking, rankPeople, saveEntry, rematch, performance } from '../src/matchArchive.js';
import { inspectGames, recoveredEntries } from '../src/recoverGames.js';
import { correctCard, startMatch, clearHistory, correctTokens, buyCard, nextTurn, resolveCard, revealCard, lockSlot, undoTurn, endMatch } from '../src/timeline.js';
import { shareLinks } from '../src/shareHistory.js';

const config = {players:[{name:'Sol',members:['Ana','Fran']},{name:'Luna',members:['Eli']}],goal:3,tokens:false};
const play = s => startMatch(s,s.decks[2],config,()=>.9999);
const turn = s => resolveCard(revealCard(lockSlot(s,0)));
function session(raw=null) {
  const store = {getItem:k=>k===V3_KEY ? raw : null,setItem:(k,v)=>{raw=v;}};
  return {...createV3Session(()=>store),raw:()=>JSON.parse(raw)};
}

test('archive a finished game once, update members and keep results through clear, export and rematch',()=>{
  const s=session();
  s.update(play);
  s.update(endMatch);
  const old = s.getState().archive[0];
  assert.ok(old.started && old.ended);
  s.update(a=>saveEntry(a,{...old,title:'Fiesta',players:old.players.map(p=>({...p,members:[p.name]}))}));
  assert.equal(s.getState().archive.length,1);
  assert.equal(s.getState().archive[0].title,'Fiesta');
  s.update(clearHistory);
  const restored = importV3(exportV3(s.getState()));
  assert.equal(restored.archive.length,1);
  assert.equal(restored.globalHistory.length,0);
  assert.deepEqual(rematch(restored.archive[0]).players[0].members,['Sol']);
});

test('ranking counts people once per competitive win and ignores unfinished and cooperative entries',()=>{
  const records=['p0','p0','p1',null,'p1'].map((winner,i)=>({
    id:String(i),date:'2027-01-01',players:play(freshV3()).match.players,deckName:'Generación 66',winner,coop:i===4
  }));
  const ana=rankPeople(records).find(p=>p.name==='Ana');
  assert.equal(ana.wins,2);
  assert.equal(ana.played,3);
  assert.equal(ana.best,2);
  assert.equal(ana.partners.get('fran').count,2);
  assert.equal(ana.rivals.get('eli').count,1);
  assert.throws(()=>saveEntry(freshV3(),{players:[{members:[' Ana ']},{members:['ana']}]}));
});

test('reopening a win removes it from ranking and repeating it preserves a single result',()=>{
  const s=session();
  s.update(a=>startMatch(a,a.decks[1],{...config,tokens:true,players:config.players.map(p=>({...p,mode:'pro'}))}));
  s.update(a=>buyCard(a,'p0'));
  s.update(a=>correctTokens(a,[3,3]));
  s.update(a=>buyCard(a,'p0'));
  const r=s.getState().archive[0];
  assert.equal(rankPeople([r])[0].wins,1);
  assert.equal(performance(r.events,'p0').spent,6);
  assert.equal(performance(r.events,'p0').purchased,2);
  s.update(a=>correctCard(a,r.sharedIds.at(-1),null));
  assert.equal(s.getState().archive.length,0);
  s.update(a=>correctCard(a,r.sharedIds.at(-1),'p0'));
  assert.equal(s.getState().archive.length,1);
  assert.equal(s.getState().archive[0].id,r.id);
});

test('undo removes the old turn from statistics and members never change sharing URLs',()=>{
  const a=turn(play(freshV3()));
  assert.equal(performance(a.match.events).turns,1);
  assert.equal(performance(undoTurn(a).match.events).turns,0);
  const b=endMatch(a);
  const share=s=>shareLinks(s,false,'https://example.test/').links[0].url;
  assert.equal(share(b),share({...b,match:{...b.match,players:[]}}));
});

function legacy() {
  let s=endMatch(turn(play(freshV3())));
  s=endMatch(turn(nextTurn(turn(play(s)))));
  const raw=snapshot(s);
  for(const field of ['sharedIds','undo','events','archiveId','started','resolved'])delete raw.match[field];
  delete raw.archive;
  delete raw.globalHistory;
  return raw;
}
test('legacy recovery preserves the original state, requires confirmation, never guesses scores or duplicates',()=>{
  const raw=legacy();
  const s=session(JSON.stringify(raw));
  const parsed=inspectGames(s.getState());
  assert.equal(parsed.split,true);
  assert.equal(parsed.cut,3);
  assert.equal(s.raw().archive,undefined);
  const records=recoveredEntries(s.getState(),true);
  assert.deepEqual(records[1].players,[]);
  assert.equal(records[0].sharedIds.length,4);
  assert.equal(records[1].sharedIds.length,3);
  s.update(a=>({...a,archive:records}),{requireSaved:true,recovery:true});
  const after=s.raw();
  delete after.archive;
  assert.deepEqual(after,raw);
  assert.throws(()=>recoveredEntries(s.getState(),true));
  assert.equal(importV3(exportV3(s.getState())).archive.length,2);
});
test('ambiguous legacy boundary allows partial recovery only and wrong devices do nothing',()=>{
  const raw=legacy();
  raw.history.generacion1966.reverse();
  const s=session(JSON.stringify(raw));
  assert.ok(!inspectGames(s.getState()).split);
  assert.throws(()=>recoveredEntries(s.getState(),true));
  assert.equal(recoveredEntries(s.getState(),false)[0].partial,true);
  assert.ok(inspectGames(freshV3()).error);
  assert.ok(inspectGames(play(freshV3())).error);
});

test('ranking filters displayed players and restricts all stats to shared games',()=>{
  const game=(id,a,b)=>({id,date:'2026-12-31',winner:'a',players:[{id:'a',members:a},{id:'b',members:b}]});
  const games=[game('1',['Ana'],['Luz']),game('2',['Ana'],['Luz']),game('3',['Luz','Raúl'],['Ana']),game('4',['Raúl'],['Eva'])];
  const selected=[' ANA ','Raúl'];
  const rows=(names,sort='wins')=>filteredRanking(games,names,sort);
  assert.equal(rows([]).length,4);
  assert.equal(rows([],'played')[0].name,'Ana');
  assert.deepEqual(rows(selected).map(p=>[p.name,p.played,p.wins,p.best,p.rate]),[['Raúl',1,1,1,1],['Ana',1,0,0,0]]);
  assert.equal(rows(['Raúl','Luz'])[1].wins,1);
  assert.deepEqual(rows(['Eva','Ana']),[]);
  assert.equal(rows(['Ana'])[0].wins,2);
});
