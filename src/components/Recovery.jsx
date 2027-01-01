import { useState } from 'react';
import { inspectGames, recoveredEntries } from '../recoverGames.js';

export default function Recovery({state,update,blocked,done}) {
  const {m,error,split,ids,cut} = inspectGames(state);
  const [both,setBoth] = useState(false);
  const [confirm,setConfirm] = useState(false);
  const [failure,setFailure] = useState('');
  function recover() {
    try {
      const entries = recoveredEntries(state,both);
      if (update(s=>({...s,archive:[...entries,...s.archive]}),{requireSaved:true,recovery:true})) done();
      else setFailure('No se pudo guardar. Comprueba el espacio disponible y cierra las demás pestañas.');
    } catch (e) { setFailure(e.message); }
  }
  return <main className="shell timeline-library archive" id="main-content">
    <span className="eyebrow">RECUPERACIÓN LOCAL · 31 DIC 2026</span>
    <h1 id="screen-heading" tabIndex={-1}>Nochevieja</h1>
    <section className="panel">
      {error ? <p role="status">{error}</p> : <>
        <h2>Generación 66 · {ids.length} utilizadas</h2>
        <p>Última partida guardada · {m.phase === 'finished' ? 'finalizada' : 'sin terminar'}</p>
        {m.players.map(p=><p key={p.id}>{p.name} · {p.cards.length} cartas · {p.tokens} quesitos {m.winner===p.id?'· Ganador':''}</p>)}
        {split ? <>
          <h3>Separación estimada por el orden del reparto</h3>
          <p>Primera partida · {cut} canciones<br/>Segunda partida · {ids.length-cut} canciones</p>
          <p>El dispositivo no guardaba la fecha ni los límites de cada partida. Los saltos también pueden contar. De la primera tendrás que completar equipos, marcador y ganador.</p>
          <label className="check-label"><input type="checkbox" checked={both} onChange={e=>setBoth(e.target.checked)}/> Solo jugamos esas dos partidas con este mazo, sin cambiar cartas iniciales ni reiniciar el historial. Quiero guardar ambas con este reparto estimado.</label>
        </> : <p>No se pueden separar con confianza las dos partidas. Puedes guardar el último marcador y registrar la primera manualmente.</p>}
        {!both && <p>Solo se recuperarán el último marcador y las cartas que conservan los equipos. Guardar solo la segunda descarta la separación automática posterior.</p>}
        <label className="check-label"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> Reconozco la segunda partida de Nochevieja en este marcador.</label>
        <p className="hint">Se añaden registros al histórico de este navegador. La partida guardada y el historial de canciones se mantienen.</p>
        <button className="primary wide" disabled={!confirm || blocked} onClick={recover}>{both?'Guardar las dos partidas':'Guardar solo la segunda'}</button>
        {failure && <p role="alert">{failure}</p>}
      </>}
      <button className="secondary wide" onClick={done}>{error?'Ver histórico':'Salir sin guardar'}</button>
    </section>
  </main>;
}
