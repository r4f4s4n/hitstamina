import { isBuiltInDeck, normalizeTrack, usedTracks } from './game.js';

export const MAX_DECK_NAME = 70;
function validName(value) {
  const name = String(value ?? '').trim();
  if (!name || name.length > MAX_DECK_NAME)
    throw new Error('Introduce un nombre de hasta 70 caracteres.');
  return name;
}

// A deck's identity is independent of its display name. Renaming or creating
// a new deck cannot reset a running game or the consumed-song history.
export function addPersonalDeck(state, id, name, tracks = []) {
  if (
    typeof id !== 'string' ||
    !id ||
    id !== id.trim() ||
    ['__proto__', 'constructor', 'prototype'].includes(id) ||
    state.decks.some((d) => d.id === id)
  )
    throw new Error('El identificador del mazo no es válido.');
  return {
    ...state,
    decks: [...state.decks, { id, name: validName(name), tracks }],
    selectedId: id,
  };
}

export function renamePersonalDeck(state, id, name) {
  if (isBuiltInDeck(id) || !state.decks.some((d) => d.id === id))
    throw new Error('No se puede cambiar el nombre de este mazo.');
  const newName = validName(name);
  return { ...state, decks: state.decks.map((d) => (d.id === id ? { ...d, name: newName } : d)) };
}

// Only deleting or replacing an ID referenced by a saved game invalidates that
// game. Adding songs or correcting metadata keeps its order and score intact.
export function gameReferencesTrack(state, deckId, trackId) {
  return state.game?.deckId === deckId && state.game.order.includes(trackId);
}

function editableDeck(state, id) {
  const deck = state.decks.find((d) => d.id === id);
  if (!deck || isBuiltInDeck(id)) throw new Error('Este mazo no se puede modificar.');
  return deck;
}

function mutateTracks(state, deck, tracks, oldId, newId, allowClose) {
  const invalidatesGame = oldId && oldId !== newId && gameReferencesTrack(state, deck.id, oldId);
  if (invalidatesGame && !allowClose)
    throw new Error('Confirma primero el cierre de la partida guardada.');
  // A corrected link remains the same card for the purpose of the history.
  // Removing a card removes its own history entry, not other cards' entries.
  let history = state.history;
  const used = usedTracks(state, deck.id);
  if (oldId && oldId !== newId && used.includes(oldId)) {
    const updated = [
      ...new Set(used.flatMap((id) => (id === oldId ? (newId ? [newId] : []) : [id]))),
    ];
    history = { ...state.history };
    if (updated.length) history[deck.id] = updated;
    else delete history[deck.id];
  }
  return {
    ...state,
    decks: state.decks.map((d) => (d.id === deck.id ? { ...d, tracks } : d)),
    game: invalidatesGame ? null : state.game,
    history,
  };
}

export function savePersonalTrack(
  state,
  deckId,
  input,
  editingId = null,
  { allowClose = false } = {},
) {
  const deck = editableDeck(state, deckId);
  const old = editingId === null ? null : deck.tracks.find((t) => t.id === editingId);
  if (editingId !== null && !old) throw new Error('La canción que estás editando ya no existe.');
  const track = normalizeTrack(input);
  if (deck.tracks.some((t) => t.id === track.id && t.id !== editingId))
    throw new Error('Esta pista ya existe en el mazo.');
  if (old?.id === track.id && !track.album) track.album = old.album || '';
  const tracks = old
    ? deck.tracks.map((t) => (t.id === editingId ? track : t))
    : [...deck.tracks, track];
  return mutateTracks(state, deck, tracks, editingId, track.id, allowClose);
}

export function removePersonalTrack(state, deckId, trackId, { allowClose = false } = {}) {
  const deck = editableDeck(state, deckId);
  if (!deck.tracks.some((t) => t.id === trackId)) throw new Error('Esta canción ya no existe.');
  return mutateTracks(
    state,
    deck,
    deck.tracks.filter((t) => t.id !== trackId),
    trackId,
    null,
    allowClose,
  );
}
