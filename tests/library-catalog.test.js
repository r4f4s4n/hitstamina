import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalogPage, INITIAL_CATALOG_FILTERS } from '../src/components/library/catalogFilters.js';

import { normalizeSearch } from '../src/searchText.js';

const direct = 'https://music.youtube.com/watch?v=abcdefghijk';
const tracks = [
  { id: 'a', title: 'Canción', artist: 'José', year: 1978, youtubeUrl: direct },
  { id: 'b', title: 'Otra canción', artist: 'María', year: 1985 },
  { id: 'c', title: 'Sin fecha', artist: 'José', year: null },
  { id: 'd', title: 'Noche', artist: 'Grupo', year: 1970, youtubeUrl: direct },
];
const used = new Set(['a']);
const search = (filters = {}, rows = tracks) =>
  catalogPage(rows, used, { ...INITIAL_CATALOG_FILTERS, ...filters });

test('catalog normalizes diacritics and combines query, decade and history status', () => {
  assert.equal(normalizeSearch('CANCIÓN José'), 'cancion jose');
  assert.deepEqual(search({ query: 'cancion jose', decade: '1970', filter: 'used' }).visibleTracks.map(t => t.id), ['a']);
  assert.deepEqual(search({ query: 'jose' }).visibleTracks.map(t => t.id), ['a', 'c']);
  assert.deepEqual(search({ filter: 'remaining' }).visibleTracks.map(t => t.id), ['b', 'd']);
  assert.deepEqual(search().decades, [1970, 1980]);
  assert.deepEqual(search({ filter: 'direct' }).visibleTracks.map(t => t.id), ['a', 'd']);
  assert.deepEqual(search({ filter: 'search' }).visibleTracks.map(t => t.id), ['b', 'c']);
});

test('catalog paginates without mutation and clamps a page when results shrink', () => {
  const rows = Array.from({ length: 65 }, (_, i) => ({ id: String(i), title: 'Pista ' + i, artist: 'Grupo', year: 2000 }));
  const snapshot = JSON.stringify(rows);
  const last = search({ page: 10 }, rows);
  assert.equal(last.totalPages, 3);
  assert.equal(last.actualPage, 2);
  assert.equal(last.visibleTracks.length, 5);
  assert.equal(last.visibleTracks[0].id, '60');
  const empty = search({ page: 2, query: 'ninguna' }, rows);
  assert.deepEqual([empty.totalTracks, empty.totalPages, empty.actualPage], [0, 0, 0]);
  assert.deepEqual(empty.visibleTracks, []);
  assert.equal(JSON.stringify(rows), snapshot);
  assert.deepEqual([...used], ['a']);
});
