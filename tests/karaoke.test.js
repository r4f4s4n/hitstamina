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

test('repeated phrases make stable decoys across guest, popup and reload',()=>{
  const text=['Brújula violeta en el balcón de mi casa',
    'Una luz recorre la ciudad por la mañana',
    'BRUJULA VIOLETA en la ventana de tu casa',
    'Otra vez se despierta la calle bajo lluvia'];
  const r={...record,plainLyrics:text.join('\n')};
  const local=selectLyrics([r],track);
  assert.deepEqual(selectLyrics([r]),local);
  assert.deepEqual(blindLines({...r}),local.lines);
  for (const i of [0,2]) assert.ok(local.lines[i].text.startsWith('•••• •••• '));
  assert.equal(local.lines.map(x=>x.text).join(' ').match(/••••/g).length,4);
});

test('budget includes mandatory masks and avoids extra blanks in short or dense lines',()=>{
  const plainLyrics='Azul\nÁmbar azul\nNorte cantar correr\nVuela lejos';
  assert.deepEqual(blindLines({...record,plainLyrics}).map(x=>x.text),
    ['••••','•••• ••••','•••• cantar correr','Vuela lejos']);
  assert.equal(blindLines({...record,plainLyrics:'Vuelo lejos'})[0].text,'Vuelo lejos');
});

test('timed chorus repetitions count toward the budget and keep their timestamps',()=>{
  const syncedLyrics='[00:20][00:10]Faroles en el mar y en el sol\n[00:30]Azul en la voz de mi luz';
  const lines=blindLines({...record,syncedLyrics});
  assert.deepEqual(lines.map(x=>x.at),[10000,20000,30000]);
  assert.equal(lines[0].text,'•••• en el mar y en el sol');
  assert.equal(lines[0].text,lines[1].text);
  assert.ok(lines[2].text.startsWith('•••• '));
});
