import {isBuiltInDeck,STORAGE_KEY} from './game.js';

// Persist only the changing data. Built-in catalogues are always reconstructed
// from the installed app. Keep the tiny demo deck for backwards compatibility.
export function persistentSnapshot(state, {includeDemo=true}={}){
  const decks=state.decks.filter(deck=>!isBuiltInDeck(deck.id)||(includeDemo&&deck.id==='demo'));
  const history=Object.fromEntries(state.decks.flatMap(deck=>{
    const ids=new Set(deck.tracks.map(track=>track.id));
    const list=state.history?.[deck.id];
    const valid=Array.isArray(list)?[...new Set(list.filter(id=>ids.has(id)))]:[];
    return valid.length?[[deck.id,valid]]:[];
  }));
  return {version:2,decks,selectedId:state.selectedId,game:state.game??null,history};
}

export function serializeState(state){
  return JSON.stringify(persistentSnapshot(state));
}

export function saveState(storage,state){
  const value=serializeState(state);
  // One atomic localStorage write. Skip an identical write after restoring
  // a backup or when otherwise nothing changed.
  if(typeof storage.getItem!=='function'||storage.getItem(STORAGE_KEY)!==value){
    storage.setItem(STORAGE_KEY,value);
  }
  return value;
}
