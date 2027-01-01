import { gizzverse } from './data/gizzverse.js';
import { shareIndex } from './data/shareIndex.js';
import { globalKeys, historyForState, songAliases, rememberSong, songIsUsed } from './globalHistory.js';
import { byId as lookup, deckFor, pruneMatchPile } from './timeline.js';
import { freshV3 } from './v3state.js';

const official = freshV3().decks[0].tracks;
const byId = new Map(official.map((t) => [t.id, t]));
const byAlias = new Map();
shareIndex.forEach((id, i) => {
  const track = byId.get(id);
  if (track) for (const key of songAliases(track)) byAlias.set(key, i);
});
const labels = new Map([['h','Historial completo'], ['l','Legacy'], ['g','Generación 66'],
  ['k',gizzverse.name], ['s','Hits'], ['p','Mazo personal']]);
const prefix = '#escuchadas=';
const video = /^[A-Za-z0-9_-]{11}$/;
const perLink = 32;
const bytes = Math.ceil(shareIndex.length / 8);

// Detect truncated or altered links. This is a checksum, not authentication.
function check(text) {
  let n = 0;
  for (const c of text) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0;
  return n.toString(36);
}

export function matchGroups(state) {
  const m = state.match, deck = deckFor(state);
  if (!m || !deck || m.phase !== 'finished' || !Array.isArray(m.sharedIds)) return [];
  const ids = new Set(m.sharedIds);
  return deck.tracks.filter((t) => ids.has(t.id)).map(songAliases);
}

export function shareLinks(state, full, href) {
  const groups = full ? historyForState(state) : matchGroups(state);
  const kind = full ? 'h' : new Map([['legacy','l'],[gizzverse.id,'k'],['hits','s'],['generacion1966','g']]).get(state.match?.deckId) || 'p';
  const bits = new Uint8Array(bytes), others = new Set();
  let omitted = 0, count = 0;
  for (const group of groups) {
    const pos = group.map((key) => byAlias.get(key)).find(Number.isInteger);
    if (pos !== undefined) {
      const flag = 1 << (pos % 8);
      if (!(bits[pos >> 3] & flag)) count++;
      bits[pos >> 3] |= flag;
    } else {
      const key = group.find((k) => k.startsWith('yt:') && video.test(k.slice(3)));
      if (key) others.add(key.slice(3));
      else omitted++;
    }
  }
  const bitmap = count ? btoa(String.fromCharCode(...bits)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '') : '';
  const videos = [...others], links = [];
  const url = new URL(href);
  url.search = '';
  for (let i = 0; i < videos.length || (i === 0 && count); i += perLink) {
    const part = videos.slice(i, i + perLink);
    const data = ['1', kind, i === 0 ? bitmap : '', part.join('')].join('.');
    url.hash = prefix + data + '.' + check(data);
    links.push({ url: url.href, size: (i === 0 ? count : 0) + part.length });
  }
  return { links, omitted, total: count + videos.length };
}

export function readShare(fragment) {
  const invalid = () => { throw Error('Enlace incompleto o incompatible. Pide que te lo envíen de nuevo.'); };
  if (typeof fragment !== 'string' || fragment.length > 650 || !fragment.startsWith(prefix)) invalid();
  const parts = fragment.slice(prefix.length).split('.');
  const [version, kind, bitmap, extra, sum] = parts;
  if (parts.length !== 5 || version !== '1' || !labels.has(kind) ||
      sum !== check(parts.slice(0,4).join('.')) || extra.length % 11 || extra.length > perLink * 11) invalid();
  const tracks = [];
  if (bitmap) {
    if (!/^[\w-]+$/.test(bitmap) || bitmap.length !== Math.ceil(bytes * 8 / 6)) invalid();
    const raw = atob(bitmap.replaceAll('-','+').replaceAll('_','/'));
    for (let i = 0; i < bytes * 8; i++) {
      if (!(raw.charCodeAt(i >> 3) & (1 << (i % 8)))) continue;
      const t = byId.get(shareIndex[i]);
      if (!t) invalid();
      tracks.push(t);
    }
  }
  const seen = new Set();
  for (let i = 0; i < extra.length; i += 11) {
    const id = extra.slice(i, i + 11);
    if (!video.test(id) || seen.has(id) || byAlias.has('yt:' + id)) invalid();
    seen.add(id);
    tracks.push({ youtubeUrl: 'https://music.youtube.com/watch?v=' + id });
  }
  if (!tracks.length) invalid();
  return { label: labels.get(kind), tracks };
}

export function previewShare(state, fragment) {
  const { label, tracks } = readShare(fragment);
  return previewTracks(state, tracks, label);
}

export function previewTracks(state, tracks, label) {
  const local = new Map();
  for (const d of state.decks) for (const t of d.tracks) {
    if (t.youtubeUrl) local.set(t.youtubeUrl, t);
  }
  const keys = globalKeys(state);
  const current = lookup(deckFor(state), state.match?.current);
  const untouched = current && !songIsUsed(keys, current);
  let globalHistory = historyForState(state), added = 0;
  for (const t of tracks) {
    const track = t.id ? t : local.get(t.youtubeUrl) || t;
    if (songIsUsed(keys, track)) continue;
    added++;
    globalHistory = rememberSong(globalHistory, track);
    for (const key of songAliases(track)) keys.add(key);
  }
  let next = state;
  if (added) {
    next = pruneMatchPile({ ...state, globalHistory });
    // Preserve the host's current turn, even across a reload.
    const m = next.match;
    if (untouched && m.phase !== 'finished' && songIsUsed(keys, current))
      next = { ...next, match: { ...m, keepCurrent: m.current } };
  }
  return { label, total: tracks.length, added, next };
}
