import { SendRecords } from './ArchiveTransfer.jsx';
import { FinishMembers } from './Members.jsx';
import { namesOf } from '../matchArchive.js';
import { ShareHistory } from './ShareHistory.jsx';
import Quesito from './game/Quesito.jsx';
import Corrections from './game/Corrections.jsx';
import { useEffect, useRef } from 'react';
import {
  deckFor, byId, activePlayer, lockSlot, undoSlot, markUsed, revealCard,
  nextTurn, endMatch, MODES, isWarmup, activeSongId,
} from '../timeline.js';
import { playerTheme } from '../playerColors.js';
import { teamLabel } from '../teamNames.js';
import ConfirmDialog from './ConfirmDialog.jsx';
import Playback from './game/Playback.jsx';
import { PlayerStrip, TurnTeamName } from './game/Scoreboard.jsx';
import { SongTimeline } from './game/SongTimeline.jsx';
import ChallengePanel from './game/ChallengePanel.jsx';
import Knowledge from './game/Knowledge.jsx';
import GameToolbar from './game/GameToolbar.jsx';
import WarmupRound from './game/WarmupRound.jsx';

export default function TimelineGame({ state, update, blocked, onLibrary, onSetup, onArchive }) {
  const match = state.match,
    deck = deckFor(state),
    player = activePlayer(match),
    track = byId(deck, match.current);
  const dialog = useRef(null);
  const last = useRef('');
  useEffect(() => {
    const key = match.phase + ':' + match.round + ':' + match.turn + ':' + activeSongId(match);
    if (last.current && last.current !== key) document.getElementById('screen-heading')?.focus({ preventScroll: true });
    last.current = key;
  }, [match.phase, match.round, match.turn, match.current, activeSongId(match)]);
  const finishControl = (
    <>
      <GameToolbar match={match} deck={deck} update={update} blocked={blocked} onFinish={() => dialog.current?.showModal()} />
      <ConfirmDialog
        dialogRef={dialog}
        title="¿Dar por terminada la partida?"
        cancelLabel="Seguir jugando"
        confirmLabel="Finalizar partida"
        onConfirm={() => update(endMatch)}
      >
        <p>Se conservarán las canciones utilizadas. Las restantes seguirán disponibles.</p>
      </ConfirmDialog>
    </>
  );
  if (isWarmup(match)) return <WarmupRound match={match} deck={deck} update={update} blocked={blocked} finishControl={finishControl} />;
  if (match.phase === 'finished') {
    const winner = match.players.find((p) => p.id === match.winner);
    return (
      <main className="shell timeline-shell" id="main-content" tabIndex={-1} style={playerTheme(winner?.color || player.color, match.turn)}>
        <section className="panel match-finished">
          <span className="eyebrow">FIN DE PARTIDA</span>
          <h1 id="screen-heading" tabIndex={-1}>
            {winner
              ? `¡${teamLabel(winner.name)} gana!`
              : match.reason === 'tokens'
                ? 'Os habéis quedado sin quesitos'
                : match.reason === 'exhausted'
                  ? 'Mazo agotado'
                  : 'Partida finalizada'}
          </h1>
          <p>
            {winner
              ? `${winner.cards.length} canciones en su línea temporal.`
              : 'Las canciones utilizadas quedan guardadas.'}
          </p>
          <PlayerStrip match={match} />
          {match.players.map(p=>namesOf(p).length ? <p className="roster-note" key={p.id}>{p.name} · {namesOf(p).join(', ')}</p> : null)}
          {match.archiveId && <FinishMembers {...{state,update,blocked}} />}
          {match.archiveId && <SendRecords records={state.archive.filter(r=>r.id===match.archiveId)} blocked={blocked}/>}
          <ShareHistory state={state} blocked={blocked} />
          <Corrections {...{ match, deck, update, blocked }} />
          <button className="primary large wide" disabled={blocked} onClick={onSetup}>
            Nueva partida
          </button>
          <button className="secondary wide" onClick={onArchive}>Histórico</button>
          <button className="secondary large wide" onClick={onLibrary}>
            Mis mazos
          </button>
        </section>
      </main>
    );
  }
  return (
    <main className={'shell timeline-shell phase-' + match.phase} id="main-content" tabIndex={-1} style={playerTheme(player.color, match.turn)}>
      <div className="match-heading">
        <div>
          <span className="eyebrow">
            {deck.name} · TURNO {match.round}
          </span>
          <h1 id={match.phase === 'reveal' ? undefined : 'screen-heading'} tabIndex={-1}>
            <TurnTeamName name={player.name} />
          </h1>
          <p>
            {MODES[player.mode]} · objetivo {match.goal} cartas
          </p>
        </div>
        <div className="turn-chip">
          <strong>
            {player.cards.length}/{match.goal}
          </strong>
          <span aria-label={player.tokens + (player.tokens === 1 ? ' quesito' : ' quesitos')} role="img"><Quesito /> {player.tokens}</span>
        </div>
      </div>
      <PlayerStrip match={match} />
      {match.phase !== 'result' && match.phase !== 'reveal' && (
        <Playback
          key={match.round + ':' + match.current}
          track={track}
          blocked={blocked}
          onUse={() => update(markUsed)}
        />
      )}
      <section className="timeline-panel">
        <div className="timeline-title">
          <h2>Tu línea temporal</h2>
          <small>
            {match.phase === 'place'
              ? 'Toca el hueco correcto'
              : match.phase === 'challenge'
                ? 'Posición elegida'
                : 'Cartas ganadas'}
          </small>
        </div>
        <SongTimeline
          deck={deck}
          player={player}
          match={match}
          blocked={blocked}
          onPlace={(slot) => update((s) => lockSlot(s, slot))}
        />
      </section>
      {match.phase === 'challenge' && (
        <>
          <p className="hint challenge-hint">
            {player.mode === 'pro' || player.mode === 'expert'
              ? 'Decid artista y título' + (player.mode === 'expert' ? ' y año exacto' : '') + ' antes de revelar.'
              : match.tokens && !match.coop ? 'Artista y título acertados: +1 quesito.' : ''}
          </p>
          <div className="round-actions">
            <button className="primary" disabled={blocked} onClick={() => update(revealCard)}>Revelar carta</button>
            <button className="secondary" disabled={blocked || match.challenges.length > 0} onClick={() => update(undoSlot)}>Cambiar posición</button>
            {!match.coop && (match.challenges.length > 0 || match.players.some((p) => p.id !== player.id && p.tokens > 0)) && (
              <ChallengePanel match={match} deck={deck} update={update} blocked={blocked} />
            )}
          </div>
        </>
      )}
      {match.phase === 'reveal' && (
        <Knowledge key={match.round} match={match} track={track} update={update} blocked={blocked} />
      )}
      {match.phase === 'result' && (
        <section className="panel match-result">
          <span className="eyebrow">RESULTADO</span>
          <h2>
            {match.result.wonBy
              ? `¡Carta para ${teamLabel(match.players.find((p) => p.id === match.result.wonBy).name)}!`
              : 'Carta descartada'}
          </h2>
          <strong>
            {track.year} · {track.title}
          </strong>
          <p>{track.artist}</p>
          <button
            className="primary large wide"
            disabled={blocked}
            onClick={() => update(nextTurn)}
          >
            Siguiente turno
          </button>
        </section>
      )}
      {finishControl}
    </main>
  );
}
