import {
  legacyDeck,
  hitsDeck,
  generacionDeck,
  normalizeSavedState,
  normalizeTrack,
  csvRows,
} from './game.js';
import { youtubeTrackUrl } from './youtube.js';
import { playable, matchReferencesTrack } from './timeline.js';
import { assignPlayerColors } from './playerColors.js';
import { parseBackup as parseV2Backup } from './backup.js';
import { youtubeLinks } from './data/youtube-links.js';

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
const official = [legacyDeck, hitsDeck, generacionDeck].map((d) => ({
  ...d,
  tracks: d.tracks.map((t) => ({
    ...t,
    ...corrections[t.id],
    youtubeUrl: youtubeLinks[t.id] || null,
  })),
}));
export const isOfficial = (id) => official.some((d) => d.id === id);
const record = (x) => x && typeof x === 'object' && !Array.isArray(x);
const text = (x) => (typeof x === 'string' ? x.trim() : '');
function normalizedTrack(row, uuid) {
  if (!record(row)) throw Error('Fila inválida');
  const fields = Object.fromEntries(
    Object.entries(row).map(([k, v]) => [
      k
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .replace(/[ _-]/g, ''),
      v,
    ]),
  );
  const credits = Array.isArray(row['artist-credit'])
    ? row['artist-credit']
        .map((c) => (c.name || c.artist?.name || '') + (c.joinphrase || ''))
        .join('')
    : '';
  const title = text(
      fields.title || fields.name || fields.titulo || fields.track || fields.trackname,
    ),
    artist = text(
      fields.artist || fields.artists || fields.artista || fields.artistname || credits,
    );
  const y =
    fields.year ??
    fields.ano ??
    fields.releaseddate ??
    fields.releasedate ??
    fields.firstreleasedate ??
    '';
  const year = y === '' || y === null ? null : Number(String(y).slice(0, 4));
  if (!title || !artist) throw Error('Faltan título o artista');
  if (
    year !== null &&
    (!Number.isInteger(year) || year < 1000 || year > new Date().getFullYear() + 1)
  )
    throw Error('Año inválido');
  const relation = Array.isArray(row.relations)
    ? row.relations.find(
        (r) =>
          r.ended !== true &&
          ['streaming page', 'free streaming'].includes(r.type) &&
          youtubeTrackUrl(r.url?.resource),
      )
    : null;
  const raw =
    fields.youtubeurl ||
    fields.youtube ||
    fields.link ||
    fields.url ||
    relation?.url?.resource ||
    '';
  const youtubeUrl = youtubeTrackUrl(raw);
  let oldUrl = null;
  if (raw && !youtubeUrl) {
    try {
      oldUrl = normalizeTrack({ ...row, title, artist, year: year || '', url: raw }).url;
    } catch {
      throw Error('Enlace de canción no válido');
    }
  }
  const id = text(row.id) || uuid();
  if (!id || id.length > 128 || ['__proto__', 'constructor', 'prototype'].includes(id))
    throw Error('Identificador inválido');
  return {
    id,
    title: title.slice(0, 250),
    artist: artist.slice(0, 250),
    album: text(row.album || fields.albumname).slice(0, 250),
    year,
    url: oldUrl || null,
    youtubeUrl: youtubeUrl || null,
    mbid: text(row.mbid) || (credits ? text(row.id) : null) || null,
  };
}
export function validateImport(raw, uuid) {
  if (typeof raw !== 'string' || raw.length > 2_000_000) throw Error('El archivo supera 2 MB');
  let str = raw.trim().replace(/^\uFEFF/, '');
  const fence = str.match(/^```(?:json|csv)?\s*\r?\n([\s\S]*?)\r?\n```$/i);
  if (fence) str = fence[1].trim();
  if (!str) throw Error('Añade una lista de canciones');
  let rows, name = '';
  if (/^[\[{]/.test(str)) {
    let d;
    try {
      d = JSON.parse(str);
    } catch {
      throw Error('JSON inválido');
    }
    name = record(d) ? text(d.name).slice(0, 70) : '';
    rows = Array.isArray(d)
      ? d
      : record(d) ? d.tracks || d.recordings || (Array.isArray(d['artist-credit']) ? [d] : null) : null;
  } else rows = csvRows(str);
  if (!Array.isArray(rows) || !rows.length || rows.length > 5000)
    throw Error('Lista inválida o superior a 5.000 canciones');
  const tracks = [],
    errors = [],
    seen = new Set(),
    ids = new Set(),
    mbids = new Set();
  for (const [i, row] of rows.entries()) {
    try {
      const t = normalizedTrack(row, uuid),
        key = [t.artist, t.title].map((value) => value
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '')
          .toLowerCase()
          .replace(/\s+/g, ' ')).join('\t');
      const mbid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(t.mbid || '') ? t.mbid.toLowerCase() : null;
      if (seen.has(key) || ids.has(t.id) || (mbid && mbids.has(mbid))) throw Error('Canción repetida');
      if (mbid) mbids.add(mbid);
      seen.add(key);
      ids.add(t.id);
      tracks.push(t);
    } catch (e) {
      errors.push(`Fila ${i + 1}: ${e.message}`);
    }
  }
  if (!tracks.length) throw Error(errors[0] || 'No hay canciones válidas');
  return { name, tracks, errors };
}
export function freshV3() {
  return { version: 3, decks: official, selectedId: 'hits', history: {}, match: null, links: {} };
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
  if (raw.trim() && !url) throw Error('Pega un enlace de una canción de YouTube Music');
  const links = { ...state.links };
  if (url) links[trackId] = url;
  else delete links[trackId];
  return {
    ...state,
    links,
    decks: state.decks.map((x) => ({
      ...x,
      tracks: x.tracks.map((t) =>
        t.id === trackId ? { ...t, youtubeUrl: url || youtubeLinks[t.id] || null } : t,
      ),
    })),
  };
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
  return {
    ...state,
    links,
    decks: state.decks.map((d) => ({
      ...d,
      tracks: d.tracks.map((t) =>
        t.id !== trackId ? t : d.id === deckId ? track : { ...t, youtubeUrl: track.youtubeUrl },
      ),
    })),
    match: closesMatch ? null : match,
  };
}
function recoverMatch(m, decks, history) {
  if (!record(m)) return null;
  const d = decks.find((d) => d.id === m.deckId);
  if (
    !d ||
    !Array.isArray(m.players) ||
    m.players.length < 1 ||
    m.players.length > 10 ||
    !Array.isArray(m.pile) ||
    !['warmup', 'warmupReveal', 'place', 'challenge', 'reveal', 'result', 'finished'].includes(m.phase) ||
    !Number.isInteger(m.turn) ||
    !m.players[m.turn] ||
    !Number.isInteger(m.goal) ||
    m.goal < 3 ||
    m.goal > 15
  )
    return null;
  const ids = new Map(d.tracks.filter(playable).map((t) => [t.id, t]));
  if (
    typeof m.coop !== 'boolean' ||
    (m.coop ? m.players.length !== 1 : m.players.length < 2) ||
    typeof m.tokens !== 'boolean' ||
    !Number.isInteger(m.round) ||
    m.round < 1
  )
    return null;
  const playerIds = new Set(),
    cardIds = new Set();
  for (const p of m.players) {
    if (
      !record(p) ||
      !text(p.id) ||
      playerIds.has(p.id) ||
      !text(p.name) ||
      !['original', 'pro', 'expert', 'coop'].includes(p.mode) ||
      m.coop !== (p.mode === 'coop') ||
      !Number.isInteger(p.tokens) ||
      p.tokens < 0 ||
      p.tokens > 5 ||
      !Array.isArray(p.cards) ||
      !p.cards.length ||
      p.cards.length > m.goal
    )
      return null;
    playerIds.add(p.id);
    let prev = -Infinity;
    for (const id of p.cards) {
      if (!ids.has(id) || cardIds.has(id) || ids.get(id).year < prev) return null;
      prev = ids.get(id).year;
      cardIds.add(id);
    }
  }
  if (
    !ids.has(m.current) ||
    m.pile.some((id) => !ids.has(id) || cardIds.has(id) || id === m.current) ||
    new Set(m.pile).size !== m.pile.length
  )
    return null;
  if (!['result', 'finished'].includes(m.phase) && cardIds.has(m.current)) return null;
  if (['warmup', 'warmupReveal'].includes(m.phase) && (
    m.coop || !m.tokens || m.round !== 1 || m.players[m.turn].mode !== 'original' ||
    m.slot !== null || m.result !== null || m.winner !== null || m.reason !== null ||
    !Array.isArray(m.challenges) || m.challenges.length ||
    m.players.some((p, i) => p.cards.length !== 1 ||
      (p.mode === 'original' && (i >= m.turn ? p.tokens !== 1 : ![1, 2].includes(p.tokens))))
  )) return null;
  if (
    ['challenge', 'reveal'].includes(m.phase) &&
    (!Number.isInteger(m.slot) || m.slot < 0 || m.slot > m.players[m.turn].cards.length)
  )
    return null;
  if (
    !Array.isArray(m.challenges) ||
    m.challenges.some(
      (c) =>
        !record(c) ||
        !playerIds.has(c.playerId) ||
        c.playerId === m.players[m.turn].id ||
        !Number.isInteger(c.slot) ||
        c.slot < 0 ||
        c.slot > m.players[m.turn].cards.length,
    ) ||
    new Set(m.challenges.map((c) => c.playerId)).size !== m.challenges.length ||
    new Set(m.challenges.map((c) => c.slot)).size !== m.challenges.length
  )
    return null;
  if (m.winner !== null && !playerIds.has(m.winner)) return null;
  if (
    m.result !== null &&
    (!record(m.result) ||
      m.result.trackId !== m.current ||
      (m.result.wonBy !== null && !playerIds.has(m.result.wonBy)))
  )
    return null;
  // Reconcile visible cards and revealed songs after partial persistence.
  const used = new Set(history[d.id] || []);
  for (const id of cardIds) used.add(id);
  if (['reveal', 'result'].includes(m.phase) || m.result?.trackId === m.current)
    used.add(m.current);
  history[d.id] = [...used];
  return { ...m, players: assignPlayerColors(m.players) };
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
  state.match = recoverMatch(raw.match, state.decks, state.history);
  return state;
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
  if (obj?.format !== 'hitsterbrainz-backup') throw Error('No es una copia de HitsterBrainz');
  if (obj.version === 1 && obj.state?.version === 2) return migrateV2(parseV2Backup(raw).state);
  if (
    obj.version !== 2 ||
    obj.state?.version !== 3 ||
    !Array.isArray(obj.state.decks) ||
    !record(obj.state.history) ||
    !record(obj.state.links) ||
    !('match' in obj.state)
  )
    throw Error('Copia incompatible');
  const state = normalizeV3(obj.state);
  if (
    state.selectedId !== obj.state.selectedId ||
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
