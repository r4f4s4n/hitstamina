import { useState } from 'react';
import { rankPeople, performance } from '../matchArchive.js';

const top = map => [...map.values()].sort((a,b)=>b.count-a.count)[0];
const pct = (a,b) => b ? Math.round(100*a/b)+' %' : '—';
const sum = list => list.reduce((n,x)=>n+x,0);
export const elapsed = r => r.started && r.ended ? Math.max(0, r.ended-r.started) : 0;
export const duration = ms => ms < 60000 ? '< 1 min' : Math.floor(ms/60000)+' min';

export function Ranking({records}) {
  const [sort,setSort] = useState('wins');
  const people = rankPeople(records).sort((a,b)=>b[sort]-a[sort] || b.wins-a.wins || b.rate-a.rate || a.name.localeCompare(b.name));
  return <section className="panel">
    <h2>Ranking individual</h2>
    <p className="hint">Solo partidas competitivas con ganador. Usa el mismo nombre en cada partida y apellidos si hay homónimos.</p>
    <label>Ordenar por<select value={sort} onChange={e=>setSort(e.target.value)}>
      <option value="wins">Victorias</option><option value="rate">Porcentaje de victorias</option><option value="played">Partidas</option>
    </select></label>
    {!people.length && <p>Añade integrantes a una partida con ganador para empezar.</p>}
    {people.map((p,i)=><details key={p.name} className="rank-person">
      <summary>{i+1}. {p.name} · {p.wins} de {p.played} · {pct(p.wins,p.played)}</summary>
      <p>Racha actual · {p.run} <br/>Mejor racha · {p.best}</p>
      {top(p.partners) && <p>Más victorias con {top(p.partners).name} · {top(p.partners).count}</p>}
      {top(p.rivals) && <p>Más derrotas ante {top(p.rivals).name} · {top(p.rivals).count}</p>}
      {[...p.decks].map(([name,d])=><p key={name}>{name} · {d.wins} de {d.played}</p>)}
    </details>)}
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
    <p>Partidas · {records.length}</p>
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
