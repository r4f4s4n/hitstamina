import { useEffect, useRef, useState } from 'react';
import { compareRecords, exportRecords, makeLink, maxBytes, mergeRecords, readLink, readRecords } from '../archiveTransfer.js';
import { downloadFile } from '../browser.js';
import GameDialog from './GameDialog.jsx';
import { SharePart } from './ShareHistory.jsx';

function summary(r) {
  return [r.date,r.started && new Date(r.started).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'}),r.title || r.deckName,r.players.map(p=>
    (r.winner===p.id?'🏆 ':'')+p.name+' '+p.score+(p.members?.length?' ('+p.members.join(', ')+')':'')
  ).join(' · ')].filter(Boolean).join(' · ');
}

export function SendRecords({records,blocked,label='Compartir partida completa'}) {
  const dialog=useRef(null);
  const [delivery,set]=useState(null);
  const [error,warn]=useState('');
  async function prepare() {
    warn('');
    dialog.current.showModal();
    try {
      const raw=exportRecords(records);
      const file=new File([raw],'hitstamina-partidas.json',{type:'application/json'});
      const url=await makeLink(raw,location.href).catch(()=>null);
      if (dialog.current?.open) set({raw,file,url,count:records.length});
    } catch { warn('No se pudo preparar el envío. Comprueba los datos o selecciona menos partidas (máximo 5 MB).'); }
  }
  async function send() {
    try { await navigator.share({files:[delivery.file]}); }
    catch (e) { if (e.name!=='AbortError') warn('Descarga el archivo y envíalo como documento.'); }
  }
  return <>
    <button className="secondary wide" disabled={blocked || !records.length} onClick={prepare}>{label}</button>
    <GameDialog dialogRef={dialog} title="Compartir partidas" onClose={()=>set(null)}>
      <div className="history-share">
        {error && <p role="alert">{error}</p>}
        {delivery ? <>
          <strong>Partidas incluidas · {delivery.count}</strong>
          <p>Quien lo reciba podrá ver nombres, resultados y canciones. Compártelo solo con personas de confianza.</p>
          {delivery.url ? <SharePart part={delivery} index={0} length={1} archive/> :
            <p>Envía el archivo como documento. En el otro móvil, abre Histórico → Importar partidas.</p>}
          {navigator.canShare?.({files:[delivery.file]}) && <button className="primary" onClick={send}>Compartir archivo</button>}
          <button className="secondary" onClick={()=>downloadFile(delivery.file.name,delivery.raw)}>Descargar archivo</button>
        </> : !error && <p role="status">Preparando partidas…</p>}
      </div>
    </GameDialog>
  </>;
}

export function ArchiveActions({list,blocked}) {
  const dialog=useRef(null);
  const [selected,set]=useState([]);
  return <>
    {!!list.length && <>
      <SendRecords records={list} blocked={blocked} label="Compartir histórico completo"/>
      <button className="secondary wide" disabled={blocked} onClick={()=>dialog.current.showModal()}>Seleccionar partidas</button>
      <GameDialog dialogRef={dialog} title="Seleccionar partidas" onClose={()=>set([])}>
        <div className="history-share">
          <button className="secondary" onClick={()=>set(selected.length?[]:list.map(r=>r.id))}>
            {selected.length?'Limpiar selección':'Seleccionar todas'}
          </button>
          <div className="archive-choice">{list.map(r=><label key={r.id}>
            <input type="checkbox" checked={selected.includes(r.id)} onChange={e=>set(e.target.checked?
              [...selected,r.id]:selected.filter(id=>id!==r.id))}/>{summary(r)}
          </label>)}</div>
          <SendRecords records={list.filter(r=>selected.includes(r.id))} blocked={blocked} label={'Compartir seleccionadas · '+selected.length}/>
        </div>
      </GameDialog>
    </>}
    <button className="secondary wide" disabled={blocked} onClick={()=>{location.hash='partidas';}}>Importar partidas</button>
  </>;
}

function Review({state,update,blocked,records,finish}) {
  const [replace,set]=useState(new Set());
  const [songs,sync]=useState(true);
  const {fresh,same,conflicts,locked}=compareRecords(state,records);
  const plan=mergeRecords(state,records,replace,songs);
  return <>
    <strong>Nuevas · {fresh.length}　Ya guardadas · {same.length}</strong>
    {!!fresh.length && <details><summary>Ver partidas nuevas</summary>{fresh.map(r=><p key={r.id}>{summary(r)}</p>)}</details>}
    {!!locked.length && <p>En curso · {locked.length}. Se conservarán sin cambios.</p>}
    {!!conflicts.length && <div className="archive-choice">
      <strong>Versiones distintas · {conflicts.length}</strong>
      <p>Conservarás las tuyas salvo que marques las que quieras sustituir.</p>
      {conflicts.map(({old,incoming})=><label key={old.id}>
        <input type="checkbox" checked={replace.has(old.id)} onChange={e=>{
          const next=new Set(replace);
          if (e.target.checked) next.add(old.id); else next.delete(old.id);
          set(next);
        }}/><span>Sustituir {summary(old)}<br/>Por {summary(incoming)}</span>
      </label>)}
    </div>}
    <label className="sync-songs"><input type="checkbox" checked={songs} onChange={e=>sync(e.target.checked)}/>
      Marcar también las canciones como escuchadas en todos los mazos</label>
    <p>Se actualizarán las estadísticas y el ranking. Canciones nuevas · {plan.added}</p>
    {blocked ? <p role="alert">Carga los cambios guardados antes de importar.</p> :
      plan.count+plan.updated+plan.added ? <button className="primary" onClick={()=>{
        finish(update(plan.next,{requireSaved:true}) ?
          'Añadidas · '+plan.count+' · Sustituidas · '+plan.updated+' · Canciones nuevas · '+plan.added :
          'No se pudo guardar. Revisa el almacenamiento y vuelve a intentarlo.');
      }}>Confirmar importación</button> : <p>No hay cambios que guardar.</p>}
  </>;
}

function clearFragment() {
  if (/^#partidas(=|$)/.test(location.hash)) history.replaceState(history.state,'',location.pathname+location.search);
}

export function ReceiveRecords({state,update,blocked,onArchive}) {
  const dialog=useRef(null);
  const version=useRef(0);
  const [data,set]=useState({});
  async function load(read) {
    const current=++version.current;
    set({busy:true});
    try {
      const records=await read();
      if (current===version.current) set({records});
    } catch {
      if (current===version.current) set({error:'Enlace o archivo de partidas incompleto, incompatible o demasiado grande.'});
    }
  }
  useEffect(()=>{
    function open() {
      if (!/^#partidas(=|$)/.test(location.hash)) return;
      version.current++;
      set({});
      dialog.current.showModal();
      if (location.hash.includes('=')) load(()=>readLink(location.hash));
    }
    open();
    window.addEventListener('hashchange',open);
    return ()=>window.removeEventListener('hashchange',open);
  },[]);
  return <GameDialog dialogRef={dialog} title="Importar partidas" onClose={()=>{
    if (dialog.current?.open) return;
    version.current++;
    set({});
    clearFragment();
  }}>
    <div className="history-share">
      {data.busy ? <p role="status">Leyendo partidas…</p> : data.status ? <>
        <p role="status">{data.status}</p>
        <button className="primary" onClick={()=>{dialog.current.close();onArchive();}}>Ver histórico</button>
      </> : data.records ? <Review {...{state,update,blocked}} records={data.records} finish={status=>{clearFragment();set({status});}}/> : <>
        {data.error && <p role="alert">{data.error}</p>}
        <form className="paste-share" onSubmit={e=>{
          e.preventDefault();
          const value=e.currentTarget.elements.link.value.trim();
          load(()=>readLink(value.slice(value.indexOf('#'))));
        }}>
          <label>Enlace de partidas<input required name="link" maxLength={2048} placeholder="Pega el enlace de Hitstamina"/></label>
          <button className="secondary">Revisar enlace</button>
        </form>
        <label>O selecciona el archivo de partidas (JSON, máx. 5 MB)
          <input type="file" accept=".json,application/json" onChange={e=>{
            const file=e.target.files[0];
            if (file) load(async()=>readRecords(file.size<=maxBytes ? await file.text() : null));
          }}/>
        </label>
      </>}
      <button className="secondary" onClick={()=>{clearFragment();dialog.current.close();}}>{data.status?'Cerrar ventana':'Cancelar'}</button>
    </div>
  </GameDialog>;
}
