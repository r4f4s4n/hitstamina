import { isBuiltInDeck } from './game.js';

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
