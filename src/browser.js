// Browser-facing utilities shared by library, backup and game views.
export function buildHostUrl(id, href) {
  const url = new URL(href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('host', id);
  return url.href;
}

export const createDeckId = () =>
  globalThis.crypto?.randomUUID?.() || `deck-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function downloadFile(name, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Browser chrome may shrink the visual viewport without changing layout.
// During pinch zoom, keep the layout height so the app does not jump.
export function visibleViewportHeight(innerHeight, viewport) {
  const height = viewport && Math.abs(viewport.scale - 1) < 0.01
    ? Math.min(innerHeight, viewport.height)
    : innerHeight;

  return height > 0 ? Math.floor(height) : null;
}
