import { useId, useRef, useState } from 'react';
import { namesOf, personKey, validatePeople } from '../matchArchive.js';
import { teamLabel } from '../teamNames.js';
import GameDialog from './GameDialog.jsx';

export function MemberField({ player, archive, change }) {
  const list = useId();
  const members = namesOf(player);
  const known = new Set(archive.flatMap(r => r.players.flatMap(namesOf)));
  const [draft,setDraft] = useState('');
  function add(value) {
    const names = value.split(/[,;\n]/).map(s => s.trim().replace(/\s+/g,' ').slice(0,40)).filter(Boolean);
    if (!names.length) return;
    const all = new Map([...members,...names].map(n=>[personKey(n),n]));
    change([...all.values()]);
    setDraft('');
  }
  return <div className="member-field">
    <label htmlFor={list+'-name'}>Integrantes (opcional)</label>
    <div className="member-line">
      <input id={list+'-name'} value={draft} list={list} placeholder="Nombre o varios con comas" maxLength={500}
        onChange={e=>setDraft(e.target.value)} onBlur={e=>add(e.target.value)}
        onKeyDown={e=>{ if(e.key==='Enter'){e.preventDefault();add(draft);} }} />
      <button type="button" className="secondary" aria-label="Añadir integrante"
        onMouseDown={e=>e.preventDefault()} onClick={()=>add(draft)}>+</button>
    </div>
    <datalist id={list}>{[...known].map(n=><option key={n} value={n} />)}</datalist>
    <div className="member-chips">{members.map((n,i)=><button type="button" key={i} className="secondary"
      aria-label={'Quitar a '+n} onClick={()=>change(members.filter((_,j)=>i!==j))}>{n} ×</button>)}</div>
  </div>;
}

export function FinishMembers({ state, update, blocked }) {
  const ref = useRef(null);
  const [teams,setTeams] = useState([]);
  const [error,setError] = useState('');
  const any = state.match.players.some(p=>namesOf(p).length);
  function save() {
    try {
      validatePeople(teams);
      if (update(s=>({...s,match:{...s.match,players:teams}}), {requireSaved:true})) ref.current.close();
      else setError('No se pudieron guardar los integrantes.');
    } catch (e) { setError(e.message); }
  }
  return <>
    <button className="secondary wide" disabled={blocked} onClick={()=>{
      setTeams(state.match.players);setError('');ref.current.showModal();
    }}>{any ? 'Editar integrantes' : 'Añadir integrantes'}</button>
    <GameDialog dialogRef={ref} title="Integrantes de la partida">
      <p className="hint">Solo los nombres añadidos cuentan para el ranking. No se incluyen en el QR.</p>
      {teams.map((p,i)=><section className="roster-section" key={p.id}><strong>{teamLabel(p.name)}</strong>
        <MemberField key={p.id} player={p} archive={state.archive} change={members=>setTeams(old=>old.map((t,j)=>i===j?{...t,members}:t))}/>
      </section>)}
      {error && <p role="alert">{error}</p>}
      <button className="primary wide" disabled={blocked} onClick={save}>Guardar integrantes</button>
    </GameDialog>
  </>;
}
