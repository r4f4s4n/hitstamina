import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshV3 } from '../src/v3state.js';
import { youtubeTrackUrl } from '../src/youtube.js';

const decks = freshV3().decks.slice(0, 3); // Original Legacy catalogue and its two subsets.
const sources = JSON.parse(readFileSync(new URL('../src/data/youtube-link-sources.json', import.meta.url), 'utf8'));

test('default decks agree on shared recordings and their direct sources', () => {
  assert.deepEqual(decks.map(d => d.tracks.length), [999, 300, 368]);
  const catalog = new Map();
  for (const deck of decks) {
    for (const { id, title, artist, year, youtubeUrl } of deck.tracks) {
      const row = { title, artist, year, youtubeUrl };
      if (catalog.has(id)) assert.deepEqual(row, catalog.get(id), id);
      catalog.set(id, row);
    }
  }
  assert.equal(catalog.size, 999);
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

test('Legacy contains 999 distinct recordings and covers both smaller decks', () => {
  const [legacy, ...others] = decks;
  const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
  const key = t => normalize(t.artist) + ':' + normalize(t.title);
  const ids = new Set(legacy.tracks.map(t => t.id));
  assert.equal(ids.size, 999);
  assert.equal(new Set(legacy.tracks.map(key)).size, 999);
  assert.equal(new Set(legacy.tracks.map(t => t.youtubeUrl)).size, 999);
  for (const deck of others) {
    for (const track of deck.tracks) assert.ok(ids.has(track.id), track.id);
  }
});

test('Hits and Generación 66 share 137 recordings and have no duplicates', () => {
  const [, hits, generacion] = decks;
  const ids = deck => new Set(deck.tracks.map(t => t.id));
  const hitIds = ids(hits);
  const generacionIds = ids(generacion);
  assert.equal(hitIds.size, hits.tracks.length);
  assert.equal(generacionIds.size, generacion.tracks.length);
  assert.equal([...hitIds].filter(id => generacionIds.has(id)).length, 137);
});

test('King Gizzard combines 29 studio albums, references and Universo musical, with distinct recordings', async () => {
  const { songAliases } = await import('../src/globalHistory.js');
  const [legacy,,,king] = freshV3().decks;
  const counts = new Map();
  for (const t of king.tracks) {
    counts.set(t.album, (counts.get(t.album) || 0) + 1);
    assert.ok(t.artist && t.title && Number.isInteger(t.year));
    assert.equal(youtubeTrackUrl(t.youtubeUrl), t.youtubeUrl);
  }
  assert.equal(counts.get(''), 67 + 838);
  counts.delete('');
  assert.deepEqual([...counts.values()], [8,8,10,10,14,8,7,2,7,16,2,10,9,10,9,9,11,10,13,21,9,9,12,4,10,12,8,10,12]);
  const all = [...legacy.tracks,...king.tracks];
  assert.equal(new Set(all.map(t=>t.youtubeUrl)).size, 2167);
  assert.equal(new Set(all.map(t=>songAliases(t).find(a=>a.startsWith('song:')))).size, 2167);
  for (const title of ['Nuclear Fusion','Rattlesnake'])
    assert.equal(king.tracks.find(t=>t.title===title).year, 2016);
});

test('Universo musical keeps shared IDs, direct links and distinct recording metadata', () => {
  const [legacy,,,king] = freshV3().decks;
  const byId = new Map(legacy.tracks.map(t=>[t.id,t]));
  const shared = king.tracks.filter(t=>byId.has(t.id));
  assert.equal(shared.length,17);
  for (const t of shared) {
    assert.equal(t.youtubeUrl,byId.get(t.id).youtubeUrl);
    assert.equal(t.year,byId.get(t.id).year);
  }
  const recordings = king.tracks.filter(t=>t.mbid);
  assert.equal(recordings.length,402);
  assert.equal(new Set(recordings.map(t=>t.mbid)).size,402);
  for (const t of recordings)
    assert.equal(t.musicbrainzUrl,'https://musicbrainz.org/recording/'+t.mbid);
});
