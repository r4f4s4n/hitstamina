import test from 'node:test';
import assert from 'node:assert/strict';
import { guestLink,guestId,blindLines,selectLyrics } from '../src/karaoke.js';
const track={title:'Ámbar azul',artist:'Grupo Norte'};
const record={trackName:'Ambar azul',artistName:'Grupo Norte',id:987654,plainLyrics:'[Coro]\nÁMBAR, azul. Norte 1992\nOtra frase'};
test('mask title, artist and years, remove tags and never export metadata to the singing view',()=>{
  const result=selectLyrics([record],track);
  assert.deepEqual(result,{id:987654,lines:[{at:null,text:'••••, ••••. •••• ••••'},{at:null,text:'Otra frase'}]});
  assert.equal(selectLyrics([{...record,trackName:'Ambar azul (Live)'}],track),null);
  assert.equal(selectLyrics([{...record,instrumental:true}],track),null);
  assert.equal(selectLyrics([{...record,artistName:'Otro'}],track),null);
});
test('LRC timing, credits and repeated lines',()=>{
  const lines=blindLines({...record,syncedLyrics:'[ti:Ambar azul]\n[00:20.33][00:01.2]Azul\n[00:05.00]Otro'});
  assert.deepEqual(lines.map(l=>l.at),[1200,5000,20330]);
  assert.equal(lines[0].text,'••••');
});
test('invite keeps only the lyric id and rejects malformed links',()=>{
  const url=new URL(guestLink(987654,'https://example.org/play/?data=hidden#before'));
  assert.equal(url.search,'');
  assert.equal(guestId(url.hash),987654);
  assert.equal(guestId('#karaoke=1/2'),0);
  assert.equal(guestId('#karaoke=0'),0);
  assert.equal(guestId('#partidas'),null);
});
