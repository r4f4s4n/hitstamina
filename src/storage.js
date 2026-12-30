import { freshState, isBuiltInDeck, normalizeSavedState, STORAGE_KEY } from './game.js';

// Persist only the changing data. Built-in catalogues are always reconstructed
// from the installed app. Keep the tiny demo deck for backwards compatibility.
export function persistentSnapshot(state, { includeDemo = true } = {}) {
  const decks = state.decks.filter(
    (deck) => !isBuiltInDeck(deck.id) || (includeDemo && deck.id === 'demo'),
  );
  const history = Object.fromEntries(
    state.decks.flatMap((deck) => {
      const ids = new Set(deck.tracks.map((track) => track.id));
      const list = state.history?.[deck.id];
      const valid = Array.isArray(list) ? [...new Set(list.filter((id) => ids.has(id)))] : [];
      return valid.length ? [[deck.id, valid]] : [];
    }),
  );
  return { version: 2, decks, selectedId: state.selectedId, game: state.game ?? null, history };
}

export function serializeState(state) {
  return JSON.stringify(persistentSnapshot(state));
}

export class StorageConflictError extends Error {
  constructor() {
    super('El estado guardado cambió en otra ventana.');
    this.name = 'StorageConflictError';
  }
}

export function saveState(storage, state, { expectedRaw } = {}) {
  const value = serializeState(state);
  const old = typeof storage.getItem === 'function' ? storage.getItem(STORAGE_KEY) : undefined;
  if (expectedRaw !== undefined && old !== expectedRaw) throw new StorageConflictError();
  if (old !== value) storage.setItem(STORAGE_KEY, value);
  return value;
}

function decode(raw) {
  try {
    return normalizeSavedState(JSON.parse(raw));
  } catch {
    return freshState();
  }
}

// A session tracks the exact last observed storage value. Storage events give
// immediate notice, and each mutation checks again before writing. A stale
// window is never intentionally allowed to overwrite a newer visible record.
export function createPersistentSession(storageProvider) {
  let raw = null,
    state,
    dirty = false;
  try {
    raw = storageProvider().getItem(STORAGE_KEY);
  } catch {}
  state = decode(raw);
  function hasConflict() {
    try {
      return storageProvider().getItem(STORAGE_KEY) !== raw;
    } catch {
      return false;
    }
  }
  function update(action, { requireSaved = false } = {}) {
    if (hasConflict()) return { status: 'conflict', state, dirty };
    const next = typeof action === 'function' ? action(state) : action;
    if (next === state && !dirty) return { status: 'saved', state, dirty };
    try {
      raw = saveState(storageProvider(), next, { expectedRaw: raw });
      state = next;
      dirty = false;
      return { status: 'saved', state, dirty };
    } catch (error) {
      if (error instanceof StorageConflictError) return { status: 'conflict', state, dirty };
      if (requireSaved) return { status: 'failed', state, dirty };
      state = next;
      dirty = true;
      return { status: 'unsaved', state, dirty };
    }
  }
  function reload() {
    try {
      raw = storageProvider().getItem(STORAGE_KEY);
      state = decode(raw);
      dirty = false;
      return { status: 'saved', state, dirty };
    } catch {
      return { status: 'failed', state, dirty };
    }
  }
  return { getState: () => state, hasConflict, update, reload };
}
