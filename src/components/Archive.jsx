import { ArchiveActions, SendRecords } from './ArchiveTransfer.jsx';
import { useState } from 'react';
import { localDay, namesOf, newId, performance, saveEntry } from '../matchArchive.js';
import { teamLabel, teamNameKey } from '../teamNames.js';
import { playerTheme } from '../playerColors.js';
import { MemberField } from './Members.jsx';
import { ShareHistory } from './ShareHistory.jsx';
import { Ranking, Stats, duration, elapsed } from './Statistics.jsx';

const blank = i => ({id:'p'+i, name:'Equipo '+(i+1),score:0, cards:[],tokens:null,mode:'original',members:[]});
function Editor({record, state, update, close, blocked}) {
  const [draft,set] = useState(()=>record?.manual && !record.players.length ? {...record,players:[blank(0),blank(1)]} : record || {id:newId(),title:'',manual:true,date:localDay(),
    players:[blank(0),blank(1)],winner:null,deckId:state.selectedId,
    deckName:state.decks.find(d=>d.id===state.selectedId)?.name || 'Otro',sharedIds:[]});
  const [error,warn] = useState('');
  function change(patch) { set(current=>({...current,...patch}));warn(''); }
  function team(i,patch) {set(current=>({...current,players:current.players.map((t,j)=>j===i?{...t,...patch}:t)}));}
  function submit() {
    try {
      if (!draft.date || draft.date>localDay()) throw Error('Revisa la fecha de la partida.');
      if (draft.players.length<2 && !draft.coop) throw Error('Añade al menos dos equipos.');
      if (draft.players.some(p=>!p.name.trim() || !Number.isInteger(p.score) || p.score<0 || p.score>999))
        throw Error('Revisa los nombres y los marcadores.');
      if (draft.manual && new Set(draft.players.map(p=>teamNameKey(p.name))).size !== draft.players.length)
        throw Error('Cada equipo debe tener un nombre distinto.');
      if (draft.manual && draft.winner && draft.players.some(p=>p.score>draft.players.find(t=>t.id===draft.winner).score))
        throw Error('El equipo ganador tiene menos cartas que otro equipo.');
      if (update(s=>saveEntry(s,draft), {requireSaved:true})) close();
      else warn('No se pudo guardar la partida.');
    } catch (e) {warn(e.message);}
  }
  return <section className="panel">
    <h2>{record?'Editar partida':'Registrar partida anterior'}</h2>
    <label>Nombre de la partida<input maxLength={70} value={draft.title} placeholder="Opcional" onChange={e=>change({title:e.target.value})}/></label>
    {(draft.manual || draft.recovered) && <label>Fecha<input type="date" max={localDay()} value={draft.date} onChange={e=>change({date:e.target.value})}/></label>}
    {draft.manual && !draft.recovered && <label>Mazo<select value={draft.deckId} onChange={e=>{
      const deck = state.decks.find(d=>d.id===e.target.value);
      change({deckId:deck.id,deckName:deck.name});
    }}>{state.decks.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
    {draft.players.map((p,i)=><div className="roster-section" key={p.id}>
      {draft.manual ? <div className="member-line">
        <label>Equipo {i+1}<input value={p.name} maxLength={40} onChange={e=>team(i,{name:e.target.value})}/></label>
        <label>Cartas<input type="number" min="0" max="999" value={p.score ?? ''} onChange={e=>team(i,{score:e.target.value===''?null:Number(e.target.value)})}/></label>
      </div> : <strong>{teamLabel(p.name)} · {p.score} cartas</strong>}
      <MemberField player={p} archive={state.archive} change={members=>team(i,{members})}/>
    </div>)}
    {draft.manual && <>
      <div className="row wrap">
        <button className="secondary" disabled={draft.players.length>=10} onClick={()=>change({players:[...draft.players,blank(draft.players.length)]})}>Añadir equipo</button>
        {draft.players.length>2 && <button className="secondary" onClick={()=>change({players:draft.players.slice(0,-1),winner:null})}>Quitar último</button>}
      </div>
    </>}
    {(draft.manual || draft.recovered) && <>
      <label>Ganador<select value={draft.winner || ''} onChange={e=>change({winner:e.target.value || null})}>
        <option value="">Sin ganador registrado</option>
        {draft.players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label>
    </>}
    {error && <p role="alert">{error}</p>}
    <button className="primary wide" disabled={blocked} onClick={submit}>Guardar partida</button>
    <button className="secondary wide" onClick={close}>Cancelar</button>
  </section>;
}

function Result({r,state,blocked,edit,replay}) {
  const deck = state.decks.find(d=>d.id===r.deckId);
  const tracks = r.songs || deck?.tracks || [];
  const songs = new Map(tracks.map(t=>[t.id,t]));
  const players = [...r.players].sort((a,b)=>b.score-a.score);
  const winner = players.find(p=>p.id===r.winner);
  const share = {...state,match:{phase:'finished',deckId:r.deckId,sharedIds:r.sharedIds},
    decks:[{id:r.deckId,tracks}]};
  const accent=playerTheme(winner?.color,Math.max(0,r.players.indexOf(winner)));
  return <article className="panel result-ticket" style={accent}>
    <div className="ticket-head">
      <span className="eyebrow">{r.date.split('-').reverse().join('/')} {r.started ? ' · '+new Date(r.started).toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'}) + ' · '+duration(elapsed(r)) : ''}</span>
      <h2>{r.title || r.deckName}</h2>
      <p>{r.title && r.deckName+' · '}{r.sharedIds.length ? r.sharedIds.length+' canciones' : 'Sin lista de canciones'}</p>
    </div>
    {!winner && <strong>Sin ganador registrado</strong>}
    <div className="ticket-scores">{players.map(p=><div className="team-line" style={playerTheme(p.color,r.players.indexOf(p))} key={p.id}>
      <div>
        <strong>{p===winner && <span role="img" aria-label="Ganador">🏆 </span>}{p.name}</strong>
        {!!namesOf(p).length && <small>{namesOf(p).join(' · ')}</small>}
      </div>
      {p.tokens!==null && <span className="cheese-total">🧀 {p.tokens}</span>}
      <span className="ticket-score">{p.score}<small>{p.score===1?'carta':'cartas'}</small></span>
    </div>)}</div>
    {r.recovered && <p className="hint">{r.partial?'Recuperación parcial · solo cartas conservadas':'Recuperada · reparto de canciones estimado'}</p>}
    <details className="ticket-details"><summary>Detalles y opciones</summary>
    <div className="ticket-actions">
    {r.events && <details>
      <summary>Estadísticas por equipo</summary>
      {players.map(p=>{
        const s=performance(r.events,p.id);
        return <section key={p.id}>
          <strong>{p.name}</strong>
          <p>Cronología · {s.correct} aciertos y {s.turns-s.correct} fallos<br/>
          Artista y título · {s.known}/{s.answers}<br/>
          Retos · {s.stolen} ganados de {s.challenges}<br/>
          Quesitos · +{s.earned} / −{s.spent} · {s.purchased} canjes</p>
        </section>;
      })}
      <p className="hint">Correcciones · {r.events.filter(e=>e.type==='correction').length}. Los ajustes manuales de saldo no son premios ni gastos.</p>
    </details>}
    {!!r.sharedIds.length && <details><summary>Mostrar canciones · contiene spoilers</summary>
      <ol>{r.sharedIds.map(id=>{
        const song=songs.get(id);
        const owner=players.find(p=>p.cards.includes(id));
        return <li key={id}>{song?song.year+' · '+song.title+' · '+song.artist:'No disponible'}{owner?' · '+owner.name:''}</li>;
      })}</ol>
    </details>}
    <div className="row wrap">
      <button className="secondary" disabled={blocked} onClick={edit}>Editar partida</button>
      {deck && players.length>0 && <button className="primary" disabled={blocked} onClick={()=>replay(r)}>Revancha</button>}
    </div>
    <SendRecords records={[r]} blocked={blocked}/>
    <ShareHistory state={share} blocked={blocked} />
    </div></details>
  </article>;
}

export default function Archive({state,update,blocked,back,replay}) {
  const [view,setView] = useState('Partidas');
  const [filter,setFilter]=useState({selected:[],sort:'wins'});
  const [edit,setEdit] = useState(null);
  const list = [...state.archive].sort((a,b)=>b.date.localeCompare(a.date) || (b.started||0)-(a.started||0) || b.id.localeCompare(a.id));
  return <main className="shell timeline-library archive" id="main-content">
    <button className="text-button" onClick={back}>← Volver</button>
    <h1 id="screen-heading" tabIndex={-1}>Histórico de partidas</h1>
    {edit ? <Editor record={edit===true?null:edit} {...{state,update,blocked}} close={()=>setEdit(null)}/> : <>
      <nav className="archive-tabs" aria-label="Histórico">{['Partidas','Ranking','Estadísticas'].map(t=>
        <button key={t} aria-pressed={view===t} className={view===t?'primary':'secondary'} onClick={()=>setView(t)}>{t}</button>)}</nav>
      {view==='Partidas' && <>
        <div className="archive-toolbar">
          <strong>{list.length} {list.length===1?'partida':'partidas'}</strong>
          <details><summary>Compartir e importar</summary>
            <div className="ticket-actions"><ArchiveActions list={list} blocked={blocked}/></div>
          </details>
        </div>
        {state.match?.deckId === 'generacion1966' && !state.match.archiveId && !state.archive.some(r=>r.recovered) &&
          <button className="secondary wide" onClick={()=>{location.hash='recuperar';}}>Recuperar Nochevieja</button>}

        {!list.length && <p>Aquí se guardarán los resultados al terminar cada partida.</p>}
        {list.map(r=><Result key={r.id} {...{r,state,blocked,replay}} edit={()=>{setEdit(r);document.querySelector('.archive')?.scrollTo(0,0);}}/>)}
        <button className="secondary wide" disabled={blocked} onClick={()=>setEdit(true)}>Registrar partida anterior</button>
      </>}
      {view==='Ranking' && <Ranking records={list} filter={filter} setFilter={setFilter}/>}
      {view==='Estadísticas' && <Stats records={list}/>}
    </>}
  </main>;
}
