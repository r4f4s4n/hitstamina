import { captureFinish } from './matchArchive.js';
import { V3_KEY, OLD_KEY, normalizeV3, migrateV2, freshV3, snapshot } from './v3state.js';
export function createV3Session(provider) {
  let raw = null,
    state,
    dirty = false;
  function read() {
    try {
      raw = provider().getItem(V3_KEY);
      const v2 = provider().getItem(OLD_KEY);
      return raw === null
        ? v2
          ? migrateV2(JSON.parse(v2))
          : freshV3()
        : normalizeV3(JSON.parse(raw));
    } catch {
      return freshV3();
    }
  }
  state = read();
  function conflict() {
    try {
      return provider().getItem(V3_KEY) !== raw;
    } catch {
      return false;
    }
  }
  function update(action, { requireSaved = false, recovery = false } = {}) {
    if (conflict()) return { status: 'conflict', state, dirty };
    const next = typeof action === 'function' ? captureFinish(state, action(state)) : action;
    if (next === state && !dirty) return { status: 'saved', state, dirty };
    try {
      const storage = provider(),
        encoded = JSON.stringify(recovery
          ? { ...JSON.parse(raw), archive:next.archive }
          : snapshot(next));
      if (storage.getItem(V3_KEY) !== raw) return { status: 'conflict', state, dirty };
      storage.setItem(V3_KEY, encoded);
      raw = encoded;
      state = next;
      dirty = false;
      return { status: 'saved', state, dirty };
    } catch {
      if (requireSaved) return { status: 'failed', state, dirty };
      state = next;
      dirty = true;
      return { status: 'unsaved', state, dirty };
    }
  }
  function reload() {
    try {
      const current = provider().getItem(V3_KEY);
      const next = current === null ? read() : normalizeV3(JSON.parse(current));
      raw = current;
      state = next;
      dirty = false;
      return { status: 'saved', state, dirty };
    } catch {
      return { status: 'failed', state, dirty };
    }
  }
  return { getState: () => state, hasConflict: conflict, update, reload };
}
