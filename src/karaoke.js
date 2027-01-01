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

// Keep only masked lines and timestamps. Drop LRC tags, credits and section headings.
export function blindLines(record) {
  const hidden=new Set((record.trackName+' '+record.artistName).match(word)?.map(normalizeSearch));
  for (const field of [record.trackName,record.artistName]) hidden.add(key(field).replaceAll(' ',''));
  const mask=line=>line.replace(word,w=>hidden.has(normalizeSearch(w)) || /^\d{4}$/.test(w)?'••••':w);
  for (const source of [record.syncedLyrics,record.plainLyrics]) {
    if (typeof source!=='string') continue;
    const rows=[];
    for (const raw of source.split(/\r?\n/)) {
      const stamps=[...raw.matchAll(/\[(\d{1,3}):(\d{2}(?:\.\d+)?)\]/g)];
      const line=raw.replace(/\[[^\]]*\]|<[^>]*>/g,'').trim();
      if (!line || /^(?:artist|title|album|year|lyrics|written by|letra|autor|by|www\.|https?:)/i.test(line) && /[:：]|^written by\b/i.test(line)) continue;
      const text=mask(line);
      if (!stamps.length) rows.push({text,at:null});
      for (const [,min,sec] of stamps) rows.push({text,at:Math.round((Number(min)*60+Number(sec))*1000)});
    }
    const timed=rows.filter(r=>r.at!==null);
    if (timed.length) return timed.sort((a,b)=>a.at-b.at);
    if (rows.length) return rows;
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
