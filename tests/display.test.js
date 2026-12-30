import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LARGE_TEXT_KEY,readLargeText,saveLargeText} from '../src/display.js';
import {STORAGE_KEY} from '../src/game.js';

test('large text preference is reversible, device-local and separate from game state',()=>{
 const values=new Map([[STORAGE_KEY,'unchanged']]);
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 assert.equal(readLargeText(storage),false);
 assert.equal(saveLargeText(storage,true),true);
 assert.equal(readLargeText(storage),true);
 assert.equal(values.get(LARGE_TEXT_KEY),'true');
 assert.equal(saveLargeText(storage,false),true);
 assert.equal(readLargeText(storage),false);
 assert.equal(values.get(STORAGE_KEY),'unchanged');
});

test('blocked storage does not prevent display changes in memory',()=>{
 const blocked={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
 assert.equal(readLargeText(blocked),false);
 assert.equal(saveLargeText(blocked,true),false);
});
