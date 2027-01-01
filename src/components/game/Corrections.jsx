import Quesito from './Quesito.jsx';
import { useRef, useState } from 'react';
import { canCorrect, correctCard, correctTokens, hasTokens, undoTurn, validUndo } from '../../timeline.js';
import { teamLabel } from '../../teamNames.js';
import GameDialog from '../GameDialog.jsx';
import './corrections.css';

function Cards({ match, deck, save, blocked }) {
  const songs = new Map(deck.tracks.map((t) => [t.id, t]));
  const [id, select] = useState(match.resolved.at(-1));
  const owner = match.players.find((p) => p.cards.includes(id));
  const [target, setTarget] = useState(owner?.id || '');
  const song = songs.get(id);
  return (
    <>
      <label>Carta · más recientes primero
        <select autoFocus value={id} onChange={(e) => {
          const value = e.target.value;
          select(value);
          setTarget(match.players.find((p) => p.cards.includes(value))?.id || '');
        }}>
          {[...match.resolved].reverse().map((key) => {
            const t = songs.get(key);
            return <option key={key} value={key}>{t.title} · {t.artist} ({t.year})</option>;
          })}
        </select>
      </label>
      <p className="correction-song">{song.title} · {song.artist} ({song.year})</p>
      <p>Ahora · {owner ? teamLabel(owner.name) : 'Sin adjudicar'}</p>
      <label>Adjudicar a
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Sin adjudicar</option>
          {match.players.map((p) => <option key={p.id} value={p.id}>{teamLabel(p.name)}</option>)}
        </select>
      </label>
      <p className="hint">La carta se ordenará por año. Los quesitos se ajustan por separado.</p>
      <button className="primary" disabled={blocked || target === (owner?.id || '')}
        onClick={() => save((s) => correctCard(s, id, target || null))}>Guardar carta</button>
    </>
  );
}

function Tokens({ match, save, blocked }) {
  const [values, set] = useState(() => match.players.map((p) => p.tokens));
  return (
    <>
      {match.players.map((p, i) => {
        if (!hasTokens(match, p)) return null;
        const name = teamLabel(p.name);
        const change = (delta) => set(values.map((v, j) => j === i ? v + delta : v));
        return <div key={p.id} className="balance-row">
          <strong>{name}</strong>
          <button className="secondary" disabled={!values[i]} aria-label={'Quitar un quesito a ' + name} onClick={() => change(-1)}>−</button>
          <output aria-label={'Quesitos de ' + name}><Quesito /> {values[i]}</output>
          <button className="secondary" disabled={values[i] === 5} aria-label={'Añadir un quesito a ' + name} onClick={() => change(1)}>+</button>
        </div>;
      })}
      <button className="primary" disabled={blocked || values.every((n, i) => n === match.players[i].tokens)}
        onClick={() => save((s) => correctTokens(s, values))}>Guardar quesitos</button>
    </>
  );
}

export default function Corrections({ match, deck, update, blocked, options }) {
  const dialog = useRef(null);
  const [page, setPage] = useState('');
  const title = 'Corregir partida';
  const save = (action) => {
    if (update(action)) {
      dialog.current?.close();
      options?.current?.close();
    }
  };
  if (!canCorrect(match)) return null;
  return <>
    <button className="secondary wide" aria-haspopup="dialog" disabled={blocked} onClick={() => {
      setPage('');
      dialog.current.showModal();
    }}>{title}</button>
    <GameDialog dialogRef={dialog} title={page || title} onClose={() => setPage('')}>
      <div className="correction-panel" key={page}>
        {!page && <>
          <button className="secondary" disabled={!match.resolved?.length} onClick={() => setPage('Corregir cartas')}><span aria-hidden="true">🃏 </span>Corregir cartas</button>
          <button className="secondary" disabled={!match.players.some((p) => hasTokens(match, p))} onClick={() => setPage('Corregir quesitos')}><span aria-hidden="true"><Quesito /> </span>Corregir quesitos</button>
          <button className="secondary" disabled={!validUndo(match)} onClick={() => setPage('Deshacer último turno')}><span aria-hidden="true">↩️ </span>Deshacer último turno</button>
          {!match.resolved?.length && <p className="hint">Las cartas aparecerán al resolver un turno o canjear quesitos.</p>}
        </>}
        {page === 'Corregir cartas' && <Cards {...{match, deck, save, blocked}} />}
        {page === 'Corregir quesitos' && <Tokens {...{match, save, blocked}} />}
        {page === 'Deshacer último turno' && validUndo(match) && <>
          <strong>Turno {match.undo.round} · {teamLabel(match.players[match.undo.turn].name)}</strong>
          <p>Volveréis a colocar la misma canción, que ya conocéis. Se anulan su adjudicación y los retos, y se restauran los quesitos anteriores al turno, aunque los hayáis ajustado después.</p>
          <button className="primary" disabled={blocked} onClick={() => save(undoTurn)}>Confirmar y repetir turno</button>
        </>}
        {page && <button className="secondary" onClick={() => setPage('')}>Volver sin guardar</button>}
      </div>
    </GameDialog>
  </>;
}
