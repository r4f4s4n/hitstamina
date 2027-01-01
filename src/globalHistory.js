// The same recording can occur in multiple decks and may have different imported IDs.
// Persist identity aliases independently of deck membership so deleting/reimporting
// a deck cannot accidentally make consumed recordings available again.
import { normalizeSearch } from './searchText.js';
import { youtubeTrackUrl } from './youtube.js';

const validAlias = (value) => typeof value === 'string' && value.length <= 600 &&
  /^(id|song|mbid|yt):.+$/u.test(value);

export function songAliases(track) {
  const aliases = [];
  if (typeof track.id === 'string' && track.id) aliases.push('id:' + track.id);
  const normalize = (s) => normalizeSearch(s ?? '').replace(/[^\p{L}\p{N}]+/gu, '');
  const artist = normalize(track.artist);
  // Change and Chang’e are distinct recordings by the same band.
  const title = artist.startsWith('kinggizzard') && /^chang['’]e$/i.test(track.title)
    ? "chang'e" : normalize(track.title);
  if (artist && title) aliases.push('song:' + JSON.stringify([artist, title]));
  if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(track.mbid || ''))
    aliases.push('mbid:' + track.mbid.toLowerCase());
  const url = youtubeTrackUrl(track.youtubeUrl);
  if (url) aliases.push('yt:' + new URL(url).searchParams.get('v'));
  return aliases.filter(validAlias);
}

function rememberAliases(history, aliases) {
  const keys = new Set(aliases.filter(validAlias));
  if (!keys.size) return history;
  const matches = [];
  for (const [i, group] of history.entries()) {
    if (group.some((key) => keys.has(key))) {
      matches.push(i);
      for (const key of group) keys.add(key);
    }
  }
  if (!matches.length) return [...history, [...keys]];
  // A correction/import can connect previously independent records. Merge all
  // intersecting groups and retain their original ordering.
  const selected = new Set(matches), first = matches[0];
  const joined = [...new Set([...history[first], ...keys])];
  if (matches.length === 1 && joined.length === history[first].length) return history;
  return history.flatMap((group, i) => i === first ? [joined] : selected.has(i) ? [] : [group]);
}

export function normalizeGlobalHistory(raw) {
  let result = [];
  if (!Array.isArray(raw)) return result;
  for (const group of raw)
    if (Array.isArray(group)) result = rememberAliases(result, group);
  return result;
}

export function validGlobalHistory(raw) {
  if (!Array.isArray(raw)) return false;
  const seen = new Set();
  for (const group of raw) {
    if (!Array.isArray(group) || !group.length) return false;
    for (const alias of group) {
      if (!validAlias(alias) || seen.has(alias)) return false;
      seen.add(alias);
    }
  }
  return true;
}

export const rememberSong = (history, track) => rememberAliases(history, songAliases(track));

/** Recover legacy maps and provenance without requiring their continued existence. */
export function mergeDeckHistory(history, decks, legacyHistory) {
  let result = history;
  for (const deck of decks) {
    const ids = new Set(Array.isArray(legacyHistory?.[deck.id]) ? legacyHistory[deck.id] : []);
    if (!ids.size) continue;
    for (const track of deck.tracks)
      if (ids.has(track.id)) result = rememberSong(result, track);
  }
  return result;
}

export function historyForState(state) {
  return state.globalHistory ?? mergeDeckHistory([], state.decks, state.history);
}
export const globalKeys = (state) => new Set(historyForState(state).flat());
export const songIsUsed = (keys, track) => songAliases(track).some((key) => keys.has(key));
export function usedForDeck(state, deck) {
  const keys = globalKeys(state);
  return new Set(deck.tracks.filter((track) => songIsUsed(keys, track)).map((track) => track.id));
}

// Exclude both consumed recordings and repeated aliases inside a candidate set.
export function uniqueUnplayed(tracks, keys) {
  const seen = new Set(keys);
  return tracks.filter((track) => {
    const aliases = songAliases(track);
    const repeated = aliases.some((key) => seen.has(key));
    aliases.forEach((key) => seen.add(key));
    return !repeated;
  });
}
