import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import BackupPanel from './components/BackupPanel.jsx';
import TrackBrowser from './components/TrackBrowser.jsx';
import RoundLength from './components/RoundLength.jsx';
import { readState, freshState, STORAGE_KEY, startGame, recordCurrentTrack, revealCurrentRound, finishCurrentRound, resetDeckHistory, deckProgress, usedTracks, normalizeTrack, importTracks, csvTemplate, hostTrack } from './game.js';

const isBuiltIn=id=>['demo','legacy','hits','generacion1966'].includes(id);
const hostUrl=id=>{
  const u=new URL(window.location.href);
  u.search='';u.hash='';u.searchParams.set('host',id);return u.href;
};
function Host({track}) {
  const [status,setStatus]=useState('');
  if(!track)return <main className="shell"><section className="panel"><h1>Canción no disponible</h1><a href={window.location.pathname}>Volver al juego</a></section></main>;
  const query=track.artist+' '+track.title;
  async function copyQuery(){try{await navigator.clipboard.writeText(query);setStatus('Búsqueda copiada. Pégala en el buscador de Qobuz.');}catch{setStatus('Copia manualmente el texto del recuadro.');}}
  return <main className="shell"><section className="panel"><span className="eyebrow">SOLO PARA QUIEN PONE LA MÚSICA</span><h1>{track.title}</h1><p>{track.artist}</p><p>El enlace directo de esta grabación está pendiente. Busca la pista en tu aplicación oficial de Qobuz. No enseñes esta pantalla al resto de jugadores.</p><label>Texto de búsqueda<input readOnly value={query} onFocus={e=>e.target.select()}/></label><div className="row wrap"><button className="primary" onClick={copyQuery}>Copiar búsqueda</button><a className="secondary" target="_blank" rel="noopener noreferrer" href="https://play.qobuz.com/">Abrir Qobuz</a></div><p role="status">{status}</p><a className="text-button" href={track.musicbrainzUrl} target="_blank" rel="noopener noreferrer">Consultar MusicBrainz</a></section></main>;
}
const emptyForm = { title: '', artist: '', year: '', url: '' };
const newId = () => globalThis.crypto?.randomUUID?.() || `deck-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function downloadFile(name, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Icon({name, size=21}) {
  const paths = { arrow: <><path d="M7 17 17 7M7 7h10v10"/></>, next: <><path d="m7 5 10 7-10 7z"/><path d="M19 5v14"/></>, copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>, eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>, check:<path d="m5 12 4 4L19 6"/>, close:<path d="m6 6 12 12M18 6 6 18"/>, qr:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h4v4h-7v-4M21 14h-1"/></>, plus:<path d="M12 5v14M5 12h14"/>, menu:<><path d="M4 6h16M4 12h16M4 18h16"/></>, back:<path d="m12 19-7-7 7-7M5 12h14"/> };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function QR({ url, host=false }) {
  const [img,setImg] = useState('');
  const [error,setError] = useState(false);
  useEffect(() => { let live=true; setImg(''); setError(false); QRCode.toDataURL(url,{width:224,margin:2,color:{dark:'#111218',light:'#ffffff'},errorCorrectionLevel:'M'}).then(data=>{if(live)setImg(data);}).catch(()=>{if(live)setError(true);}); return()=>{live=false;}; },[url]);
  return <div className="qr-box">{img ? <img src={img} width="224" height="224" alt="Código QR para preparar esta canción" /> : <p>{error?'No se pudo generar el QR. Copia el enlace.':'Preparando QR…'}</p>}<p>{host?'Escanéalo con el móvil de quien pone la música. Allí verá el texto de búsqueda en Qobuz.':'Escanéalo desde el móvil que reproducirá la canción. No mires la pantalla de Qobuz si estás jugando.'}</p></div>;
}

function Library({ state, update, onBack, onStart, roundLength, setRoundLength }) {
  const deck = state.decks.find(d=>d.id===state.selectedId) || state.decks[0];
  const progress=deckProgress(state,deck);
  const playedIds=useMemo(()=>new Set(usedTracks(state,deck.id)),[state.history,deck.id]);
  const [name,setName] = useState('');
  const [input,setInput] = useState('');
  const [form,setForm] = useState(emptyForm);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [preview,setPreview] = useState(null);
  const [editing,setEditing] = useState(null);
  const [showTracks,setShowTracks] = useState(false);
  const fileRef=useRef();
  const clearAlerts=()=>{setMessage('');setError('');};
  function select(id){clearAlerts();setEditing(null);setForm(emptyForm);setShowTracks(false);update(s=>({...s,selectedId:id}));}
  function importPreview(raw=input){clearAlerts();try{setPreview(importTracks(raw));if(!name.trim()&&raw.trim().startsWith('{')){try{const data=JSON.parse(raw);if(typeof data.name==='string')setName(data.name.slice(0,70));}catch{}}}catch(e){setPreview(null);setError(e.message);}}
  function saveImported(){
    if (!preview) return;
    const newDeck={id:newId(),name:name.trim()||'Mi mazo Qobuz',tracks:preview.tracks};
    update(s=>({...s,decks:[...s.decks,newDeck],selectedId:newDeck.id}));
    setMessage(`Mazo creado con ${newDeck.tracks.length} canciones.`);setPreview(null);setInput('');setName('');setEditing(null);setForm(emptyForm);setShowTracks(false);
  }
  async function loadFile(e){ const f=e.target.files?.[0];e.target.value='';if(!f)return;clearAlerts();if(f.size>2_000_000){setError('El archivo supera 2 MB.');return;}try{const text=await f.text();setInput(text);importPreview(text);}catch{setError('No se pudo leer el archivo.');} }
  function saveManual(e){e.preventDefault();clearAlerts();try{
    const t=normalizeTrack(form);
    if(deck.tracks.some(x=>x.id===t.id && x.id!==editing)) throw new Error('Esta pista ya existe en el mazo.');
    const target=isBuiltIn(deck.id)?{id:newId(),name:'Mi mazo Qobuz',tracks:[t]}:{...deck,tracks:editing?deck.tracks.map(x=>x.id===editing?t:x):[...deck.tracks,t]};
    update(s=>({...s,decks:isBuiltIn(deck.id)?[...s.decks,target]:s.decks.map(x=>x.id===target.id?target:x),selectedId:target.id,game:s.game?.deckId===target.id?null:s.game}));
    setForm(emptyForm);setEditing(null);setMessage(editing?'Canción actualizada.':'Canción añadida.');
  }catch(e){setError(e.message);}}
  function deleteTrack(id){if(isBuiltIn(deck.id))return;if(!window.confirm('¿Eliminar esta canción del mazo?'))return;update(s=>({...s,decks:s.decks.map(d=>d.id===deck.id?{...d,tracks:d.tracks.filter(t=>t.id!==id)}:d),game:s.game?.deckId===deck.id?null:s.game}));}
  function editTrack(t){setForm({title:t.title,artist:t.artist,year:t.year||'',url:t.url});setEditing(t.id);document.getElementById('manual-form')?.scrollIntoView({behavior:'smooth'});}
  function resetUsed(){
    if(!progress.used)return;
    const active=state.game?.deckId===deck.id;
    if(!window.confirm(`¿Reiniciar las ${progress.used} canciones utilizadas de «${deck.name}»? Volverán a salir en nuevas partidas.${active?' La partida actual de este mazo se cerrará.':''}`))return;
    update(s=>resetDeckHistory(s,deck.id));setMessage('Historial de este mazo reiniciado. Todas las canciones están disponibles.');
  }
  function deleteDeck(){if(isBuiltIn(deck.id)||!window.confirm(`¿Eliminar el mazo ${deck.name} y sus canciones?`))return;update(s=>({...resetDeckHistory(s,deck.id),decks:s.decks.filter(d=>d.id!==deck.id),selectedId:'legacy'}));setMessage('Mazo eliminado.');setForm(emptyForm);setEditing(null);}
  return <main className="library shell">
    <button className="text-button" onClick={onBack}><Icon name="back"/> Volver a la partida</button>
    <div className="intro"><span className="eyebrow">BIBLIOTECA / 01</span><h1>Tus mazos<span className="accent">.</span></h1><p>Prepara una selección de canciones. Los títulos y años no aparecen durante la partida hasta que reveles la respuesta.</p></div>
    <div role="status" className={error?'alert error':message?'alert':''}>{error||message}</div>
    <nav className="library-jumps" aria-label="Accesos a la biblioteca"><a href="#import-deck">Importar mazo</a><a href="#manual-form">Añadir canción</a><a href="#backup-heading">Copia de seguridad</a></nav>
    <section className="panel"><h2>Seleccionar mazo</h2><div className="decks">{state.decks.map(d=>{
      const stats=deckProgress(state,d);
      return <button key={d.id} type="button" className={`deck ${d.id===deck.id?'selected':''}`} aria-pressed={d.id===deck.id} onClick={()=>select(d.id)}><span className="deck-card-content"><strong>{d.name}</strong><small>{d.id==='demo'?'Solo demostración':d.id==='generacion1966'?'España, clásicos de tu generación':isBuiltIn(d.id)?'Modo DJ':'Mazo personal'}</small><span className="deck-card-progress"><span>{stats.remaining} de {stats.total} pendientes</span><span className="deck-mini-bar" aria-hidden="true"><span style={{width:`${stats.total?100*stats.used/stats.total:0}%`}}/></span></span></span><span className="radio-dot" aria-hidden="true"/></button>
    })}</div>
      <RoundLength value={roundLength} onChange={setRoundLength} remaining={progress.remaining}/>
      <div className="row wrap"><button className="primary" disabled={!progress.remaining} onClick={()=>onStart(deck)}>Jugar este mazo <Icon name="next"/></button><button className="secondary" aria-expanded={showTracks} aria-controls={showTracks?'track-browser':undefined} onClick={()=>setShowTracks(!showTracks)}>{showTracks?'Ocultar canciones':'Ver canciones'}</button>{!isBuiltIn(deck.id)&&<button className="text-button danger" onClick={deleteDeck}>Eliminar mazo</button>}</div>
      <div className="deck-history"><div><strong>{progress.remaining} pendientes</strong><small>{progress.used} de {progress.total} utilizadas</small></div><button className="secondary" disabled={!progress.used} onClick={resetUsed}>Reiniciar canciones reproducidas</button></div>
      {!progress.remaining&&<p className="hint">{progress.total?'Has usado todas las canciones. Reinicia el historial de este mazo para volver a jugar.':'Añade canciones a este mazo para jugar.'}</p>}
      {showTracks&&<TrackBrowser key={deck.id} deck={deck} usedIds={playedIds} editable={!isBuiltIn(deck.id)} onEdit={editTrack} onDelete={deleteTrack}/>}
      <button className="text-button" onClick={()=>downloadFile(`${deck.name.replace(/[^\p{L}\p{N}-]/gu,'-')}.json`,JSON.stringify({name:deck.name,tracks:deck.tracks},null,2))}>{['legacy','hits','generacion1966'].includes(deck.id)?'Exportar catálogo (JSON)':'Exportar este mazo (JSON)'}</button>
    </section>
    <section className="panel" id="import-deck"><span className="eyebrow">IMPORTAR</span><h2>Tus playlists, sin API</h2><p>Sube o pega un CSV o JSON con título, artista, año y enlaces de pista Qobuz. Acepta exportaciones de Soundiiz que incluyan URL o identificador de pista y plataforma Qobuz. El año puede estar vacío. También admite JSON de grabaciones de MusicBrainz con sus relaciones URL; solo se conservan las que tienen un enlace directo de streaming de Qobuz.</p>
      <label>Nombre del nuevo mazo<input value={name} onChange={e=>setName(e.target.value)} placeholder="Ej. Hits de los 90" maxLength={70}/></label>
      <label>Lista de canciones<textarea value={input} onChange={e=>{setInput(e.target.value);setPreview(null);}} placeholder="title,artist,year,url" rows={5}/></label>
      <div className="row wrap"><input ref={fileRef} type="file" accept=".csv,.json,.txt,text/csv,application/json" onChange={loadFile} hidden/><button className="secondary" onClick={()=>fileRef.current.click()}>Elegir archivo</button><button className="primary" onClick={()=>importPreview()}>Validar lista</button><button className="text-button" onClick={()=>downloadFile('hitsterbrainz-plantilla.csv',csvTemplate,'text/csv;charset=utf-8')}>Plantilla CSV</button></div>
      {preview&&<div className="preview"><strong>{preview.tracks.length} pistas válidas</strong>{preview.errors.length>0&&<><p>{preview.errors.length} filas no válidas o repetidas; no se incluirán.</p><ul>{preview.errors.slice(0,8).map((e,i)=><li key={i}>{e}</li>)}</ul>{preview.errors.length>8&&<p>Y {preview.errors.length-8} más.</p>}</>}<button className="primary" onClick={saveImported}>Crear mazo</button></div>}
      <p className="hint">Los enlaces de playlists completas aún no se pueden importar automáticamente: estamos esperando autorización de Qobuz. No pedimos tus claves.</p>
    </section>
    <section className="panel" id="manual-form"><span className="eyebrow">AÑADIR A MANO</span><h2>{editing?'Editar canción':'Una canción, un enlace'}</h2><p>{isBuiltIn(deck.id)?'Crearemos un mazo personal.':`Mazo: ${deck.name}`}</p>
      <form onSubmit={saveManual}><div className="form-grid"><label>Título<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>Artista<input required value={form.artist} onChange={e=>setForm({...form,artist:e.target.value})}/></label><label>Año original (opcional)<input inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={form.year} onChange={e=>setForm({...form,year:e.target.value})}/></label><label>Enlace a la canción<input type="url" required value={form.url} onChange={e=>setForm({...form,url:e.target.value})} placeholder="https://open.qobuz.com/track/…"/></label></div><div className="row wrap"><button className="primary" type="submit"><Icon name="plus"/> {editing?'Guardar edición':'Añadir canción'}</button>{editing&&<button className="secondary" type="button" onClick={()=>{setEditing(null);setForm(emptyForm);}}>Cancelar</button>}</div></form>
    </section>
    <BackupPanel state={state} update={update}/>
  </main>;
}

function Game(){
  const [state,setState]=useState(()=>{try{return readState(window.localStorage);}catch{return freshState();}});
  const [view,setView]=useState('game');
  const [roundLength,setRoundLength]=useState(()=>[10,20,50].includes(state.game?.order.length)?String(state.game.order.length):'all');
  const [qr,setQr]=useState(false);
  const [status,setStatus]=useState('');
  const [storageError,setStorageError]=useState(false);
  const [installPrompt,setInstallPrompt]=useState(null);
  const [installed,setInstalled]=useState(()=>window.matchMedia('(display-mode: standalone)').matches);
  useEffect(()=>{
    function before(e){e.preventDefault();setInstallPrompt(e);}
    function after(){setInstalled(true);setInstallPrompt(null);}
    window.addEventListener('beforeinstallprompt',before);window.addEventListener('appinstalled',after);
    return()=>{window.removeEventListener('beforeinstallprompt',before);window.removeEventListener('appinstalled',after);};
  },[]);
  async function installApp(){
    if(!installPrompt)return;
    try{await installPrompt.prompt();const choice=await installPrompt.userChoice;if(choice.outcome==='accepted')setInstalled(true);}finally{setInstallPrompt(null);}
  }
  const game=state.game;const activeDeck=state.decks.find(d=>d.id===game?.deckId);const selected=state.decks.find(d=>d.id===state.selectedId)||state.decks[0];
  const track=activeDeck?.tracks.find(t=>t.id===game?.order[game.index]);
  const counts=useMemo(()=>({correct:game?.results.filter(r=>r.outcome==='correct').length||0,incorrect:game?.results.filter(r=>r.outcome==='incorrect').length||0,skipped:game?.results.filter(r=>r.outcome==='skipped').length||0}),[game]);
  useEffect(()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));setStorageError(false);}catch{setStorageError(true);}},[state]);
  useEffect(()=>{setQr(false);setStatus('');},[track?.id,view]);
  function start(deck){if(!deckProgress(state,deck).remaining){setView('library');return;}if(game&&game.index<game.order.length&&!window.confirm('¿Empezar una partida nueva? Se reinicia la puntuación, pero se conservan las canciones utilizadas.'))return;setState(s=>startGame(s,deck,Math.random,roundLength==='all'?Infinity:Number(roundLength)));setView('game');}
  function end(outcome){setState(s=>finishCurrentRound(s,outcome));}
  function consume(){setState(recordCurrentTrack);}
  async function copy(){consume();try{await navigator.clipboard.writeText((track.url||hostUrl(track.id)));setStatus('Enlace copiado.');}catch{setStatus('No se pudo copiar. Mantén pulsado el botón de reproducción o preparación para compartir el enlace.');}}
  async function share(){consume();try{if(navigator.share){await navigator.share({title:'HitsterBrainz · canción secreta',url:track.url||hostUrl(track.id)});setStatus('Enlace compartido.');}else await copy();}catch(e){if(e.name!=='AbortError')setStatus('No se pudo compartir. Puedes copiar el enlace.');}}
  const completed=game&&game.index>=game.order.length;
  return <div className="app">
    <header className="topbar"><div className="top-inner"><button className="brand" onClick={()=>setView('game')} aria-label="HitsterBrainz inicio"><img src={import.meta.env.BASE_URL+"favicon.svg"} alt=""/><span>hitsterbrainz<span className="brand-dot">.</span></span><sup>2.0.0</sup></button><button className="secondary nav-btn" onClick={()=>setView(view==='library'?'game':'library')}><Icon name="menu" size={18}/>{view==='library'?'Partida':'Mis mazos'}</button></div></header>
    {storageError&&<p className="storage-warning" role="alert">No se puede guardar en este navegador. Exporta tus mazos antes de cerrar.</p>}
    {view==='library'?<Library state={state} update={setState} onBack={()=>setView('game')} onStart={start} roundLength={roundLength} setRoundLength={setRoundLength}/>:<main className={`shell game-shell ${!game?'home-shell':''}`}>
      {!game?<><section className="welcome welcome-layout">
        <div className="welcome-copy">
          <span className="eyebrow"><span className="live-dot"/> EL JUEGO DE TU MÚSICA</span>
          <h1>¿De qué año es esa <em>canción?</em></h1>
          <p>Recorre las canciones de tu vida: escucha, adivina el título, el artista y el año, y descubre si has acertado.</p>
          <div className="welcome-detail"><span className="provider-dot"/> Reproducción externa con Qobuz · Sin repetir canciones</div>
        </div>
        <section className="deck-preview" aria-label="Mazo seleccionado">
          <div className="deck-preview-top"><span className="eyebrow">LISTO PARA JUGAR</span><div className="deck-preview-icon" aria-hidden="true"><div className="record"><div className="record-ring"/><div className="record-center">♪</div></div></div></div>
          <h2>{selected.name}</h2>
          <div className="deck-preview-count"><strong>{deckProgress(state,selected).remaining}</strong><span>de {selected.tracks.length}<br/>canciones pendientes</span></div>
          <div className="deck-preview-bar" role="progressbar" aria-label="Canciones utilizadas" aria-valuemin={0} aria-valuemax={selected.tracks.length||1} aria-valuenow={deckProgress(state,selected).used}><span style={{width:`${selected.tracks.length?deckProgress(state,selected).used/selected.tracks.length*100:0}%`}}/></div>
          {!deckProgress(state,selected).remaining&&<p className="hint">{selected.tracks.length?'Mazo agotado. Reinicia su historial en Mis mazos.':'Añade canciones a este mazo desde Mis mazos.'}</p>}
          <RoundLength value={roundLength} onChange={setRoundLength} remaining={deckProgress(state,selected).remaining}/>
          <div className="welcome-actions"><button className="primary large" onClick={()=>start(selected)} disabled={!deckProgress(state,selected).remaining}>Empezar partida <Icon name="next"/></button><button className="secondary large" onClick={()=>setView('library')}>Cambiar de mazo</button></div>
          {!installed&&installPrompt&&<button className="text-button install-link" onClick={installApp}>Instalar app en este dispositivo</button>}
        </section>
      </section>
      <section className="how-to" aria-label="Cómo jugar">
        <h2>¿Cómo se juega?</h2>
        <div className="info-band">
          <div><span className="step-icon"><Icon name="qr"/></span><strong>1. Prepara</strong><span>El DJ abre el enlace o escanea el QR.</span></div>
          <div><span className="step-icon"><Icon name="next"/></span><strong>2. Escucha</strong><span>Reproduce la canción en Qobuz y adivina.</span></div>
          <div><span className="step-icon"><Icon name="eye"/></span><strong>3. Revela</strong><span>Descubre la respuesta y suma un acierto.</span></div>
        </div>
      </section></>:completed?<section className="panel complete"><span className="eyebrow">FIN DE PARTIDA</span><div className="big-score">{counts.correct}<span>/{game.order.length}</span></div><h1>{deckProgress(state,activeDeck).remaining?'¡Partida completada!':'¡Mazo completado!'}</h1><p>{counts.incorrect} falladas · {counts.skipped} saltadas · {game.order.length} rondas.</p>
      <div className="complete-next"><strong>{activeDeck.name}</strong><p>{deckProgress(state,activeDeck).remaining} canciones pendientes. Las pistas utilizadas quedan guardadas.</p>
        {deckProgress(state,activeDeck).remaining>0&&<><RoundLength value={roundLength} onChange={setRoundLength} remaining={deckProgress(state,activeDeck).remaining}/><button className="primary large" onClick={()=>start(activeDeck)}>Otra partida <Icon name="next"/></button></>}
        <button className="secondary large" onClick={()=>setView('library')}>Revisar mazos e historial</button>
      </div></section>:track?<>
      <div className="round-meta"><div><span className="eyebrow">RONDA {String(game.index+1).padStart(2,'0')} / {String(game.order.length).padStart(2,'0')}</span><h2>{activeDeck.name}</h2></div><div className="score-pill"><span>ACIERTOS</span><strong>{counts.correct}</strong></div></div><div className="progress-track" role="progressbar" aria-label="Rondas completadas" aria-valuemin={0} aria-valuemax={game.order.length} aria-valuenow={game.index}><span style={{width:`${game.index/game.order.length*100}%`}}/></div>
      <section className={`round-card ${game.revealed?'revealed':''}`}>
        <div className="card-label"><span className="live-dot"/> {game.revealed?'RESPUESTA':'CANCIÓN SECRETA'}</div>
        {game.revealed?<div className="answer"><span className="answer-year">{track.year||'—'}</span><small>{track.year?(track.yearStatus==='editorial'?'AÑO DE REFERENCIA':'AÑO DE LA CANCIÓN'):'AÑO NO VERIFICADO'}</small><h1>{track.title}</h1><p>{track.artist}</p>{track.album&&<small>{track.album}</small>}</div>:<div className="mystery"><div className="record" aria-hidden="true"><div className="record-ring"/><div className="record-center">?</div></div><div className="mystery-copy"><h1>¿La reconoces?</h1><p>Sin pistas hasta que tú decidas.</p></div></div>}
        <a className="qobuz-button" onClick={consume} href={track.url||hostUrl(track.id)} target="_blank" rel="noopener noreferrer"><span className="play-marker" aria-hidden="true">▶</span><span><strong>{track.url?"Abrir en Qobuz":"Preparar en modo DJ"}</strong><small>{track.url?"Reproduce con tu cuenta":"Solo el DJ verá qué buscar en Qobuz"}</small></span><Icon name="arrow"/></a>
        <div className="utilities"><button onClick={copy} className="secondary"><Icon name="copy"/> Copiar</button><button onClick={()=>{if(!qr)consume();setQr(!qr);}} aria-expanded={qr} className="secondary"><Icon name="qr"/> {qr?'Ocultar QR':'Código QR'}</button><button onClick={share} className="secondary share-btn">Compartir <Icon name="arrow" size={18}/></button></div>
        {qr&&<QR url={track.url||hostUrl(track.id)} host={!track.url}/>}
        <p role="status" className="status">{status}</p>
      </section>
      {game.revealed?<div className="round-actions"><button className="primary large" onClick={()=>end('correct')}><Icon name="check"/> ¡Acertada! · Siguiente</button><button className="secondary large" onClick={()=>end('incorrect')}><Icon name="close"/> Fallada · Siguiente</button></div>:<div className="round-actions"><button className="primary large" onClick={()=>setState(revealCurrentRound)}><Icon name="eye"/> Revelar</button><button className="secondary large" onClick={()=>end('skipped')}><Icon name="next"/> Saltar pista</button></div>}
      <p className="hint centered round-help">El DJ debe controlar el reproductor sin enseñar el título a los jugadores.</p>
      <p className="subtle centered">Abrir, copiar, compartir, mostrar el QR, revelar o saltar consume la pista. No volverá a salir hasta reiniciar el historial de este mazo.</p>
    </>:<section className="panel"><p>No se pudo recuperar esta partida. Selecciona un mazo y empieza otra.</p><button className="primary" onClick={()=>setView('library')}>Mis mazos</button></section>}
    </main>}
    <footer><span>HITSTERBRAINZ 2.0.0</span><span>Solo enlaces · Sin streaming dentro de la app · Metadatos y enlaces · Proyecto no afiliado a Qobuz</span></footer>
  </div>;
}
export default function App(){const host=new URLSearchParams(window.location.search).get('host');return host?<Host track={hostTrack(host)}/>:<Game/>;}
