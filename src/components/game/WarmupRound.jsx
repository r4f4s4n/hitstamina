import Quesito from './Quesito.jsx';
import {
  activePlayer, byId, activeSongId, markUsed, warmupEligible, revealWarmup, resolveWarmup,
} from '../../timeline.js';
import { playerTheme } from '../../playerColors.js';
import Playback from './Playback.jsx';
import { PlayerStrip, TurnTeamName } from './Scoreboard.jsx';
import { KnownCard } from './SongTimeline.jsx';

// The seed is reserved in state but must never expose its metadata before
// revealing. Show its place in the team's line without any placement slots.
function WarmupTimeline({ track, revealing }) {
  return (
    <section className="timeline-panel warmup-timeline" aria-label="Tu línea temporal">
      <div className="timeline-title">
        <h2>Tu línea temporal</h2>
        <small>Primera carta</small>
      </div>
      <div className="opening-track">
        {revealing ? <KnownCard track={track} opening /> : (
          <article className="time-card opening-card-back" aria-label="Carta 0 boca abajo">
            <span className="opening-card-label">CARTA 0</span>
            <strong className="opening-card-question" aria-hidden="true">?</strong>
            <small>Tu primera carta</small>
          </article>
        )}
      </div>
      <div className="opening-caption">
        {revealing ? (
          <><strong>¿Habéis acertado artista y título antes de revelar?</strong><p>La carta se añade a vuestra línea en ambos casos.</p></>
        ) : (
          <><strong>Gana tu segundo quesito</strong><p>Acertad artista y título. Esta carta será vuestra en cualquier caso.</p></>
        )}
      </div>
    </section>
  );
}

export default function WarmupRound({ match, deck, update, blocked, finishControl }) {
  const player = activePlayer(match);
  const track = byId(deck, activeSongId(match));
  const eligible = match.players.filter((p) => warmupEligible(match, p));
  const position = eligible.indexOf(player) + 1;
  const revealing = match.phase === 'warmupReveal';
  return (
    <main className="shell timeline-shell warmup-shell" id="main-content" tabIndex={-1} style={playerTheme(player.color, match.turn)}>
      <div className="match-heading">
        <div>
          <span className="eyebrow">{deck.name} · CARTA 0 · {position}/{eligible.length}</span>
          <h1 id={revealing ? undefined : 'screen-heading'} tabIndex={-1}><TurnTeamName name={player.name} /></h1>
          <p>Ronda de calentamiento · Original</p>
        </div>
        <div className="turn-chip"><strong><Quesito /> {player.tokens}</strong><span>quesito</span></div>
      </div>
      <PlayerStrip match={match} />
      {!revealing && <Playback key={track.id} track={track} blocked={blocked} warmup onUse={() => update(markUsed)} />}
      <WarmupTimeline track={track} revealing={revealing} />
      {revealing ? (
        <div className="warmup-confirmations">
          <div className="warmup-actions">
            <button className="primary large wide" disabled={blocked} onClick={() => update((s) => resolveWarmup(s, true))}>
              ¡Sí! +1 quesito
            </button>
            <button className="secondary large wide" disabled={blocked} onClick={() => update((s) => resolveWarmup(s, false))}>
              No, solo la carta
            </button>
          </div>
          {finishControl}
        </div>
      ) : (
        <div className="warmup-controls">
          <button className="primary large wide" disabled={blocked} onClick={() => update(revealWarmup)}>
            Revelar carta 0
          </button>
          {finishControl}
        </div>
      )}
    </main>
  );
}
