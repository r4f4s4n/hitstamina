import { normalizeTrack, csvRows } from './game.js';
import { youtubeTrackUrl } from './youtube.js';
import { record, text } from './stateShape.js';

export function normalizedTrack(row, uuid, { importing = false } = {}) {
  if (!record(row)) throw Error('Fila inválida');
  const fields = Object.fromEntries(
    Object.entries(row).map(([k, v]) => [
      k
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .replace(/[ _-]/g, ''),
      v,
    ]),
  );
  const credits = Array.isArray(row['artist-credit'])
    ? row['artist-credit']
        .map((c) => (c.name || c.artist?.name || '') + (c.joinphrase || ''))
        .join('')
    : '';
  const title = text(
      fields.title || fields.name || fields.titulo || fields.track || fields.trackname,
    ),
    artist = text(
      fields.artist || fields.artists || fields.artista || fields.artistname || credits,
    );
  const y =
    fields.year ??
    fields.ano ??
    fields.releaseddate ??
    fields.releasedate ??
    fields.firstreleasedate ??
    '';
  const year = y === '' || y === null ? null : Number(String(y).slice(0, 4));
  if (!title || !artist) throw Error('Faltan título o artista');
  if (
    year !== null &&
    (!Number.isInteger(year) || year < 1000 || year > new Date().getFullYear() + 1)
  )
    throw Error('Año inválido');
  const relation = Array.isArray(row.relations)
    ? row.relations.find(
        (r) =>
          r.ended !== true &&
          ['streaming page', 'free streaming'].includes(r.type) &&
          youtubeTrackUrl(r.url?.resource),
      )
    : null;
  const raw =
    fields.youtubeurl ||
    fields.youtube ||
    fields.link ||
    fields.url ||
    relation?.url?.resource ||
    '';
  const youtubeUrl = youtubeTrackUrl(raw);
  let oldUrl = null;
  if (raw && !youtubeUrl && !importing) {
    try {
      oldUrl = normalizeTrack({ ...row, title, artist, year: year || '', url: raw }).url;
    } catch {
      throw Error('Enlace de canción no válido');
    }
  }
  const id = text(row.id) || uuid();
  if (!id || id.length > 128 || ['__proto__', 'constructor', 'prototype'].includes(id))
    throw Error('Identificador inválido');
  return {
    id,
    title: title.slice(0, 250),
    artist: artist.slice(0, 250),
    album: text(row.album || fields.albumname).slice(0, 250),
    year,
    url: oldUrl || null,
    youtubeUrl: youtubeUrl || null,
    mbid: text(row.mbid) || (credits ? text(row.id) : null) || null,
  };
}
export function validateImport(raw, uuid) {
  if (typeof raw !== 'string' || raw.length > 2_000_000) throw Error('El archivo supera 2 MB');
  let str = raw.trim().replace(/^\uFEFF/, '');
  const fence = str.match(/^```(?:json|csv)?\s*\r?\n([\s\S]*?)\r?\n```$/i);
  if (fence) str = fence[1].trim();
  if (!str) throw Error('Añade una lista de canciones');
  let rows, name = '';
  if (/^[\[{]/.test(str)) {
    let d;
    try {
      d = JSON.parse(str);
    } catch {
      throw Error('JSON inválido');
    }
    name = record(d) ? text(d.name).slice(0, 70) : '';
    rows = Array.isArray(d)
      ? d
      : record(d) ? d.tracks || d.recordings || (Array.isArray(d['artist-credit']) ? [d] : null) : null;
  } else rows = csvRows(str);
  if (!Array.isArray(rows) || !rows.length || rows.length > 5000)
    throw Error('Lista inválida o superior a 5.000 canciones');
  let missingLinks = 0;
  const tracks = [],
    errors = [],
    seen = new Set(),
    ids = new Set(),
    mbids = new Set();
  for (const [i, row] of rows.entries()) {
    try {
      const t = normalizedTrack(row, uuid, { importing: true });
      if (!t.youtubeUrl) {
        missingLinks++;
        continue;
      }
      const key = [t.artist, t.title].map((value) => value
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '')
          .toLowerCase()
          .replace(/\s+/g, ' ')).join('\t');
      const mbid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(t.mbid || '') ? t.mbid.toLowerCase() : null;
      if (seen.has(key) || ids.has(t.id) || (mbid && mbids.has(mbid))) throw Error('Canción repetida');
      if (mbid) mbids.add(mbid);
      seen.add(key);
      ids.add(t.id);
      tracks.push(t);
    } catch (e) {
      errors.push(`Fila ${i + 1}: ${e.message}`);
    }
  }
  if (!tracks.length && !missingLinks) throw Error(errors[0] || 'No hay canciones válidas');
  return { name, tracks, errors, missingLinks, total: rows.length };
}
