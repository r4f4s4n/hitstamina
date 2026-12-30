import {useCallback,useRef,useState} from 'react';
import {freshState,readState} from './game.js';
import {saveState} from './storage.js';

export function usePersistentGameState(){
  const [state,setState]=useState(()=>{
    try{return readState(window.localStorage);}catch{return freshState();}
  });
  const current=useRef(state);
  const [storageError,setStorageError]=useState(false);
  const update=useCallback(action=>{
    const previous=current.current;
    const next=typeof action==='function'?action(previous):action;
    if(next===previous)return;
    // Save before returning to the click handler: launching an external
    // music app or closing the browser must not outrun a later React effect.
    try{
      saveState(window.localStorage,next);
      setStorageError(false);
    }catch{
      // Keep playing in memory so the player can still export a backup.
      setStorageError(true);
    }
    current.current=next;
    setState(next);
  },[]);
  return {state,update,storageError};
}
