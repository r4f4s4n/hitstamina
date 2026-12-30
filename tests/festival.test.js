import { test } from 'node:test';
import assert from 'node:assert/strict';
import { festivalEra, festivalStage, visibleFestivalStage } from '../src/festival.js';

test('festival artwork is grouped by the revealed year, without changing metadata', () => {
  assert.deepEqual([1930,1950,1960,1970,1980,1990,2000,2010,2020,2026].map(festivalEra),
    ['deco','rock','psychedelia','disco','new-wave','grunge','digital','indie','future','future']);
  assert.equal(festivalEra(null),'neutral');
  assert.equal(festivalEra('1970'),'neutral');
});

test('stage identity follows the selected deck except when resuming an existing match', () => {
  assert.deepEqual(['legacy','hits','generacion1966','custom-123',undefined].map(festivalStage),
    ['legacy','hits','generation','custom','custom']);
  assert.equal(visibleFestivalStage('decks','hits','legacy'),'festival');
  assert.equal(visibleFestivalStage('setup','generacion1966','hits'),'generation');
  assert.equal(visibleFestivalStage('library','hits','legacy'),'hits');
  assert.equal(visibleFestivalStage('game','hits','legacy'),'legacy');
  assert.equal(visibleFestivalStage('game','legacy',null),'festival');
});
