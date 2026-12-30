import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildHostUrl,createDeckId} from '../src/browser.js';
import {freshState,isBuiltInDeck} from '../src/game.js';

test('DJ links preserve deployment path, remove previous query/hash and encode the track identifier',()=>{
 assert.equal(buildHostUrl('mb-test','https://r4f4s4n.github.io/hitsterfy/?old=1#section'),'https://r4f4s4n.github.io/hitsterfy/?host=mb-test');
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
