// Link-only integration. No video/audio API calls, downloads or embedded players.
export function youtubeTrackUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
    let id;
    if (
      ['music.youtube.com', 'www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(
        u.hostname,
      ) &&
      u.pathname === '/watch'
    )
      id = u.searchParams.get('v');
    else if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || '')) return null;
    return 'https://music.youtube.com/watch?v=' + id;
  } catch {
    return null;
  }
}
export function playbackLink(track) {
  const direct = youtubeTrackUrl(track.youtubeUrl);
  if (direct) return { url: direct, direct: true };
  const url = new URL('https://music.youtube.com/search');
  url.searchParams.set('q', track.artist + ' ' + track.title);
  return { url: url.href, direct: false };
}
