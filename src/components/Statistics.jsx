import GameDialog from './GameDialog.jsx';
import { normalizeSearch } from '../searchText.js';
import { useRef, useState } from 'react';
import { rankPeople, filteredRanking, performance } from '../matchArchive.js';

const top = map => [...map.values()].sort((a,b)=>b.count-a.count)[0];
const pct = (a,b) => b ? Math.round(100*a/b)+' %' : '—';
const sum = list => list.reduce((n,x)=>n+x,0);
export const elapsed = r => r.started && r.ended ? Math.max(0, r.ended-r.started) : 0;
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

export function Stats({records}) {
  const events = records.flatMap(r=>r.events || []);
  const s = performance(events);
  const decks = new Map(), decades = new Map();
  for (const r of records) decks.set(r.deckName,{name:r.deckName,count:(decks.get(r.deckName)?.count||0)+1});
  for (const e of events.filter(e=>e.type==='turn' && Number.isInteger(e.year))) {
    const decade = Math.floor(e.year/10)*10;
    const d = decades.get(decade)||{n:0,hits:0};
    d.n++; if(e.correct)d.hits++;
    decades.set(decade,d);
  }
  const timed = records.filter(r=>r.started && r.ended).sort((a,b)=>elapsed(b)-elapsed(a));
  const margin = r => {
    const scores = r.players.map(t=>t.score).sort((a,b)=>b-a);
    return scores[0]-scores[1];
  };
  const closest = records.filter(r=>r.winner && r.players.length>1).sort((a,b)=>margin(a)-margin(b))[0];
  return <section className="panel">
    <h2>Estadísticas</h2>
    <div className="stat-trio">
      <div><strong>{records.length}</strong>Partidas</div>
      <div><strong>{sum(records.map(r=>r.sharedIds.length))}</strong>Canciones</div>
      <div><strong>{decks.size}</strong>Mazos</div>
    </div>
    {top(decks) && <p>Mazo más jugado · {top(decks).name} ({top(decks).count})</p>}
    {!!timed.length && <><p>Tiempo acumulado · {duration(sum(timed.map(elapsed)))} en {timed.length} partidas con reloj</p>
      <p>Más larga · {timed[0].title || timed[0].deckName} · {duration(elapsed(timed[0]))}</p></>}
    {closest && <p>Victoria más ajustada · {closest.title || closest.deckName} · diferencia de {margin(closest)} cartas</p>}
    <h3>Turnos registrados</h3>
    <p>Cronología · {s.correct}/{s.turns} · {pct(s.correct,s.turns)}</p>
    <p>Retos ganados · {s.stolen}/{s.challenges} · {pct(s.stolen,s.challenges)}</p>
    {[...decades].sort((a,b)=>b[1].hits/b[1].n-a[1].hits/a[1].n).map(([year,d])=>
      <p key={year}>Década de {year} · {d.hits}/{d.n} · {pct(d.hits,d.n)}</p>)}
    <p className="hint">El tiempo incluye pausas. Los resultados manuales y recuperados no aportan datos de turnos.</p>
  </section>;
}
