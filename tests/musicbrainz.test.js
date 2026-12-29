import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musicBrainzRecording, importTracks } from '../src/game.js';
import { recordingId, playlistId, playlistRecordings, makeDeck } from '../scripts/import-musicbrainz.mjs';
const a='12345678-1234-1234-1234-123456789abc', b='12345678-1234-1234-1234-123456789abd';
const rel=(id,ended=false,type='streaming page')=>({type,ended,url:{resource:'https://open.qobuz.com/track/'+id}});
const data={title:'Prueba', 'artist-credit':[{name:'Artista A',joinphrase:' & '},{artist:{name:'Artista B'}}], 'first-release-date':'1985-01-01',relations:[rel('10')]};
test('explicit MusicBrainz recording relation imports credits and original recording release year',()=>{
  const t=musicBrainzRecording(data);
  assert.equal(t.artist,'Artista A & Artista B');assert.equal(t.year,1985);assert.equal(t.id,'10');
  assert.equal(importTracks(JSON.stringify({recordings:[data]})).tracks[0].id,'10');
});
test('does not infer track links from album links or purchase-only and ended relationships',()=>{
  for(const relations of [[rel('10',true)],[rel('20',false,'purchase for download')],[{type:'streaming page',url:{resource:'https://open.qobuz.com/album/1'}}]]) assert.throws(()=>musicBrainzRecording({...data,relations}));
  assert.equal(musicBrainzRecording({...data,'first-release-date':''}).year,null);
});
test('playlist parsing only accepts MusicBrainz IDs and exact public ListenBrainz playlist paths',()=>{
  assert.equal(recordingId('https://musicbrainz.org/recording/'+a),a);
  assert.equal(recordingId('https://evil.example/recording/'+a),null);
  assert.equal(playlistId('https://listenbrainz.org/playlist/'+a),a);
  assert.equal(playlistId('https://listenbrainz.org/private/'+a),null);
  const items=playlistRecordings({playlist:{track:[{title:'A',identifier:['https://musicbrainz.org/recording/'+a]},{title:'B'}]}});
  assert.equal(items[0].id,a);assert.equal(items[1].id,null);
});
test('deck builder reports unmatched and duplicates and does not swallow network errors',async()=>{
  const result=await makeDeck([{id:a,label:'A'},{id:b,label:'B'},{id:a,label:'A2'},{id:null,label:'C'}],async id=>id===a?data:{...data,relations:[]},'Test');
  assert.equal(result.tracks.length,1);assert.equal(result.skipped.length,3);
  await assert.rejects(makeDeck([{id:a}],async()=>{throw new Error('HTTP 403')},'Test'),/403/);
});
