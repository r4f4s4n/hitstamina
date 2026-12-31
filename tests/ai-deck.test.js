import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECK_PROMPT, correctionPrompt } from '../src/deckPrompt.js';
import { validateImport, createDeck, freshV3, exportV3, importV3 } from '../src/v3state.js';
import { playbackLink } from '../src/youtube.js';

const uuidFactory=()=>{let n=0;return ()=> 'test-track-'+(++n);};
const mbid='00000000-0000-4000-8000-000000000001';
const fixture={
 name:'Indie español',
 tracks:[
  {title:'Prueba A',artist:'Grupo A',year:2001,mbid,youtubeUrl:'https://music.youtube.com/watch?v=abcdefghijk'},
  {title:'Prueba B',artist:'Grupo B',year:2011,mbid:null,youtubeUrl:null}
 ]
};
test('AI prompt requests a named, import-ready JSON file, verified metadata and mandatory links without spoilers',()=>{
 assert.match(DECK_PROMPT, /archivo descargable .json/);
 assert.match(DECK_PROMPT, /MusicBrainz/);
 assert.match(DECK_PROMPT, /No inventes IDs, enlaces ni MBIDs/);
 for (const prompt of [DECK_PROMPT, correctionPrompt(120, 17)]) {
   assert.match(prompt, /Sin spoilers/);
   assert.match(prompt, /youtubeUrl: obligatorio/);
   assert.doesNotMatch(prompt, /"youtubeUrl": null/);
 }
 const sample=DECK_PROMPT.match(/\{\s*"name":[\s\S]+?\n\}/)[0];
 assert.doesNotThrow(()=>validateImport(sample,uuidFactory()));
});
test('named AI JSON imports without manual metadata entry and survives backup',()=>{
 const result=validateImport(JSON.stringify(fixture),uuidFactory());
 assert.equal(result.name,fixture.name);
 assert.equal(result.tracks.length,1);
 assert.equal(result.tracks[0].mbid,mbid);
 assert.equal(result.tracks[0].year,2001);
 assert.equal(playbackLink(result.tracks[0]).direct,true);
 assert.equal(result.missingLinks,1);
 const s=createDeck(freshV3(),result.name,result.tracks);
 assert.deepEqual(importV3(exportV3(s)).decks.at(-1),s.decks.at(-1));
});
test('pasted fenced JSON accepts the same format, removes duplicates and reports invalid rows',()=>{
 const data={...fixture,tracks:[...fixture.tracks,{...fixture.tracks[0],title:'Otro título',mbid:mbid.toUpperCase()},{...fixture.tracks[1],title:'Prueba  B'},{title:'Sin artista',year:2000}]};
 const result=validateImport('\x60\x60\x60json\n'+JSON.stringify(data)+'\n\x60\x60\x60',uuidFactory());
 assert.equal(result.name,fixture.name);
 assert.equal(result.tracks.length,1);
 assert.equal(result.missingLinks,2);
 assert.equal(result.errors.length,2);
});
test('CSV and MusicBrainz lists remain compatible; invalid and empty files fail safely',()=>{
 const csv=validateImport('title,artist,year,youtubeUrl\nA,B,2000,',uuidFactory());
 assert.equal(csv.name,'');
 assert.equal(csv.tracks.length,0);
 assert.equal(csv.missingLinks,1);
 assert.throws(()=>validateImport('{"name":"Sin canciones","tracks":[]}',uuidFactory()),/Lista inválida/);
 assert.throws(()=>validateImport('{bad}',uuidFactory()),/JSON inválido/);
});
