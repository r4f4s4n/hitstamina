import { matchReferencesTrack } from './timeline.js';
import { isOfficial } from './v3state.js';
import { normalizeSearch } from './searchText.js';

function customDeck(state, deckId) {
  const deck = state.decks.find((d) => d.id === deckId);
  if (!deck || isOfficial(deckId)) throw Error('No se puede modificar este mazo');
  return deck;
}

function replaceDeck(state, deckId, change) {
  return {
    ...state,
    decks: state.decks.map((deck) => (deck.id === deckId ? change(deck) : deck)),
  };
}

export function renameCustomDeck(state, deckId, name) {
  customDeck(state, deckId);
  const trimmed = name.trim();
  if (!trimmed) throw Error('Introduce un nombre');
  return replaceDeck(state, deckId, (deck) => ({ ...deck, name: trimmed }));
}

export function deleteCustomDeck(state, deckId) {
  customDeck(state, deckId);
  return {
    ...state,
    replays: Object.fromEntries(Object.entries(state.replays || {}).filter(([id]) => id !== deckId)),
    history: Object.fromEntries(Object.entries(state.history).filter(([id]) => id !== deckId)),
    match: state.match?.deckId === deckId ? null : state.match,
    decks: state.decks.filter((deck) => deck.id !== deckId),
    selectedId: 'hits',
  };
}

/** The caller normalizes and validates the input with makeTrack. */
export function appendCustomTrack(state, deckId, track) {
  const deck = customDeck(state, deckId);
  const key = normalizeSearch(track.title + ' ' + track.artist);
  if (deck.tracks.some((t) => normalizeSearch(t.title + ' ' + t.artist) === key))
    throw Error('La canción ya existe');
  return replaceDeck(state, deckId, (d) => ({ ...d, tracks: [...d.tracks, track] }));
}

export function removeCustomTrack(state, deckId, trackId, { allowClose = false } = {}) {
  const deck = customDeck(state, deckId);
  if (!deck.tracks.some((track) => track.id === trackId)) throw Error('Canción no disponible');
  const closesMatch = matchReferencesTrack(state.match, deckId, trackId);
  if (closesMatch && !allowClose)
    throw Error('Este cambio requiere cerrar la partida guardada');
  const replays = { ...state.replays };
  if (replays[deckId]) {
    replays[deckId] = replays[deckId].filter(id => id !== trackId);
    if (!replays[deckId].length) delete replays[deckId];
  }
  return {
    ...replaceDeck(state, deckId, (d) => ({
      ...d,
      tracks: d.tracks.filter((track) => track.id !== trackId),
    })),
    replays,
    match: closesMatch ? null : state.match,
    history: {
      ...state.history,
      [deckId]: (state.history[deckId] || []).filter((id) => id !== trackId),
    },
  };
}
