export const LARGE_TEXT_KEY = 'hitsterbrainz.display.largeText';
export function readLargeText(storage) {
  try {
    return storage.getItem(LARGE_TEXT_KEY) === 'true';
  } catch {
    return false;
  }
}
export function saveLargeText(storage, enabled) {
  try {
    storage.setItem(LARGE_TEXT_KEY, enabled ? 'true' : 'false');
    return true;
  } catch {
    return false;
  }
}
