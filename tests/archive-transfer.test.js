import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshV3, normalizeV3 } from '../src/v3state.js';
import { startMatch,endMatch,resolveCard,revealCard,lockSlot } from '../src/timeline.js';
import { recordFrom,rankPeople } from '../src/matchArchive.js';
import { exportRecords,readRecords,makeLink,readLink,mergeRecords,compareRecords } from '../src/archiveTransfer.js';

const s=freshV3();
const active=startMatch(s,s.decks[2],{players:[{name:'Sol',members:['María']},{name:'Luna'}],tokens:false},()=>.9999);
const finished=endMatch(resolveCard(revealCard(lockSlot(active,0))));
const game=recordFrom(finished.match,s.decks[2]);
const recovered={id:'rec-1',title:'Nochevieja',date:'2026-12-31',players:[],manual:true,
  recovered:true,winner:null,deckId:game.deckId,deckName:game.deckName,sharedIds:game.sharedIds};
const transfer=list=>readRecords(exportRecords(list));

test('selection survives a link with unicode, partial results and events, without app state',async()=>{
  const raw=exportRecords([{...game,pile:['secret']},recovered]);
  assert.ok(!raw.includes('secret'));
  const link=new URL(await makeLink(raw,'https://example.org/play?other#old'));
  assert.equal(link.search,'');
  const records=await readLink(link.hash);
  assert.deepEqual(records,JSON.parse(JSON.stringify([game,recovered])));
  assert.deepEqual(compareRecords({...s,archive:[game,recovered]},records).same,records);
  await assert.rejects(readLink(link.hash.slice(0,-5)));
});

test('merging is additive and idempotent and can omit song history',()=>{
  const records=transfer([{...game,winner:game.players[0].id},recovered]);
  const first=mergeRecords(s,records,new Set(),false);
  assert.equal(first.next.archive.length,2);
  assert.equal(first.next.globalHistory.length,0);
  assert.equal(rankPeople(first.next.archive)[0].wins,1);
  const second=mergeRecords(first.next,records,new Set(),true);
  assert.equal(second.count,0);
  assert.ok(second.added>0);
  assert.equal(mergeRecords(second.next,records,new Set(),true).added,0);
  assert.equal(second.next.archive.length,2);
  assert.equal(s.archive.length,0);
});

test('overwriting requires explicit selection and never replaces an active game',()=>{
  const incoming=transfer([{...game,title:'Cambio'}]);
  const local={...finished,archive:[game]};
  assert.equal(compareRecords(local,incoming).conflicts.length,1);
  assert.equal(mergeRecords(local,incoming,new Set(),true).next.archive[0],game);
  const yes=new Set([game.id]);
  assert.equal(mergeRecords(local,incoming,yes,false).next.archive[0].title,'Cambio');
  assert.equal(mergeRecords(active,incoming,yes,true).next.archive.length,0);
  assert.equal(mergeRecords(active,incoming,yes,true).next.match,active.match);
});

test('custom tracks work without installing the source deck, large transfers use a file',async()=>{
  const custom={...game,deckId:'custom',songs:game.sharedIds.map((id,i)=>({id,title:'Tema '+i,artist:'Grupo',year:1990,youtubeUrl:null}))};
  const list=Array.from({length:100},()=>({...custom,id:crypto.randomUUID()}));
  assert.equal(await makeLink(exportRecords(list),'https://example.org/'),null);
  const result=mergeRecords(s,transfer(list),new Set(),true);
  assert.equal(result.count,100);
  assert.equal(result.added,game.sharedIds.length);
  assert.equal(result.next.decks,s.decks);
});

test('invalid input cannot inject duplicates, impossible winners or unrelated files',()=>{
  assert.throws(()=>transfer([game,game]));
  assert.throws(()=>transfer([{...game,winner:'missing'}]));
  assert.throws(()=>transfer([{...game,events:[{type:'other'}]}]));
  assert.throws(()=>readRecords(JSON.stringify(s)));
});

test('Gizzverse archives resolve new recordings without embedding the deck',()=>{
  const deck=s.decks[3];
  const record={...recovered,deckId:deck.id,deckName:deck.name,sharedIds:[deck.tracks[0].id]};
  const result=mergeRecords(s,transfer([record]),new Set(),true);
  assert.equal(result.added,1);
});

test('Gizzverse updates old saves and shares without renaming custom decks or match titles',()=>{
  const old={...recovered,deckId:'king-gizzard',deckName:'King Gizzard',title:'King Gizzard'};
  const personal={...old,id:'rec-2',deckId:'custom-1'};
  const expected=[{...old,deckName:'Gizzverse'},personal];
  assert.deepEqual(normalizeV3({...s,archive:[old,personal]}).archive,expected);
  assert.deepEqual(transfer([old,personal]),expected);
});
