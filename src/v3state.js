import { updateDeckName } from './data/gizzverse.js';
import { validRecord } from './matchArchive.js';
import {
  legacyDeck,
  hitsDeck,
  generacionDeck,
  normalizeSavedState,
} from './game.js';
import { youtubeTrackUrl } from './youtube.js';
import { matchReferencesTrack, reconcileMatchHistory } from './timeline.js';
import { record, text } from './stateShape.js';
import { normalizedTrack } from './trackImport.js';
import { recoverMatch } from './matchRecovery.js';
import { parseBackup as parseV2Backup } from './backup.js';
import { kingDeck, kingLinks } from './data/king-gizzard.js';
import { youtubeLinks as baseLinks } from './data/youtube-links.js';
import { globalKeys, historyForState, songIsUsed, rememberSong, normalizeGlobalHistory, validGlobalHistory, mergeDeckHistory } from './globalHistory.js';

export { validateImport } from './trackImport.js';

// Compatibility identifiers retained across the Hitstamina rebrand.
export const V3_KEY = 'hitsterbrainz.v3';
export const OLD_KEY = 'hitsterfy.v2';
// The old card's artist was incorrect; preserve the stable ID/history and
// use the documented 2000 album reference for the identified recording.
const corrections = {
  'hits-16snevr': {
    artist: 'Los Lunes Que Quedan',
    year: 2000,
    musicbrainzUrl: 'https://musicbrainz.org/release/3b0bdf81-20e7-4998-ab41-dfb4ebbf2a7d/disc/1',
  },
};
const youtubeLinks = { ...baseLinks, ...kingLinks };
const official = [legacyDeck, hitsDeck, generacionDeck, kingDeck].map((d) => ({
  ...d,
  tracks: d.tracks.map((t) => ({
    ...t,
    ...corrections[t.id],
    youtubeUrl: youtubeLinks[t.id] || null,
  })),
}));
export const isOfficial = (id) => official.some((d) => d.id === id);
export function freshV3() {
  return { version: 3, decks: official, selectedId: 'hits', history: {}, globalHistory: [], replays: {}, archive: [], match: null, links: {} };
}
const uuid = () =>
  globalThis.crypto?.randomUUID?.() ||
  `custom-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function makeTrack(row) {
  return normalizedTrack(row, uuid);
}
export function createDeck(state, name, tracks = []) {
  name = text(name).slice(0, 70);
  if (!name) throw Error('Introduce un nombre');
  const id = uuid();
  return { ...state, decks: [...state.decks, { id, name, tracks }], selectedId: id };
}
export function setLink(state, deckId, trackId, raw) {
  const d = state.decks.find((d) => d.id === deckId);
  if (!d?.tracks.some((t) => t.id === trackId)) throw Error('Canción no disponible');
  const url = raw.trim() ? youtubeTrackUrl(raw) : null;
  if (!url && (raw.trim() || !youtubeLinks[trackId])) throw Error('Pega un enlace de una canción de YouTube Music');
  const links = { ...state.links };
  if (url) links[trackId] = url;
  else delete links[trackId];
  const original = d.tracks.find((t) => t.id === trackId);
  const globalHistory = songIsUsed(globalKeys(state), original)
    ? rememberSong(historyForState(state), { ...original, youtubeUrl: url || youtubeLinks[trackId] || null })
    : historyForState(state);
  return reconcileMatchHistory({
    ...state,
    links,
    globalHistory,
    decks: state.decks.map((x) => ({
      ...x,
      tracks: x.tracks.map((t) =>
        t.id === trackId ? { ...t, youtubeUrl: url || youtubeLinks[t.id] || null } : t,
      ),
    })),
  });
}
export function yearChangeClosesMatch(state, deckId, trackId, year) {
  const original = state.decks.find((d) => d.id === deckId)?.tracks.find((t) => t.id === trackId);
  return matchReferencesTrack(state.match, deckId, trackId) && original?.year !== year;
}
export function editCustomTrack(state, deckId, trackId, input, { allowClose = false } = {}) {
  const deck = state.decks.find((d) => d.id === deckId),
    original = deck?.tracks.find((t) => t.id === trackId);
  if (!original || isOfficial(deckId)) throw Error('No se puede editar esta canción');
  const track = normalizedTrack({ ...original, ...input, id: trackId }, uuid);
  const match = state.match;
  const closesMatch = yearChangeClosesMatch(state, deckId, trackId, track.year);
  if (closesMatch && !allowClose)
    throw Error('Este cambio de año requiere cerrar la partida guardada');
  if (
    deck.tracks.some(
      (t) => t.id !== trackId && t.title === track.title && t.artist === track.artist,
    )
  )
    throw Error('Canción repetida');
  const links = { ...state.links };
  if (track.youtubeUrl) links[trackId] = track.youtubeUrl;
  else delete links[trackId];
  const globalHistory = songIsUsed(globalKeys(state), original)
    ? rememberSong(historyForState(state), track)
    : historyForState(state);
  return reconcileMatchHistory({
    ...state,
    links,
    globalHistory,
    decks: state.decks.map((d) => ({
      ...d,
      tracks: d.tracks.map((t) =>
        t.id !== trackId ? t : d.id === deckId ? track : { ...t, youtubeUrl: track.youtubeUrl },
      ),
    })),
    match: closesMatch ? null : match,
  });
}
export function normalizeV3(raw) {
  if (!record(raw) || raw.version !== 3) return freshV3();
  const state = freshV3(),
    seen = new Set(state.decks.map((d) => d.id)),
    links = {};
  for (const [id, url] of Object.entries(record(raw.links) ? raw.links : {})) {
    const valid = youtubeTrackUrl(url);
    if (valid && id.length <= 128 && !['__proto__', 'constructor', 'prototype'].includes(id))
      links[id] = valid;
  }
  for (const d of Array.isArray(raw.decks) ? raw.decks : []) {
    if (
      !record(d) ||
      !text(d.id) ||
      d.id.length > 128 ||
      seen.has(d.id) ||
      ['__proto__', 'constructor', 'prototype', 'demo'].includes(d.id) ||
      !text(d.name) ||
      !Array.isArray(d.tracks)
    )
      continue;
    const ids = new Set(),
      tracks = [];
    for (const row of d.tracks) {
      try {
        const t = normalizedTrack(row, uuid);
        if (ids.has(t.id)) continue;
        ids.add(t.id);
        tracks.push(t);
      } catch {}
    }
    seen.add(d.id);
    state.decks = [...state.decks, { id: d.id, name: text(d.name).slice(0, 70), tracks }];
  }
  state.decks = state.decks.map((d) => ({
    ...d,
    tracks: d.tracks.map((t) => ({ ...t, youtubeUrl: links[t.id] || t.youtubeUrl || null })),
  }));
  state.links = links;
  state.selectedId = seen.has(raw.selectedId) ? raw.selectedId : 'hits';
  for (const d of state.decks) {
    const ids = new Set(d.tracks.map((t) => t.id));
    const list = raw.history?.[d.id];
    if (Array.isArray(list)) {
      const used = [...new Set(list.filter((id) => ids.has(id)))];
      if (used.length) state.history[d.id] = used;
    }
  }
  if (Array.isArray(raw.archive)) state.archive = raw.archive.filter(validRecord).map(updateDeckName);
  const recovered = recoverMatch(raw.match, state.decks, state.history);
  if (recovered) {
    state.match = recovered.match;
    state.history[recovered.match.deckId] = recovered.usedIds;
  }
  state.globalHistory = mergeDeckHistory(normalizeGlobalHistory(raw.globalHistory), state.decks, state.history);
  if (record(raw.replays)) {
    const keys = globalKeys(state);
    for (const deck of state.decks) {
      const list = raw.replays[deck.id];
      if (!Array.isArray(list)) continue;
      const allowed = new Set(list);
      for (const id of state.history[deck.id] || []) allowed.delete(id);
      const ids = deck.tracks.filter(t => allowed.has(t.id) && songIsUsed(keys, t)).map(t => t.id);
      if (ids.length) state.replays[deck.id] = ids;
    }
  }
  return reconcileMatchHistory(state);
}
export function migrateV2(raw) {
  const prior = normalizeSavedState(raw);
  return normalizeV3({
    version: 3,
    decks: prior.decks.filter((d) => !isOfficial(d.id) && d.id !== 'demo'),
    selectedId: prior.selectedId,
    history: prior.history,
    links: {},
    match: null,
  });
}
export function snapshot(state) {
  return {
    version: 3,
    decks: state.decks.filter((d) => !isOfficial(d.id)),
    selectedId: state.selectedId,
    history: state.history,
    ...(Object.keys(state.replays || {}).length ? { replays: state.replays } : {}),
    archive: state.archive || [],
    globalHistory: historyForState(state),
    links: state.links,
    match: state.match,
  };
}
export function exportV3(state) {
  return JSON.stringify(
    { format: 'hitsterbrainz-backup', version: 2, state: snapshot(state) },
    null,
    2,
  );
}
export function importV3(raw) {
  if (typeof raw !== 'string' || raw.length > 5_000_000) throw Error('Copia demasiado grande');
  let obj;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw Error('JSON inválido');
  }
  if (obj?.format !== 'hitsterbrainz-backup') throw Error('No es una copia de Hitstamina');
  if (obj.version === 1 && obj.state?.version === 2) return migrateV2(parseV2Backup(raw).state);
  if (
    obj.version !== 2 ||
    obj.state?.version !== 3 ||
    !Array.isArray(obj.state.decks) ||
    !record(obj.state.history) ||
    (obj.state.replays !== undefined && !record(obj.state.replays)) ||
    (obj.state.archive !== undefined && (!Array.isArray(obj.state.archive) || !obj.state.archive.every(validRecord))) ||
    (obj.state.globalHistory !== undefined && !validGlobalHistory(obj.state.globalHistory)) ||
    !record(obj.state.links) ||
    !('match' in obj.state)
  )
    throw Error('Copia incompatible');
  const state = normalizeV3(obj.state);
  if (
    state.selectedId !== obj.state.selectedId ||
    Object.entries(obj.state.replays || {}).some(([id, list]) =>
      !Array.isArray(list) || list.length !== state.replays[id]?.length) ||
    Object.entries(obj.state.links).some(([id, url]) => state.links[id] !== url) ||
    Object.entries(obj.state.history).some(
      ([id, list]) =>
        !Array.isArray(list) ||
        new Set(list).size !== list.length ||
        !state.decks.some(
          (d) => d.id === id && list.every((t) => d.tracks.some((x) => x.id === t)),
        ),
    )
  )
    throw Error('La copia contiene historial o enlaces inválidos');
  if (
    state.decks.filter((d) => !isOfficial(d.id)).length !== obj.state.decks.length ||
    obj.state.decks.some(
      (d) => state.decks.find((x) => x.id === d.id)?.tracks.length !== d.tracks?.length,
    ) ||
    Boolean(obj.state.match) !== Boolean(state.match)
  )
    throw Error('La copia contiene datos dañados');
  return state;
}
