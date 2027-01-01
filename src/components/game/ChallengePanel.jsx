import { useRef, useState } from 'react';
import { activePlayer, addChallenge } from '../../timeline.js';
import { teamLabel } from '../../teamNames.js';
import { gapLabel } from './timelineLabels.js';
import { challengeOptions } from './roundOptions.js';
import GameDialog from '../GameDialog.jsx';

export default function ChallengePanel({ match, deck, update, blocked }) {
  const { rivals, slots } = challengeOptions(match);
  const challengeDialog = useRef(null);
  const [who, setWho] = useState(''),
    [slot, setSlot] = useState('');
  const player = rivals.find((p) => p.id === who) || rivals[0];
  const position = slots.includes(Number(slot)) && slot !== '' ? Number(slot) : slots[0];
  return (
    <>
      <button className="secondary" aria-haspopup="dialog" disabled={blocked || (!rivals.length || !slots.length) && !match.challenges.length} onClick={() => challengeDialog.current?.showModal()}>
        Reto{match.challenges.length ? ` (${match.challenges.length})` : ''}
      </button>
      <GameDialog dialogRef={challengeDialog} title="Reto · 1 quesito">
      <p className="hint">Propón otro hueco en la línea temporal del equipo en turno.</p>
      {match.challenges.length > 0 && (
        <ul className="challenge-list">
          {match.challenges.map((c) => (
            <li key={c.playerId}>
              {teamLabel(match.players.find((p) => p.id === c.playerId).name)}:{' '}
              {gapLabel(deck, activePlayer(match).cards, c.slot)}
            </li>
          ))}
        </ul>
      )}
      {!!rivals.length && !!slots.length ? (
        <div className="challenge-form">
          <label>
            Equipo
            <select value={player?.id || ''} onChange={(e) => setWho(e.target.value)}>
              {rivals.map((p) => (
                <option key={p.id} value={p.id}>
                  {teamLabel(p.name)} ({p.tokens} {p.tokens === 1 ? 'quesito' : 'quesitos'})
                </option>
              ))}
            </select>
          </label>
          <label>
            Posición
            <select value={position} onChange={(e) => setSlot(e.target.value)}>
              {slots.map((i) => (
                <option key={i} value={i}>
                  {gapLabel(deck, activePlayer(match).cards, i)}
                </option>
              ))}
            </select>
          </label>
          <button
            className="secondary"
            disabled={blocked}
            onClick={() => { if (update((s) => addChallenge(s, player.id, position))) challengeDialog.current?.close(); }}
          >
            Reto · 1 quesito
          </button>
        </div>
      ) : (
        <p className="hint">No hay más retos disponibles.</p>
      )}
      </GameDialog>
    </>
  );
}
