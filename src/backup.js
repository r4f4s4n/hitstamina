import { freshState, normalizeTrack, readState, STORAGE_KEY } from './game.js';

export const BACKUP_FORMAT = 'hitsterbrainz-backup';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 5_000_000;
const BUILT_IN_IDS = new Set(freshState().decks.map(deck => deck.id));
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const validString = (value, limit=250) => typeof value === 'string' && value.trim() !== '' && value.length <= limit;

function currentHistory(state){
  return Object.fromEntries(state.decks.flatMap(deck=>{
    const ids=new Set(deck.tracks.map(t=>t.id));
    const list=state.history?.[deck.id];
    const valid=Array.isArray(list)?[...new Set(list.filter(id=>ids.has(id)))]:[];
    return valid.length?[[deck.id,valid]]:[];
  }));
}

export function backupSummary(state) {
  return {
    customDecks: state.decks.filter(d=>!BUILT_IN_IDS.has(d.id)).length,
    customTracks: state.decks.filter(d=>!BUILT_IN_IDS.has(d.id)).reduce((count,d)=>count+d.tracks.length,0),
    usedTracks: Object.values(currentHistory(state)).reduce((count,list)=>count+list.length,0),
    activeGame: Boolean(state.game && state.game.index < state.game.order.length),
    rounds: state.game?.results.length ?? 0
  };
}

export function exportBackup(state, date = new Date()) {
  // Built-in catalogue entries come from the installed app, not the backup.
  // Keep the entire played history and current round, plus user-created decks.
  return JSON.stringify({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: date.toISOString(),
    state: {
      version: 2,
      decks: state.decks.filter(deck=>!BUILT_IN_IDS.has(deck.id)),
      selectedId: state.selectedId,
      history: currentHistory(state),
      game: state.game ?? null
    }
  }, null, 2);
}

function invalid(message) { throw new Error(message); }

export function parseBackup(text) {
  if(typeof text !== 'string'||text.length>MAX_BACKUP_BYTES) invalid('La copia supera el límite de 5 MB.');
  let document;
  try { document=JSON.parse(text.replace(/^\uFEFF/,'')); } catch { invalid('El archivo no contiene un JSON válido.'); }
  if(!isObject(document)||document.format!==BACKUP_FORMAT||document.version!==BACKUP_VERSION) invalid('No es una copia de seguridad compatible de HitsterBrainz.');
  const raw=document.state;
  if(!isObject(raw)||raw.version!==2||!Array.isArray(raw.decks)||!isObject(raw.history)||!hasOwn(raw,'game')) invalid('Faltan datos de la copia de seguridad.');
  if(raw.decks.length>500) invalid('La copia contiene demasiados mazos propios.');
  const decks=[...freshState().decks], ids=new Set(decks.map(d=>d.id));
  for(const entry of raw.decks) {
    if(!isObject(entry)||!validString(entry.id,128)||['__proto__','constructor','prototype'].includes(entry.id)||ids.has(entry.id)||!validString(entry.name,250)||!Array.isArray(entry.tracks)||entry.tracks.length>5000) invalid('La copia contiene un mazo inválido o duplicado.');
    const seen=new Set(), tracks=[];
    for(const track of entry.tracks) {
      let normalized;
      try { normalized=normalizeTrack(track); } catch { invalid('Un mazo contiene una canción con metadatos o enlace Qobuz inválidos.'); }
      if(track.id!==normalized.id||seen.has(normalized.id)) invalid('Un mazo contiene identificadores de canción inválidos o duplicados.');
      seen.add(normalized.id);tracks.push(normalized);
    }
    ids.add(entry.id);decks.push({id:entry.id,name:entry.name.trim(),tracks});
  }
  if(!ids.has(raw.selectedId)) invalid('El mazo seleccionado no está disponible en esta versión.');
  const available=new Map(decks.map(d=>[d.id,new Set(d.tracks.map(t=>t.id))]));
  const history=Object.fromEntries(Object.entries(raw.history).map(([id,list])=>{
    const allowed=available.get(id);
    if(!allowed||!Array.isArray(list)||new Set(list).size!==list.length||list.some(t=>!allowed.has(t))) invalid('La copia contiene un historial inválido o canciones que ya no están disponibles.');
    return [id,[...list]];
  }));
  let game=null;
  if(raw.game!==null){
    const g=raw.game, allowed=available.get(g?.deckId);
    if(!isObject(g)||!allowed||!Array.isArray(g.order)||!g.order.length||g.order.length>allowed.size||new Set(g.order).size!==g.order.length||g.order.some(id=>!allowed.has(id))||!Number.isInteger(g.index)||g.index<0||g.index>g.order.length||typeof g.revealed!=='boolean'||!Array.isArray(g.results)||g.results.length!==g.index||g.results.some((r,i)=>!isObject(r)||r.id!==g.order[i]||!['correct','incorrect','skipped'].includes(r.outcome))) invalid('La partida guardada no es compatible o está dañada.');
    game={deckId:g.deckId,order:[...g.order],index:g.index,revealed:g.revealed,results:g.results.map(r=>({id:r.id,outcome:r.outcome}))};
  }
  // Reuse the same migration/invariants as a normal saved state, including
  // consumed rounds in a restored game. Nothing is written during preview.
  const source={version:2,decks,selectedId:raw.selectedId,history,game};
  const state=readState({getItem:key=>key===STORAGE_KEY?JSON.stringify(source):null});
  if(state.decks.length!==decks.length||state.selectedId!==raw.selectedId||Boolean(state.game)!==Boolean(game)) invalid('La copia no se puede recuperar sin perder datos.');
  return {state,summary:backupSummary(state)};
}

export function restoreBackup(storage, backupState) {
  // Quota/permission errors leave the existing record intact. Only when
  // storage succeeds does the caller replace the visible in-memory state.
  storage.setItem(STORAGE_KEY,JSON.stringify(backupState));
  return backupState;
}
