import { test } from 'node:test';
import assert from 'node:assert/strict';
import { festivalEra } from '../src/festival.js';

test('festival artwork is grouped by the revealed year, without changing metadata', () => {
  assert.deepEqual([1930,1950,1960,1970,1980,1990,2000,2010,2020,2026].map(festivalEra),
    ['deco','rock','psychedelia','disco','new-wave','grunge','digital','indie','future','future']);
  assert.equal(festivalEra(null),'neutral');
  assert.equal(festivalEra('1970'),'neutral');
});
