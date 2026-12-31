import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildHostUrl,createDeckId,visibleViewportHeight} from '../src/browser.js';
import {freshState,isBuiltInDeck} from '../src/game.js';

test('DJ links preserve deployment path, remove previous query/hash and encode the track identifier',()=>{
 assert.equal(buildHostUrl('mb-test','https://r4f4s4n.github.io/hitstamina/?old=1#section'),'https://r4f4s4n.github.io/hitstamina/?host=mb-test');
 const result=new URL(buildHostUrl('a & b','https://example.test/'));
 assert.equal(result.searchParams.get('host'),'a & b');
 assert.equal(result.hash,'');
});
test('all official decks are identified by the same collection and own IDs remain distinct',()=>{
 assert.ok(freshState().decks.every(deck=>isBuiltInDeck(deck.id)));
 const ids=Array.from({length:50},()=>createDeckId());
 assert.equal(new Set(ids).size,50);
 assert.ok(ids.every(id=>!isBuiltInDeck(id)));
 assert.equal(isBuiltInDeck('constructor'),false);
});

test('visible viewport uses the smaller unzoomed height without rounding up', () => {
  assert.equal(visibleViewportHeight(846, { height: 811.9, scale: 1 }), 811);
  assert.equal(visibleViewportHeight(640, { height: 810, scale: 1 }), 640);
  assert.equal(visibleViewportHeight(844, { height: 790, scale: 1.005 }), 790);
});

test('visible viewport ignores pinch zoom and falls back on missing or invalid height', () => {
  assert.equal(visibleViewportHeight(846, { height: 423, scale: 2 }), 846);
  assert.equal(visibleViewportHeight(846, null), 846);
  assert.equal(visibleViewportHeight(846, { height: 0, scale: 1 }), null);
  assert.equal(visibleViewportHeight(0, undefined), null);
  assert.equal(visibleViewportHeight(846, { height: NaN, scale: 1 }), null);
});
