import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshV3 } from '../src/v3state.js';
import { youtubeTrackUrl } from '../src/youtube.js';

const decks = freshV3().decks;
const sources = JSON.parse(readFileSync(new URL('../src/data/youtube-link-sources.json', import.meta.url), 'utf8'));

test('default decks agree on shared recordings and their direct sources', () => {
  assert.deepEqual(decks.map(d => d.tracks.length), [378, 259, 334]);
  const catalog = new Map();
  for (const deck of decks) {
    for (const { id, title, artist, year, youtubeUrl } of deck.tracks) {
      const row = { title, artist, year, youtubeUrl };
      if (catalog.has(id)) assert.deepEqual(row, catalog.get(id), id);
      catalog.set(id, row);
    }
  }
  assert.equal(catalog.size, 637);
  assert.equal(sources.length, catalog.size);
  assert.equal(new Set(sources.map(s => s.id)).size, catalog.size);
  assert.equal(new Set([...catalog.values()].map(t => t.youtubeUrl)).size, catalog.size);
  for (const { id, source } of sources) {
    const url = youtubeTrackUrl(source);
    assert.ok(url, id);
    assert.equal(catalog.get(id)?.youtubeUrl, url, id);
  }
});

test('release years distinguish albums, singles and later versions', () => {
  const songs = new Map(decks.flatMap(d => d.tracks.map(t => [t.id, t])));
  for (const [id, year] of Object.entries({
    'legacy-1ys4j1t': 1964,
    'legacy-1oj0jxt': 1973,
    'legacy-1euq2mx': 1990,
    'legacy-ecacyu': 1992,
    'legacy-cqfd43': 1998,
    'legacy-qkxhns': 2003,
    'legacy-y7ujwe': 2011,
    'legacy-fr5wdw': 2015,
    'legacy-1wdc9w2': 2024,
    'hits-yenynj': 1982,
    'hits-12gpkrb': 1986,
    'gen1966-tg10u4': 1966,
    'gen1966-16iovai': 1971,
    'gen1966-j675eu': 1975,
    'gen1966-utbtuz': 1978,
    'gen1966-s9kf5m': 1979,
    'gen1966-10xcn0t': 1979,
    'gen1966-ztjxxj': 1979,
    'gen1966-12izcsp': 1980,
    'gen1966-1qaxsc': 1984,
    'gen1966-1qv3rvq': 1986,
    'gen1966-jd9a83': 1991,
    'gen1966-13db7n3': 1991,
    'gen1966-mxpi9e': 2002,
  })) assert.equal(songs.get(id)?.year, year, id);
});
