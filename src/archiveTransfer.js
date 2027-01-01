import { updateDeckName } from './data/gizzverse.js';
import { validRecord, validatePeople } from './matchArchive.js';
import { shareIndex } from './data/shareIndex.js';
import { youtubeTrackUrl } from './youtube.js';
import { previewTracks } from './shareHistory.js';

export const prefix = '#partidas=1.';
export const maxBytes = 5_000_000;
const format = 'hitstamina-partidas';
const positions = new Map(shareIndex.map((id,i)=>[id,i]));
const encoder = new TextEncoder();
const text = (s,max=200) => typeof s === 'string' && s.length <= max;
const id = s => text(s,128) && !!s;
const flag = v => v == null || typeof v === 'boolean';
const check = ok => { if (!ok) throw Error('Datos de partidas incompletos o incompatibles.'); };
const fields = (o, keys) => Object.fromEntries(keys.split(' ').filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));

// Only archive data crosses devices. Do not copy application state, the pile or preferences.
function clean(r) {
  check(validRecord(r) && id(r.id) && id(r.deckId) && text(r.title) && text(r.deckName) &&
    [r.coop,r.manual,r.partial,r.recovered,r.tokens].every(flag) &&
    (r.goal == null || Number.isInteger(r.goal) && r.goal>=3 && r.goal<=15) &&
    (r.reason == null || text(r.reason)) && r.sharedIds.every(id) &&
    new Set(r.sharedIds).size===r.sharedIds.length);
  const teams = new Set(r.players.map(p=>p.id));
  check((r.players.length >= (r.coop ? 1 : 2) || (r.manual && !r.players.length && !r.coop)) &&
    teams.size===r.players.length && (r.winner===null || teams.has(r.winner)));
  validatePeople(r.players);
  const entry=fields(r,'id title date started ended deckId deckName coop tokens goal winner reason manual partial recovered sharedIds');
  entry.players=r.players.map(p=>{
    check(id(p.id) && text(p.name) && p.cards.every(id) && p.score<=999 &&
      (p.tokens===null || p.tokens>=0 && p.tokens<=5) &&
      ['original','pro','expert','coop'].includes(p.mode) && (p.color==null || text(p.color)) &&
      (p.members || []).every(n=>text(n,80)));
    return fields(p,'id name color mode members cards tokens score');
  });
  if (r.events) entry.events=r.events.map(e=>{
    check(['turn','opening','skip','buy','correction'].includes(e.type) &&
      (e.type==='correction' || teams.has(e.team)) &&
      (e.won==null || teams.has(e.won)) && (e.song==null || id(e.song)) &&
      (e.year==null || Number.isInteger(e.year)) && [e.correct,e.earned,e.lost,e.identity].every(flag) &&
      (e.rivals==null || Array.isArray(e.rivals) && e.rivals.every(x=>teams.has(x))));
    return fields(e,'type team song year correct won rivals earned lost identity');
  });
  if (r.songs) {
    const played=new Set(r.sharedIds);
    entry.songs=r.songs.map(t=>{
      check(played.has(t.id) && text(t.title,1000) && text(t.artist,1000) && Number.isInteger(t.year) &&
        (t.youtubeUrl==null || text(t.youtubeUrl,500) && youtubeTrackUrl(t.youtubeUrl)));
      return fields(t,'id title artist year youtubeUrl');
    });
  }
  return updateDeckName(entry);
}

function validate(list) {
  check(Array.isArray(list) && list.length>0);
  const records=list.map(clean);
  check(new Set(records.map(r=>r.id)).size===records.length);
  return records;
}

export function exportRecords(list) {
  const raw=JSON.stringify({format,version:1,records:validate(list)});
  check(encoder.encode(raw).length<=maxBytes);
  return raw;
}
export function readRecords(raw) {
  check(typeof raw==='string' && raw.length<=maxBytes);
  const data=JSON.parse(raw);
  check(data?.format===format && data.version===1);
  return validate(data.records);
}

// Compress the wire representation only. The downloadable file stays readable JSON.
function codeIds(r,convert) {
  return {...r,sharedIds:r.sharedIds.map(convert),players:r.players.map(p=>({...p,cards:p.cards.map(convert)})),
    events:r.events?.map(e=>e.song!=null?{...e,song:convert(e.song)}:e)};
}
export async function makeLink(raw, href) {
  if (typeof CompressionStream==='undefined' || typeof DecompressionStream==='undefined') return null;
  const data = readRecords(raw).map(r=>codeIds(r,v=>positions.get(v) ?? v));
  const stream=new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  if (bytes.length>1300) return null;
  const url=new URL(href);
  url.search='';
  url.hash=prefix+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  return url.href.length<=1800 ? url.href : null;
}

export async function readLink(hash) {
  check(hash.startsWith(prefix) && hash.length<=1800);
  const value=hash.slice(prefix.length);
  check(/^[A-Za-z0-9_-]+$/.test(value));
  const bytes=Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')), c=>c.charCodeAt(0));
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const parts=[];
  let size=0;
  while (true) {
    const {value,done}=await reader.read();
    if (done) break;
    size+=value.length;
    if (size>maxBytes) { await reader.cancel(); check(false); }
    parts.push(value);
  }
  const data=JSON.parse(await new Blob(parts).text());
  check(Array.isArray(data));
  return validate(data.map(r=>codeIds(r,v=>typeof v==='number' ? shareIndex[v] : v)));
}

function equivalent(old,incoming) {
  // Older local backups may contain entries outside the current exchange format.
  try { return JSON.stringify(clean(old))===JSON.stringify(incoming); }
  catch { return false; }
}

export function compareRecords(state, incoming) {
  const local=new Map(state.archive.map(r=>[r.id,r]));
  const fresh=[], conflicts=[], same=[], locked=[];
  for (const r of incoming) {
    const old=local.get(r.id);
    if (old && equivalent(old,r)) same.push(r);
    else if (state.match?.archiveId===r.id && state.match.phase!=='finished') locked.push(r);
    else if (old) conflicts.push({old, incoming:r});
    else fresh.push(r);
  }
  return {fresh,conflicts,same,locked};
}

export function mergeRecords(state, incoming, replace, includeSongs) {
  const {fresh,conflicts,same}=compareRecords(state,incoming);
  const updates=new Map(conflicts.filter(c=>replace.has(c.old.id)).map(c=>[c.old.id,c.incoming]));
  const archive=[...fresh,...state.archive.map(r=>updates.get(r.id) || r)];
  let next={...state,archive};
  // A local finished scoreboard can still be corrected. Keep it independent
  // if its archived version was explicitly replaced by another device.
  if (updates.has(state.match?.archiveId)) {
    const r=updates.get(state.match.archiveId);
    const m=state.match;
    const compatible=r.winner===m.winner && r.players.length===m.players.length &&
      r.players.every((p,i)=>p.id===m.players[i].id && p.tokens===m.players[i].tokens &&
        JSON.stringify(p.cards)===JSON.stringify(m.players[i].cards));
    next.match=compatible ? {...m,title:r.title,players:m.players.map((p,i)=>({...p,members:r.players[i].members || []}))}
      : {...m,archiveId:null};
  }
  let added=0;
  if (includeSongs) {
    const tracks=new Map();
    const official=new Map(state.decks.filter(d=>d.id==='legacy'||d.id==='king-gizzard').flatMap(d=>d.tracks).map(t=>[t.id,t]));
    for (const r of [...fresh,...updates.values(),...same]) {
      const songs=r.songs ? new Map(r.songs.map(t=>[t.id,t])) : official;
      for (const id of r.sharedIds) {
        const t=songs.get(id);
        if (t) tracks.set(t.youtubeUrl || id,r.songs ? {title:t.title, artist:t.artist, youtubeUrl:t.youtubeUrl} : t);
      }
    }
    const result=previewTracks(next,[...tracks.values()]);
    next=result.next;
    added=result.added;
  }
  return {next,added,count:fresh.length,updated:updates.size};
}
