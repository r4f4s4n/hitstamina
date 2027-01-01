import Quesito from './Quesito.jsx';
import { useEffect, useRef } from 'react';
import { visibleCardCount } from '../../timeline.js';
import { playerTheme } from '../../playerColors.js';
import { teamLabel, teamShortLabel } from '../../teamNames.js';

// Keep the actual team name together when the heading wraps. Long names
// still wrap inside the group if the phone is genuinely too narrow.
export function TurnTeamName({ name }) {
  const full = teamLabel(name);
  if (full === 'Equipo') return <>{full}<span className="accent">.</span></>;
  return <><span className="turn-team-prefix">Equipo</span>{' '}<span className="turn-team-name">{teamShortLabel(name)}<span className="accent">.</span></span></>;
}

export function PlayerStrip({ match }) {
  const strip = useRef(null);
  useEffect(() => {
    const row = strip.current;
    const active = row?.querySelector('.active');
    if (!active) return;
    if (active.offsetLeft < row.scrollLeft) row.scrollLeft = active.offsetLeft;
    else if (active.offsetLeft + active.offsetWidth > row.scrollLeft + row.clientWidth)
      row.scrollLeft = active.offsetLeft + active.offsetWidth - row.clientWidth;
  }, [match.turn]);
  return (
    <div ref={strip} className="player-strip" aria-label="Marcador">
      {match.players.map((p, i) => (
        <div
          key={p.id}
          className={'player-score ' + (match.turn === i ? 'active' : '')}
          style={playerTheme(p.color, i)}
        >
          <span className="player-name" title={teamShortLabel(p.name)}>
            {teamShortLabel(p.name)}
            {match.turn === i && match.phase !== 'finished' && <small> · turno</small>}
          </span>
          <strong>
            {visibleCardCount(match, p, i)}
            <small>/{match.goal}</small>
          </strong>
          <span className="player-tokens"><Quesito /> {p.tokens} {p.tokens === 1 ? 'quesito' : 'quesitos'}</span>
          <div
            className="player-progress"
            role="progressbar"
            aria-label={`Cartas de ${teamLabel(p.name)}`}
            aria-valuemin={0}
            aria-valuemax={match.goal}
            aria-valuenow={visibleCardCount(match, p, i)}
          >
            <span style={{ width: (100 * visibleCardCount(match, p, i)) / match.goal + '%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
