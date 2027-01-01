import { archiveStats, elapsed } from '../archiveStats.js';
export { elapsed };
import GameDialog from './GameDialog.jsx';
import { normalizeSearch } from '../searchText.js';
import { useRef, useState } from 'react';
import { rankPeople, filteredRanking } from '../matchArchive.js';

const top = map => [...map.values()].sort((a,b)=>b.count-a.count)[0];
const pct = (a,b) => b ? Math.round(100*a/b)+' %' : '—';
export const duration = ms => ms < 60000 ? '< 1 min' : Math.floor(ms/60000)+' min';

function PlayerPicker({names,selected,apply}) {
  const dialog=useRef(null);
  const [draft,setDraft]=useState([]);
  const [query,search]=useState('');
  const visible=names.filter(name=>normalizeSearch(name).includes(normalizeSearch(query.trim())));
  return <>
    <button className="secondary" onClick={()=>{
      search('');
      setDraft(selected);
      dialog.current.showModal();
    }}>Filtrar jugadores{selected.length?' · '+selected.length:''}</button>
    <GameDialog dialogRef={dialog} title="Filtrar jugadores">
      <div className="rank-picker">
        <p className="hint">Solo contarán las partidas en las que jugaron todos los seleccionados, juntos o en equipos distintos.</p>
        <input aria-label="Buscar jugador" type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Buscar por nombre"/>
        <div className="row wrap">
          <button className="text-button" onClick={()=>setDraft(names)}>Seleccionar todos</button>
          <button className="text-button" onClick={()=>setDraft([])}>Limpiar</button>
        </div>
        <div className="picker-list">
          {!visible.length && <p>No hay coincidencias.</p>}
          {visible.map(name=><label key={name}>
            <input type="checkbox" checked={draft.includes(name)} onChange={e=>
              setDraft(e.target.checked?[...draft,name]:draft.filter(n=>n!==name))}/>{name}
          </label>)}
        </div>
        <button className="primary" onClick={()=>{apply(draft);dialog.current.close();}}>
          {draft.length?'Aplicar selección · '+draft.length:'Ver todos'}
        </button>
      </div>
    </GameDialog>
  </>;
}

export function Ranking({records,filter,setFilter}) {
  const names=rankPeople(records).map(p=>p.name).sort((a,b)=>a.localeCompare(b,'es'));
  const selected=filter.selected.filter(name=>names.includes(name));
  const change=patch=>setFilter({...filter,...patch});
  const people=filteredRanking(records,selected,filter.sort);
  return <section className="panel leaderboard">
    <h2>Ranking individual</h2>
    {!names.length ? <p>Añade integrantes a una partida competitiva con ganador para empezar.</p> : <>
      <div className="rank-controls">
        <PlayerPicker names={names} selected={selected} apply={next=>change({selected:next})}/>
        <select aria-label="Ordenar por" value={filter.sort} onChange={e=>change({sort:e.target.value})}>
          <option value="wins">Victorias</option><option value="rate">% victorias</option><option value="played">Partidas</option>
        </select>
      </div>
      {!!selected.length && <div className="chosen-players">
        <span>{selected.join(' · ')}</span>
        <button className="text-button" onClick={()=>change({selected:[]})}>Ver todos</button>
      </div>}
      {!!selected.length && !!people.length && <p className="hint" role="status">
        {people[0].played} {people[0].played===1?'partida':'partidas'} {selected.length>1?'en común':'con este jugador'}
      </p>}
      {!people.length && <p role="status">No hay partidas competitivas con ganador en las que coincidan todos los seleccionados.</p>}
      <div className="rank-list">
        {people.map((p,i)=><details key={p.name} className="rank-person">
          <summary>
            <span className="position">{i+1}</span>
            <span className="rank-name">{p.name}
              <small>{p.wins} de {p.played} · {pct(p.wins,p.played)}</small>
              <span className="rate-bar" aria-hidden="true"><span style={{width:p.rate*100+'%'}}/></span>
            </span>
            <span className="rank-number">{filter.sort==='rate'?pct(p.wins,p.played):p[filter.sort]}
              <small>{filter.sort==='played'?'partidas':filter.sort==='rate'?'ganadas':p.wins===1?'victoria':'victorias'}</small>
            </span>
          </summary>
          <div className="rank-info">
            <p>Racha actual · {p.run}　Mejor racha · {p.best}</p>
            {top(p.partners) && <p>Más victorias con {top(p.partners).name} · {top(p.partners).count}</p>}
            {top(p.rivals) && <p>Más derrotas ante {top(p.rivals).name} · {top(p.rivals).count}</p>}
            {[...p.decks].map(([name,d])=><p key={name}>{name} · {d.wins} de {d.played}</p>)}
          </div>
        </details>)}
      </div>
      <p className="hint">Solo cuentan las partidas competitivas con ganador. Usa el mismo nombre en cada partida y apellidos si hay homónimos.</p>
    </>}
  </section>;
}

function Metric({label,value}) {
  return <div><strong>{value}</strong>{label}</div>;
}

function Bar({label,n,total,color}) {
  return <div className="stat-bar" style={{'--tone':color}}>
    <div><strong>{label}</strong><span>{n}/{total} · {pct(n,total)}</span></div>
    <div aria-hidden="true"><span style={{width:total?n/total*100+'%':'0%'}}/></div>
  </div>;
}

export function Stats({records,decks}) {
  const [id,select]=useState('');
  const [accuracy,toggle]=useState(false);
  const all=archiveStats(records,decks);
  if (!all.total) return <section className="panel"><h2>Estadísticas</h2><p>Termina una partida o registra una anterior para ver tus estadísticas.</p></section>;
  const a=id?archiveStats(records.filter(r=>r.deckId===id),decks):all;
  const s=a.play;
  const title=r=>(r.title || r.deckName)+' · '+r.date.split('-').reverse().join('/');
  return <div className="stats-view">
    <section className="panel">
      <h2>Estadísticas</h2>
      <select aria-label="Filtrar por mazo" value={id} onChange={e=>{select(e.target.value);toggle(false);}}>
        <option value="">Todos los mazos</option>
        {all.usage.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      <div className="stat-trio">
        <Metric label="Partidas" value={a.total}/><Metric label="Canciones" value={a.songs}/><Metric label="Cartas" value={a.cards}/>
        <Metric label="Con ganador" value={a.wins}/><Metric label="Jugadores" value={a.people || '—'}/><Metric label="Mazos" value={a.usage.length}/>
      </div>
      <p className="hint">Se cuentan las cartas finales y los jugadores con nombre. Hay listas en {a.withList} de {a.total} partidas. Si una canción se repite en otra partida, vuelve a contar.</p>
    </section>
    {!!a.decades.length && <section className="panel">
      <h2>Décadas</h2>
      {!!a.dated && a.decades.some(d=>d.turns) && <div className="music-sort">
        <button className="secondary" aria-pressed={!accuracy} onClick={()=>toggle(false)}>Canciones</button>
        <button className="secondary" aria-pressed={accuracy} onClick={()=>toggle(true)}>Aciertos</button>
      </div>}
      {a.decades.map(d=>accuracy || !a.dated ?
        d.turns>0 && <Bar key={d.year} label={d.year} n={d.hits} total={d.turns} color="#7cdebe"/> :
        d.songs>0 && <Bar key={d.year} label={d.year} n={d.songs} total={a.dated} color="#ceb0ff"/>)}
      <p className="hint">{accuracy || !a.dated?'Aciertos de cronología sobre turnos registrados en cada década.':
        'Distribución de las '+a.dated+' canciones con año disponible.'}</p>
    </section>}
    <section className="panel">
      <h2>Cómo jugáis</h2>
      {a.logged ? <>
        {s.turns>0 && <div className="hit-summary">
          <div className="hit-ring" style={{'--hits':100*s.correct/s.turns+'%'}}><strong>{pct(s.correct,s.turns)}</strong></div>
          <div><strong>Cronología</strong><p>{s.correct} aciertos · {s.turns-s.correct} fallos</p><p>{s.turns} turnos</p></div>
        </div>}
        {s.answers>0 && <Bar label="Artista y título" n={s.known} total={s.answers} color="#f4cf77"/>}
        {s.challenges>0 && <Bar label="Retos ganados" n={s.stolen} total={s.challenges} color="#80bcff"/>}
        <div className="stat-trio">
          <Metric label="Retos" value={s.challenges}/><Metric label="Saltos" value={a.skips}/><Metric label="Canjes" value={s.purchased}/>
        </div>
        <p>🧀 Quesitos · {s.earned} ganados · {s.spent} gastados o perdidos</p>
        <p className="hint">Datos de juego en {a.logged} de {a.total} partidas. Los ajustes manuales de quesitos se excluyen.</p>
      </> : <p className="hint">Sin turnos registrados. Las partidas recuperadas o anotadas a mano solo aportan sus datos disponibles.</p>}
    </section>
    {!id && <section className="panel">
      <h2>Partidas por mazo</h2>
      {a.usage.map(d=><Bar key={d.id} label={d.name} n={d.count} total={a.total} color="#7ad9ca"/>)}
    </section>}
    {!!(a.longest || a.closest) && <section className="panel">
      <h2>Tiempo y resultados</h2>
      {a.longest && <>
        <p><strong>{duration(a.time)}</strong> en total · {duration(a.time/a.timed)} de media</p>
        <p className="hint">Partidas con reloj · {a.timed}. El tiempo incluye pausas.</p>
        <h3>Partida más larga · {duration(elapsed(a.longest))}</h3>
        <p>{title(a.longest)}</p>
      </>}
      {a.closest && <><h3>Victoria más ajustada</h3><p>{title(a.closest)}</p>
        <p>{a.margin} {a.margin===1?'carta':'cartas'} de diferencia</p></>}
    </section>}
  </div>;
}
