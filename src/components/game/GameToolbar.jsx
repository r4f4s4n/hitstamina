import Corrections from './Corrections.jsx';
import { useRef, useState } from 'react';
import { activePlayer, buyCard, isWarmup, replaceWarmupCard, skipCard } from '../../timeline.js';
import { teamLabel } from '../../teamNames.js';
import GameDialog from '../GameDialog.jsx';
import { SongTimeline, OtherTimelines } from './SongTimeline.jsx';

function BuyCard({ match, update, blocked }) {
  const eligible = match.players.filter((p) => p.tokens >= 3);
  const [who, setWho] = useState('');
  const p = eligible.find((p) => p.id === who) || eligible[0];
  if (!p || match.coop || !match.pile.length) return null;
  return (
    <details className="buy-option">
      <summary>Canjear 3 quesitos por una carta</summary>
      <label>
        Equipo
        <select value={p.id} onChange={(e) => setWho(e.target.value)}>
          {eligible.map((x) => (
            <option key={x.id} value={x.id}>
              {teamLabel(x.name)} ({x.tokens} quesitos)
            </option>
          ))}
        </select>
      </label>
      <button
        className="secondary"
        disabled={blocked}
        onClick={() => {
          if (window.confirm(`¿Canjear 3 quesitos de ${teamLabel(p.name)} por una carta?`))
            update((s) => buyCard(s, p.id));
        }}
      >
        Canjear
      </button>
    </details>
  );
}
export default function GameToolbar({ match, deck, update, blocked, onFinish }) {
  const options = useRef(null);
  const rivals = useRef(null);
  const ownTimeline = useRef(null);
  const player = activePlayer(match);
  const warmup = isWarmup(match);
  const placing = match.phase === 'place';
  const unavailable = placing || (match.phase === 'warmup' && match.pile.length > 0);
  return (
    <div className="game-toolbar" aria-label="Acciones de partida">
      {placing && !match.coop && player.tokens > 0 && (
        <button className="secondary" disabled={blocked} onClick={() => {
          if (window.confirm('¿Gastar un quesito y sacar otra canción?')) update((s) => skipCard(s));
        }}>Saltar · 1 quesito</button>
      )}
      {['reveal', 'result'].includes(match.phase) && (
        <button className="secondary reveal-timeline" aria-haspopup="dialog" onClick={() => ownTimeline.current?.showModal()}>Tu línea</button>
      )}
      {!warmup && !match.coop && (
        <button className="secondary" aria-haspopup="dialog" onClick={() => rivals.current?.showModal()}>Otras líneas</button>
      )}
      <button className="secondary" aria-haspopup="dialog" onClick={() => options.current?.showModal()}>Opciones</button>
      <GameDialog dialogRef={ownTimeline} title="Tu línea temporal">
        {['reveal', 'result'].includes(match.phase) && <SongTimeline deck={deck} player={player} match={match} blocked={blocked} />}
      </GameDialog>
      <GameDialog dialogRef={rivals} title="Otras líneas temporales">
        {!warmup && <OtherTimelines match={match} deck={deck} />}
      </GameDialog>
      <GameDialog dialogRef={options} title="Opciones de partida">
        <Corrections {...{ match, deck, update, blocked, options }} />
        {placing && <BuyCard match={match} update={update} blocked={blocked} />}
        {unavailable && <button className="secondary wide" disabled={blocked} onClick={() => {
          if (window.confirm('¿La canción no está disponible? Se cambiará sin gastar quesitos.')) {
            if (update(warmup ? replaceWarmupCard : (s) => skipCard(s, true))) options.current?.close();
          }
        }}>Pista no disponible</button>}
        <button className="secondary danger wide" disabled={blocked} onClick={() => {
          options.current?.close();
          onFinish();
        }}>Finalizar partida</button>
      </GameDialog>
    </div>
  );
}
