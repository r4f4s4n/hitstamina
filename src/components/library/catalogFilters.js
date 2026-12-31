import { playable } from '../../timeline.js';
import { playbackLink } from '../../youtube.js';

export const CATALOG_PAGE_SIZE = 30;
export const INITIAL_CATALOG_FILTERS = { query: '', filter: 'all', decade: 'all', page: 0 };

export function normalizeSearch(value) {
  return String(value)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** Derive a visible page without mutating the deck or its history. */
export function catalogPage(tracks, used, { query, filter, decade, page }) {
  const decades = [...new Set(tracks.filter(playable).map((t) => Math.floor(t.year / 10) * 10))]
    .sort((a, b) => a - b);
  const search = normalizeSearch(query);
  const filtered = tracks.filter(
    (t) =>
      normalizeSearch(t.title + ' ' + t.artist + ' ' + (t.year || '')).includes(search) &&
      (filter === 'all' ||
        (filter === 'used'
          ? used.has(t.id)
          : filter === 'remaining'
            ? !used.has(t.id) && playable(t)
            : filter === 'direct'
              ? playbackLink(t).direct
              : !playbackLink(t).direct)) &&
      (decade === 'all' || Math.floor(t.year / 10) * 10 === Number(decade)),
  );
  const totalPages = Math.ceil(filtered.length / CATALOG_PAGE_SIZE);
  const actualPage = Math.min(page, Math.max(0, totalPages - 1));
  return {
    decades,
    totalPages,
    actualPage,
    totalTracks: filtered.length,
    visibleTracks: filtered.slice(actualPage * CATALOG_PAGE_SIZE, (actualPage + 1) * CATALOG_PAGE_SIZE),
  };
}
