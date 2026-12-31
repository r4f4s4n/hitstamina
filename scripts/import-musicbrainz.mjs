#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { musicBrainzRecording, importTracks } from '../src/game.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UA = 'Hitstamina/3.0.0 ( https://github.com/r4f4s4n/hitstamina )';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export function recordingId(value) {
  if (typeof value !== 'string') return null;
  if (UUID.test(value)) return value.toLowerCase();
  try {
    const url = new URL(value);
    const match = url.pathname.match(/^\/recording\/([0-9a-f-]+)\/?$/i);
    if (['http:', 'https:'].includes(url.protocol) && url.hostname === 'musicbrainz.org' && !url.username && !url.password && match && UUID.test(match[1])) return match[1].toLowerCase();
  } catch {}
  return null;
}

export function playlistId(value) {
  try {
    const u = new URL(value);
    const match = u.pathname.match(/^\/playlist\/([0-9a-f-]+)\/?$/i);
    if (u.protocol === 'https:' && u.hostname === 'listenbrainz.org' && !u.username && !u.password && match && UUID.test(match[1])) return match[1].toLowerCase();
  } catch {}
  return null;
}

export function playlistRecordings(data) {
  const songs = data?.playlist?.track;
  if (!Array.isArray(songs)) throw new Error('La respuesta no contiene una playlist pública ListenBrainz.');
  return songs.map(song => ({
    id: (Array.isArray(song.identifier) ? song.identifier : [song.identifier]).map(recordingId).find(Boolean) || null,
    label: [song.creator, song.title].filter(Boolean).join(' — ') || 'Pista sin MBID'
  }));
}

export async function makeDeck(entries, getRecording, name) {
  const tracks = [], skipped = [], seenIds = new Set(), seenRecordings = new Set();
  for (const entry of entries) {
    if (!entry.id) { skipped.push({ name: entry.label, reason: 'MusicBrainz ID no disponible' }); continue; }
    if (seenRecordings.has(entry.id)) { skipped.push({ name: entry.label, reason: 'Grabación repetida' }); continue; }
    seenRecordings.add(entry.id);
    // Network failures abort the operation rather than mislabeling a playable song.
    const recording = await getRecording(entry.id);
    try {
      const row = musicBrainzRecording(recording);
      if (seenIds.has(row.id)) throw new Error('Enlace Qobuz duplicado');
      seenIds.add(row.id); tracks.push(row);
    } catch (e) { skipped.push({ name: entry.label || recording.title, mbid: entry.id, reason: e.message }); }
  }
  return { name, tracks, skipped };
}

function options(argv) {
  const out = {};
  for(let i=0;i<argv.length;i++) {
    if (!['--playlist','--recordings','--query','--out','--limit','--name'].includes(argv[i]) || !argv[i+1]) throw new Error('Argumentos inválidos. Consulta README.md.');
    out[argv[i].slice(2)] = argv[++i];
  }
  if ([out.playlist,out.recordings,out.query].filter(Boolean).length!==1 || !out.out) throw new Error('Usa --playlist, --recordings o --query (solo uno) y --out archivo.json');
  out.limit=out.limit===undefined?100:Number(out.limit);
  if (!Number.isInteger(out.limit)||out.limit<1||out.limit>500) throw new Error('--limit debe estar entre 1 y 500.');
  return out;
}

async function main() {
  const opt=options(process.argv.slice(2));
  let last=0;
  async function fetchJson(url) {
    if (url.hostname==='musicbrainz.org') { await pause(Math.max(0,last+1150-Date.now())); last=Date.now(); }
    const r=await fetch(url,{headers:{'User-Agent':UA,Accept:'application/json'},signal:AbortSignal.timeout(20000),redirect:'error'});
    if (!r.ok) throw new Error(`${url.hostname}: HTTP ${r.status}. No se ha generado un mazo incompleto.`);
    return r.json();
  }
  const lookup = id => fetchJson(new URL(`https://musicbrainz.org/ws/2/recording/${id}?inc=artist-credits%2Burl-rels&fmt=json`));
  let entries, name=opt.name||'Mazo MusicBrainz';
  if(opt.playlist) {
    const id=playlistId(opt.playlist); if(!id) throw new Error('Introduce un enlace válido a una playlist pública de ListenBrainz.');
    // Fetch public playlist metadata; cap subsequent recording lookups.
    const data=await fetchJson(new URL(`https://api.listenbrainz.org/1/playlist/${id}`));
    entries=playlistRecordings(data);
    name=opt.name||data.playlist.title||name;
  } else if(opt.recordings) {
    entries=(await readFile(opt.recordings,'utf8')).split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('#')).map(x=>({id:recordingId(x),label:x}));
  } else {
    entries=[];
    while(entries.length<opt.limit) {
      const url=new URL('https://musicbrainz.org/ws/2/recording');
      url.search=new URLSearchParams({query:opt.query,fmt:'json',limit:String(Math.min(100,opt.limit-entries.length)),offset:String(entries.length)});
      const data=await fetchJson(url);
      const results=data.recordings||[];
      if(!results.length) break;
      entries.push(...results.map(x=>({id:recordingId(x.id),label:x.title})));
      if(entries.length>=data.count) break;
    }
  }
  if(!entries.length) throw new Error('No se han encontrado grabaciones.');
  const result=await makeDeck(entries.slice(0,opt.limit),lookup,name);
  const report=opt.out+'.report.json';
  await writeFile(report,JSON.stringify({name,matched:result.tracks.length,skipped:result.skipped},null,2)+'\n',{flag:'wx'});
  if(!result.tracks.length) throw new Error(`No hay enlaces de pista Qobuz con relación de streaming. Informe: ${report}`);
  const checked=importTracks(JSON.stringify(result));
  if(checked.errors.length) throw new Error('El mazo resultante no supera la validación.');
  await writeFile(opt.out,JSON.stringify({name,tracks:checked.tracks},null,2)+'\n',{flag:'wx'});
  process.stdout.write(`${checked.tracks.length} pistas exportadas; ${result.skipped.length} omitidas. ${opt.out}\nInforme: ${report}\n`);
}

if(import.meta.url===pathToFileURL(process.argv[1]||'').href) main().catch(err=>{console.error(err.message);process.exitCode=1;});
