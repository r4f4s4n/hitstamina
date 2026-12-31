import { test } from 'node:test';
import assert from 'node:assert/strict';
import { legacyDeck, freshState, readState, newGame, demoDeck } from '../src/game.js';
test('Legacy catalogue has 999 unique songs and every decade from the 1920s to 2020s',()=>{
 assert.equal(legacyDeck.tracks.length,999);
 const ids=legacyDeck.tracks.map(t=>t.id);
 assert.equal(new Set(ids).size,999);
 assert.equal(new Set(legacyDeck.tracks.map(t=>Math.floor(t.year/10))).size,11);
 assert.equal(legacyDeck.tracks.filter(t=>t.mbid).length,95);
 for(const t of legacyDeck.tracks){assert.ok(t.title&&t.artist);assert.equal(new URL(t.musicbrainzUrl).hostname,'musicbrainz.org');assert.equal(t.url,null);assert.match(t.id,/^(legacy|hits|gen1966)-[a-z0-9]+$/);}
 assert.equal(freshState().selectedId,'hits');
 assert.equal(new Set(newGame(legacyDeck).order).size,999);
});
test('existing user mazos and demo game migrate without losing progress',()=>{
 const original={version:2,decks:[demoDeck],selectedId:'demo',game:newGame(demoDeck)};
 const upgraded=readState({getItem:()=>JSON.stringify(original)});
 assert.equal(upgraded.decks[0].id,'legacy');
 assert.equal(upgraded.selectedId,'demo');
 assert.deepEqual(upgraded.game,original.game);
});
