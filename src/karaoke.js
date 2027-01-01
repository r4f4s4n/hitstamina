import { normalizeSearch } from './searchText.js';

const word=/[\p{L}\p{M}\p{N}]+/gu;
const key=s=>(normalizeSearch(s).match(word)||[]).join(' ');
const validId=n=>Number.isSafeInteger(n) && n>0;
const unavailable='No hay una letra compatible para esta canción.';
const prefix='#karaoke=';
export function guestLink(id,href) {
  if (!validId(id)) throw Error(unavailable);
  const url=new URL(href);
  url.search='';
  url.hash=prefix+id.toString(36);
  return url.href;
}
export function guestId(hash) {
  if (!hash.startsWith('#karaoke')) return null;
  const n=parseInt(hash.slice(prefix.length),36);
  return validId(n) && hash===prefix+n.toString(36)?n:0;
}

const filler = new Set(('para como pero porque cuando donde desde hasta entre sobre esta este esto ' +
  'todo toda cada solo siempre nunca tambien unos unas ellos ellas tiene tengo hace aqui ahora ' +
  'that this these those with when what where your mine then than have been were will would ' +
  'could should just from into there here they them some like only very dont yeah baby').split(' '));

// Stable tie-breaker for the same lyric on both devices, independent of locale.
function priority(id, text) {
  let value = Number(id) | 0;
  for (const ch of text) value = Math.imul(value ^ ch.codePointAt(0), 16777619);
  return value >>> 0;
}

const isHidden = (hidden, token) => hidden.has(token) || /^\d{4}$/.test(token);

function addDecoys(rows, hidden, id) {
  const positions = new Map(), pairs = new Map();
  let total = 0, masked = 0;
  rows.forEach(({text}) => {
    const tokens = (text.match(word) || []).map(normalizeSearch);
    const line = { free: Math.min(2, Math.floor(tokens.length / 3)) };
    total += tokens.length;
    let previous;
    for (const token of tokens) {
      if (isHidden(hidden, token)) {
        masked++;
        line.free--;
        previous = null;
        continue;
      }
      if (!/^[\p{L}]{4,}$/u.test(token) || filler.has(token)) {
        previous = null;
        continue;
      }
      if (!positions.has(token)) positions.set(token, []);
      positions.get(token).push(line);
      if (previous && previous !== token) {
        const pair = previous + ' ' + token;
        pairs.set(pair, (pairs.get(pair) || 0) + 1);
      }
      previous = token;
    }
  });
  // Count every occurrence, including repeated LRC timestamps. Mandatory
  // masks always win, even when the title already exceeds the target.
  let budget = Math.min(Math.round(total * 0.13), Math.floor(total * 0.15)) - masked;
  if (budget <= 0) return;
  const choices = [];
  for (const [pair, count] of pairs)
    if (count > 1) choices.push({words:pair.split(' '), rank:2, order:priority(id,pair)});
  for (const [token, hits] of positions)
    choices.push({words:[token], rank:hits.length > 1 ? 1 : 0, order:priority(id,token)});
  choices.sort((a,b) => b.rank - a.rank || a.order - b.order);
  for (const {words} of choices) {
    if (!budget) break;
    if (words.some(w => hidden.has(w))) continue;
    const cost = words.reduce((n,w) => n + positions.get(w).length, 0);
    if (cost > budget) continue;
    const needed = new Map();
    for (const w of words) for (const line of positions.get(w))
      needed.set(line, (needed.get(line) || 0) + 1);
    if ([...needed].some(([line,n]) => n > line.free)) continue;
    for (const [line,n] of needed) line.free -= n;
    for (const w of words) hidden.add(w);
    budget -= cost;
  }
}

// Keep only masked lines and timestamps. Drop LRC tags, credits and section headings.
export function blindLines(record) {
  const hidden=new Set((record.trackName+' '+record.artistName).match(word)?.map(normalizeSearch));
  for (const field of [record.trackName,record.artistName]) hidden.add(key(field).replaceAll(' ',''));
  const mask=line=>line.replace(word,w=>isHidden(hidden, normalizeSearch(w))?'••••':w);
  for (const source of [record.syncedLyrics,record.plainLyrics]) {
    if (typeof source!=='string') continue;
    const rows=[];
    for (const raw of source.split(/\r?\n/)) {
      const stamps=[...raw.matchAll(/\[(\d{1,3}):(\d{2}(?:\.\d+)?)\]/g)];
      const line=raw.replace(/\[[^\]]*\]|<[^>]*>/g,'').trim();
      if (!line || /^(?:artist|title|album|year|lyrics|written by|letra|autor|by|www\.|https?:)/i.test(line) && /[:：]|^written by\b/i.test(line)) continue;
      const text=line;
      if (!stamps.length) rows.push({text,at:null});
      for (const [,min,sec] of stamps) rows.push({text,at:Math.round((Number(min)*60+Number(sec))*1000)});
    }
    const timed=rows.filter(r=>r.at!==null);
    if (!rows.length) continue;
    const selected = timed.length ? timed.sort((a,b)=>a.at-b.at) : rows;
    addDecoys(selected, hidden, record.id);
    return selected.map(({text,at}) => ({text:mask(text),at}));
  }
  return [];
}

export function selectLyrics(results,track) {
  if (!Array.isArray(results)) return null;
  for (const r of results) {
    if (!validId(r?.id) || r.instrumental || !r.trackName || !r.artistName) continue;
    if (track && (key(track.title)!==key(r.trackName) || key(track.artist)!==key(r.artistName))) continue;
    const lines=blindLines(r);
    if (lines.length) return {id:r.id,lines};
  }
  return null;
}

let retryAt=0;
export async function fetchLyrics(track,id,signal) {
  if (!track && !validId(id)) throw Error('Enlace de karaoke no válido.');
  const limited='LRCLIB está ocupado. Espera un poco y vuelve a intentarlo.';
  if (Date.now()<retryAt) throw Error(limited);
  const path=track?'search?'+new URLSearchParams({track_name:track.title,artist_name:track.artist}):'get/'+id;
  const response=await fetch('https://lrclib.net/api/'+path,{
    signal,referrerPolicy:'no-referrer',cache:'no-store',credentials:'omit',
    headers:{'Lrclib-Client':'Hitstamina v3 (https://github.com/r4f4s4n/hitstamina)'}
  });
  if (response.status===429) {
    retryAt=Date.now()+1000*(Number(response.headers.get('Retry-After')) || 60);
    throw Error(limited);
  }
  if (response.status===404) throw Error(unavailable);
  if (!response.ok) throw Error('El servicio de letras no responde.');
  const data=await response.json();
  const result=selectLyrics(track?data:[data],track);
  if (!result || (!track && result.id!==id)) throw Error(unavailable);
  return result;
}
