import {legacyDeck} from './data/legacy.js';
import {hitsDeck,hostTrack as baseHostTrack} from './data/hits.js';
import {generacionDeck} from './data/generacion.js';
export {legacyDeck,hitsDeck,generacionDeck};
export const hostTrack=id=>baseHostTrack(id)||generacionDeck.tracks.find(t=>t.id===id);
// The game is independent of every playback provider. Track URLs are opened only
// after a user action; no media, account credentials or third-party APIs are used.
export const STORAGE_KEY = 'hitsterfy.v2';
const YEAR_LIMIT = new Date().getFullYear() + 1;
const QOBUZ_HOSTS = new Set(['open.qobuz.com', 'play.qobuz.com', 'www.qobuz.com', 'qobuz.com']);
const clean = value => String(value ?? '').trim();
const normalized = value => clean(value).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function qobuzTrackLink(raw) {
  const value = clean(raw);
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !QOBUZ_HOSTS.has(url.hostname) || url.username || url.password || url.port) return null;
    const path = url.pathname.match(/^\/(?:[a-z]{2}-[a-z]{2}\/)?track\/(\d+)\/?$/i);
    if (path) return { id: path[1], url: `https://open.qobuz.com/track/${path[1]}` };
    const trackId = url.searchParams.get('track');
    const album = url.pathname.match(/^\/album\/([a-z0-9]+)\/?$/i);
    if (url.hostname === 'play.qobuz.com' && album && /^\d+$/.test(trackId || '')) return { id: trackId, url: `https://play.qobuz.com/album/${album[1]}?track=${trackId}` };
  } catch { /* malformed URL */ }
  return null;
}

const field = (row, ...names) => {
  const fields = Object.fromEntries(Object.entries(row).map(([k,v]) => [normalized(k).replace(/[ _-]/g, ''), v]));
  for (const name of names) { const result = fields[normalized(name).replace(/[ _-]/g, '')]; if (result !== undefined && result !== null && clean(result)) return result; }
  return '';
};

export function normalizeTrack(row) {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) throw new Error('fila inválida');
  const title = clean(field(row, 'title', 'track', 'name', 'titulo', 'cancion', 'trackname'));
  const artist = clean(field(row, 'artist', 'artists', 'artista', 'artistname'));
  const album = clean(field(row, 'album', 'albumname'));
  const yearValue = clean(field(row, 'year', 'año', 'anio', 'releasedDate', 'releaseDate', 'releaseYear', 'fecha'));
  const yearMatch = yearValue.match(/^(\d{4})(?:$|[-/T])/);
  const year = yearMatch ? Number(yearMatch[1]) : null;
  if (yearValue && (!year || year < 1000 || year > YEAR_LIMIT)) throw new Error('año inválido (usa AAAA)');
  const rawId = clean(field(row, 'trackId', 'qobuzId', 'id'));
  const platform = normalized(field(row, 'platform', 'provider'));
  const rawLink = clean(field(row, 'url', 'qobuzUrl', 'qobuz', 'enlace', 'link'));
  const link = qobuzTrackLink(rawLink) || (!rawLink && platform === 'qobuz' && /^\d+$/.test(rawId) ? qobuzTrackLink(`https://open.qobuz.com/track/${rawId}`) : null);
  if (!title || !artist) throw new Error('faltan título o artista');
  if (!link) throw new Error('falta un enlace de pista Qobuz válido');
  return { id: link.id, title: title.slice(0, 250), artist: artist.slice(0, 250), album: album.slice(0, 250), year, url: link.url };
}

// CSV RFC 4180 style; supports comma, semicolon or tab and quoted line breaks.
export function csvRows(source) {
  const text = source.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const delimiter = firstLine.includes('\t') ? '\t' : firstLine.includes(';') ? ';' : ',';
  let rows = [], row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else if (quoted || cell === '') quoted = !quoted;
      else cell += char;
    } else if (char === delimiter && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); if (row.some(clean)) rows.push(row); row = []; cell = '';
    } else cell += char;
  }
  if (quoted) throw new Error('El CSV contiene una comilla sin cerrar.');
  row.push(cell); if (row.some(clean)) rows.push(row);
  if (rows.length < 2) throw new Error('Añade las cabeceras y al menos una canción.');
  const [header, ...data] = rows;
  return data.map(r => Object.fromEntries(header.map((h,i) => [h, r[i] ?? ''])));
}

// Only explicit, active streaming relationships, never album URLs or inferred IDs.
export function musicBrainzRecording(recording) {
  if (!recording || !Array.isArray(recording['artist-credit'])) throw new Error('metadatos de MusicBrainz incompletos');
  const artist = recording['artist-credit'].map(credit => (credit.name || credit.artist?.name || '') + (credit.joinphrase || '')).join('');
  const links = (Array.isArray(recording.relations) ? recording.relations : [])
    .filter(r => r.ended !== true && ['streaming page', 'free streaming'].includes(r.type))
    .map(r => qobuzTrackLink(r.url?.resource))
    .filter(Boolean);
  if (!links.length) throw new Error('sin enlace de pista Qobuz asociado en MusicBrainz');
  return normalizeTrack({title: recording.title, artist, year: recording['first-release-date'] || '', url: links[0].url});
}

export function importTracks(source) {
  const trimmed = clean(source).replace(/^\uFEFF/, '');
  if (!trimmed) throw new Error('Pega o selecciona un archivo con canciones.');
  let rows;
  if (/^[\[{]/.test(trimmed)) {
    let data;
    try { data = JSON.parse(trimmed); } catch { throw new Error('JSON inválido.'); }
    rows = Array.isArray(data) ? data : data.tracks || data.recordings || (Array.isArray(data['artist-credit']) ? [data] : null);
    if (!Array.isArray(rows)) throw new Error('El JSON debe ser una lista de canciones o contener tracks.');
  } else rows = csvRows(trimmed);
  if (rows.length > 5000) throw new Error('El límite de importación es 5.000 canciones por mazo.');
  const tracks = [], errors = [], seenIds = new Set();
  for (const [i,row] of rows.entries()) {
    try {
      const track = Array.isArray(row?.['artist-credit']) ? musicBrainzRecording(row) : normalizeTrack(row);
      if (seenIds.has(track.id)) throw new Error('pista duplicada');
      seenIds.add(track.id); tracks.push(track);
    } catch (error) { errors.push(`Canción ${i + 1}: ${error.message}`); }
  }
  if (!tracks.length) throw new Error(errors[0] || 'No se encontraron canciones.');
  return { tracks, errors };
}

export const csvTemplate = 'title,artist,year,url\n';
export const demoTracks = [
  { id: '396556873', title: 'Sensiz Isınmaz', artist: 'Sena Gül', year: null, url: 'https://open.qobuz.com/track/396556873' },
  { id: '406227308', title: 'Kaybettim Yirmilerimde (Hamam Sessions)', artist: 'Sena Gül', year: null, url: 'https://open.qobuz.com/track/406227308' },
  { id: '193860288', title: 'Güz Defteri (2020 Model: Murathan Mungan)', artist: 'Koray Candemir', year: 2020, url: 'https://open.qobuz.com/track/193860288' },
  { id: '202647305', title: 'Sing (From The Terrell Show: Season 6)', artist: 'Terrell Grice & Ashly Williams', year: 2023, url: 'https://open.qobuz.com/track/202647305' }
];
export const demoDeck = { id: 'demo', name: 'Mazo de prueba', tracks: demoTracks.map(normalizeTrack) };

export function shuffle(items, random = Math.random) {
  const values = [...items];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export function newGame(deck, random = Math.random, used = [], limit = Infinity) {
  if (limit !== Infinity && (!Number.isSafeInteger(limit) || limit < 1)) throw new Error('Duración de partida inválida.');
  const consumed = new Set(used);
  const order = shuffle([...new Set(deck.tracks.map(t => t.id))].filter(id => !consumed.has(id)), random).slice(0,limit);
  if (!order.length) throw new Error('No quedan canciones pendientes en este mazo.');
  return { deckId: deck.id, order, index: 0, revealed: false, results: [] };
}
export function revealRound(game) {
  return game.index >= game.order.length ? game : { ...game, revealed: true };
}
export function finishRound(game, outcome) {
  if (game.index >= game.order.length) return game;
  if (!['correct', 'incorrect', 'skipped'].includes(outcome)) throw new Error('Resultado inválido');
  if (outcome !== 'skipped' && !game.revealed) throw new Error('Primero revela la respuesta.');
  return { ...game, index: game.index + 1, revealed: false, results: [...game.results, { id: game.order[game.index], outcome }] };
}
// History is per deck and survives game restarts. Playback is external, so the
// round is consumed when its link/QR is accessed, revealed or deliberately skipped.
export function usedTracks(state, deckId) {
  const used=state.history?.[deckId];
  return Array.isArray(used)?used:[];
}
export function deckProgress(state, deck) {
  const played=new Set(usedTracks(state,deck.id));
  const used=deck.tracks.filter(t=>played.has(t.id)).length;
  return {used,remaining:deck.tracks.length-used,total:deck.tracks.length};
}
export function recordCurrentTrack(state) {
  const game=state.game;
  const id=game?.order[game.index];
  if(!id)return state;
  const old=usedTracks(state,game.deckId);
  if(old.includes(id))return state;
  return {...state,history:{...state.history,[game.deckId]:[...old,id]}};
}
export function startGame(state,deck,random=Math.random,limit=Infinity) {
  return {...state,selectedId:deck.id,game:newGame(deck,random,usedTracks(state,deck.id),limit)};
}
export function revealCurrentRound(state) {
  return {...recordCurrentTrack(state),game:revealRound(state.game)};
}
export function finishCurrentRound(state,outcome) {
  return {...recordCurrentTrack(state),game:finishRound(state.game,outcome)};
}
// Finishing early keeps only scored/skipped rounds in the summary. A song
// already accessed remains in history, but unplayed future songs are not used.
export function endGame(state) {
  const game=state.game;
  if(!game || game.index>=game.order.length) return state;
  const kept=game.revealed?recordCurrentTrack(state):state;
  if(!game.index) return {...kept,game:null};
  return {...kept,game:{...game,order:game.order.slice(0,game.index),revealed:false}};
}
export function resetDeckHistory(state,deckId) {
  const {[deckId]:removed,...history}=state.history||{};
  return {...state,history,game:state.game?.deckId===deckId?null:state.game};
}
const builtInDecks = [legacyDeck, hitsDeck, generacionDeck, demoDeck];
const builtInIds = new Set(builtInDecks.map(deck=>deck.id));
export const isBuiltInDeck = id => builtInIds.has(id);
export const freshState = () => ({ version: 2, decks: [...builtInDecks], selectedId: hitsDeck.id, game: null, history:{} });
const isRecord = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const outcomes = new Set(['correct','incorrect','skipped']);
const reservedIds = new Set(['__proto__','constructor','prototype']);

function recoverDecks(savedDecks) {
  // The installed catalogue is authoritative, even if an old saved copy
  // is incomplete or contains a damaged built-in entry.
  const decks = [...freshState().decks];
  const seen = new Set(decks.map(deck => deck.id));
  for (const entry of Array.isArray(savedDecks) ? savedDecks : []) {
    if (!isRecord(entry) || typeof entry.id !== 'string' || typeof entry.name !== 'string') continue;
    const id = clean(entry.id), name = clean(entry.name);
    if (!id || !name || seen.has(id) || reservedIds.has(id) || !Array.isArray(entry.tracks)) continue;
    const tracks = [], trackIds = new Set();
    for (const row of entry.tracks) {
      try {
        const track = normalizeTrack(row);
        if (trackIds.has(track.id)) continue;
        trackIds.add(track.id);
        tracks.push(track);
      } catch {
        // One incorrect row must not erase unrelated songs or entire decks.
      }
    }
    seen.add(id);
    decks.push({ id, name, tracks });
  }
  return decks;
}

function recoverGame(game, available) {
  const ids = available.get(game?.deckId);
  if (!isRecord(game) || !ids || !Array.isArray(game.order) || !game.order.length ||
      game.order.some(id => !ids.has(id)) || new Set(game.order).size !== game.order.length ||
      !Number.isInteger(game.index) || game.index < 0 || game.index > game.order.length ||
      !Array.isArray(game.results) || game.results.length !== game.index ||
      game.results.some((result,i) => !isRecord(result) || result.id !== game.order[i] || !outcomes.has(result.outcome))) return null;
  return { deckId: game.deckId, order: [...game.order], index: game.index, revealed: game.revealed === true,
    results: game.results.map(({id,outcome}) => ({id,outcome})) };
}

function recoverHistory(raw, available) {
  const history = [];
  for (const [deckId, ids] of available) {
    const stored = isRecord(raw.history) ? raw.history[deckId] : null;
    const played = new Set(Array.isArray(stored) ? stored.filter(id => ids.has(id)) : []);
    const game = raw.game;
    // Recover valid consumed rounds even if the remaining game is unusable.
    // Previously saved states may not have had a history object at all.
    if (game?.deckId === deckId) {
      if (Array.isArray(game.results)) {
        for (const result of game.results) {
          if (isRecord(result) && ids.has(result.id) && outcomes.has(result.outcome)) played.add(result.id);
        }
      }
      if (game.revealed === true && Array.isArray(game.order) && Number.isInteger(game.index) &&
          game.index >= 0 && ids.has(game.order[game.index])) played.add(game.order[game.index]);
    }
    if (played.size) history.push([deckId, [...played]]);
  }
  return Object.fromEntries(history);
}

export function normalizeSavedState(raw) {
  if (!isRecord(raw) || raw.version !== 2) return freshState();
  const decks = recoverDecks(raw.decks);
  const available = new Map(decks.map(deck => [deck.id, new Set(deck.tracks.map(track => track.id))]));
  return {
    version: 2,
    decks,
    selectedId: available.has(raw.selectedId) ? raw.selectedId : hitsDeck.id,
    game: recoverGame(raw.game, available),
    history: recoverHistory(raw, available)
  };
}

export function readState(storage) {
  try {
    return normalizeSavedState(JSON.parse(storage.getItem(STORAGE_KEY)));
  } catch {
    // Invalid JSON or unavailable storage cannot be parsed; valid partial
    // records are recovered by normalizeSavedState instead of resetting.
    return freshState();
  }
}
