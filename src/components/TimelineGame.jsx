import { useEffect, useRef, useState } from 'react';
import {
  deckFor,
  byId,
  activePlayer,
  lockSlot,
  undoSlot,
  markUsed,
  addChallenge,
  revealCard,
  resolveCard,
  nextTurn,
  skipCard,
  buyCard,
  endMatch,
  MODES,
  isWarmup, activeSongId, warmupEligible, revealWarmup, resolveWarmup, replaceWarmupCard,
} from '../timeline.js';
import { playerTheme } from '../playerColors.js';
import { teamLabel } from '../teamNames.js';
import ConfirmDialog from './ConfirmDialog.jsx';
import GameDialog from './GameDialog.jsx';
import Playback from './game/Playback.jsx';
import { PlayerStrip, TurnTeamName } from './game/Scoreboard.jsx';
import { KnownCard, SongTimeline, OtherTimelines } from './game/SongTimeline.jsx';
import { gapLabel } from './game/timelineLabels.js';

function ChallengePanel({ match, deck, update, blocked }) {
  const rivals = match.players.filter(
    (p) =>
      p.id !== activePlayer(match).id &&
      p.tokens > 0 &&
      !match.challenges.some((c) => c.playerId === p.id),
  );
  const slots = Array.from({ length: activePlayer(match).cards.length + 1 }, (_, i) => i).filter(
    (i) => i !== match.slot && !match.challenges.some((c) => c.slot === i),
  );
  const challengeDialog = useRef(null);
  const [who, setWho] = useState(''),
    [slot, setSlot] = useState('');
  const player = rivals.find((p) => p.id === who) || rivals[0];
  const position = slots.includes(Number(slot)) && slot !== '' ? Number(slot) : slots[0];
  return (
    <>
      <button className="secondary" aria-haspopup="dialog" disabled={blocked || (!rivals.length || !slots.length) && !match.challenges.length} onClick={() => challengeDialog.current?.showModal()}>
        Desafiar{match.challenges.length ? ` (${match.challenges.length})` : ''}
      </button>
      <GameDialog dialogRef={challengeDialog} title="Desafiar · 1 ficha">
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
                  {teamLabel(p.name)} ({p.tokens} fichas)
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
            Desafiar · 1 ficha
          </button>
        </div>
      ) : (
        <p className="hint">No hay más desafíos disponibles.</p>
      )}
      </GameDialog>
    </>
  );
}
function Knowledge({ match, track, update, blocked }) {
  const [answers, setAnswers] = useState({});
  const people = [
    activePlayer(match),
    ...match.challenges.map((c) => match.players.find((p) => p.id === c.playerId)),
  ].filter(
    (p) =>
      p.mode === 'pro' ||
      p.mode === 'expert' ||
      (p.id === activePlayer(match).id && p.mode === 'original' && match.tokens),
  );
  return (
    <section className="panel reveal-panel">
      <div className="game-answer">
        <div className="game-answer-year">
          <div className="answer-year">{track.year}</div>
          <small>{track.yearStatus === 'editorial' ? 'AÑO DE REFERENCIA' : 'AÑO DE LA CANCIÓN'}</small>
        </div>
        <div className="game-answer-copy">
          <span className="eyebrow">LA RESPUESTA</span>
          <h2 id="screen-heading" tabIndex={-1}>{track.title}</h2>
          <p>{track.artist}</p>
        </div>
      </div>
      {people.length > 0 && (
        <div className="knowledge">
          <p>Confirma los aciertos anteriores a la revelación.</p>
          {people.map((p) => (
            <fieldset key={p.id}>
              <legend>
                {teamLabel(p.name)} · {MODES[p.mode]}
              </legend>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={!!answers[p.id]?.identity}
                  onChange={(e) =>
                    setAnswers((a) => ({
                      ...a,
                      [p.id]: { ...a[p.id], identity: e.target.checked },
                    }))
                  }
                />{' '}
                Artista y título acertados
              </label>
              {p.mode === 'expert' && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={!!answers[p.id]?.year}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, [p.id]: { ...a[p.id], year: e.target.checked } }))
                    }
                  />{' '}
                  Año exacto acertado
                </label>
              )}
            </fieldset>
          ))}
        </div>
      )}
      <button
        className="primary large wide"
        disabled={blocked}
        onClick={() => update((s) => resolveCard(s, answers))}
      >
        Comprobar colocación
      </button>
    </section>
  );
}
function BuyCard({ match, update, blocked }) {
  const eligible = match.players.filter((p) => p.tokens >= 3);
  const [who, setWho] = useState('');
  const p = eligible.find((p) => p.id === who) || eligible[0];
  if (!p || match.coop || !match.pile.length) return null;
  return (
    <details className="buy-option">
      <summary>Canjear 3 fichas por una carta</summary>
      <label>
        Equipo
        <select value={p.id} onChange={(e) => setWho(e.target.value)}>
          {eligible.map((x) => (
            <option key={x.id} value={x.id}>
              {teamLabel(x.name)} ({x.tokens} fichas)
            </option>
          ))}
        </select>
      </label>
      <button
        className="secondary"
        disabled={blocked}
        onClick={() => {
          if (window.confirm(`¿Canjear 3 fichas de ${teamLabel(p.name)} por una carta?`))
            update((s) => buyCard(s, p.id));
        }}
      >
        Canjear
      </button>
    </details>
  );
}
function GameToolbar({ match, deck, update, blocked, onFinish }) {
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
          if (window.confirm('¿Gastar una ficha y sacar otra canción?')) update((s) => skipCard(s));
        }}>Saltar · 1 ficha</button>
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
        {placing && <BuyCard match={match} update={update} blocked={blocked} />}
        {unavailable && <button className="secondary wide" disabled={blocked} onClick={() => {
          if (window.confirm('¿La canción no está disponible? Se cambiará sin gastar fichas.')) {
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
          <><strong>Gana tu segunda ficha</strong><p>Acertad artista y título. Esta carta será vuestra en cualquier caso.</p></>
        )}
      </div>
    </section>
  );
}

function WarmupRound({ match, deck, update, blocked, finishControl }) {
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
        <div className="turn-chip"><strong>◆ {player.tokens}</strong><span>ficha</span></div>
      </div>
      <PlayerStrip match={match} />
      {!revealing && <Playback key={track.id} track={track} blocked={blocked} warmup onUse={() => update(markUsed)} />}
      <WarmupTimeline track={track} revealing={revealing} />
      {revealing ? (
        <div className="warmup-confirmations">
          <div className="warmup-actions">
            <button className="primary large wide" disabled={blocked} onClick={() => update((s) => resolveWarmup(s, true))}>
              ¡Sí! +1 ficha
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

export default function TimelineGame({ state, update, blocked, onLibrary, onSetup }) {
  const m = state.match,
    deck = deckFor(state),
    player = activePlayer(m),
    track = byId(deck, m.current);
  const dialog = useRef(null);
  const last = useRef('');
  useEffect(() => {
    const key = m.phase + ':' + m.round + ':' + m.turn + ':' + activeSongId(m);
    if (last.current && last.current !== key) document.getElementById('screen-heading')?.focus({ preventScroll: true });
    last.current = key;
  }, [m.phase, m.round, m.turn, m.current, activeSongId(m)]);
  const finishControl = (
    <>
      <GameToolbar match={m} deck={deck} update={update} blocked={blocked} onFinish={() => dialog.current?.showModal()} />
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
  if (isWarmup(m)) return <WarmupRound match={m} deck={deck} update={update} blocked={blocked} finishControl={finishControl} />;
  if (m.phase === 'finished') {
    const winner = m.players.find((p) => p.id === m.winner);
    return (
      <main className="shell timeline-shell" id="main-content" tabIndex={-1} style={playerTheme(winner?.color || player.color, m.turn)}>
        <section className="panel match-finished">
          <span className="eyebrow">FIN DE PARTIDA</span>
          <h1 id="screen-heading" tabIndex={-1}>
            {winner
              ? `¡${teamLabel(winner.name)} gana!`
              : m.reason === 'tokens'
                ? 'Os habéis quedado sin fichas'
                : m.reason === 'exhausted'
                  ? 'Mazo agotado'
                  : 'Partida finalizada'}
          </h1>
          <p>
            {winner
              ? `${winner.cards.length} canciones en su línea temporal.`
              : 'Las canciones utilizadas quedan guardadas.'}
          </p>
          <PlayerStrip match={m} />
          <button className="primary large wide" disabled={blocked} onClick={onSetup}>
            Nueva partida
          </button>
          <button className="secondary large wide" onClick={onLibrary}>
            Mis mazos
          </button>
        </section>
      </main>
    );
  }
  return (
    <main className={'shell timeline-shell phase-' + m.phase} id="main-content" tabIndex={-1} style={playerTheme(player.color, m.turn)}>
      <div className="match-heading">
        <div>
          <span className="eyebrow">
            {deck.name} · TURNO {m.round}
          </span>
          <h1 id={m.phase === 'reveal' ? undefined : 'screen-heading'} tabIndex={-1}>
            <TurnTeamName name={player.name} />
          </h1>
          <p>
            {MODES[player.mode]} · objetivo {m.goal} cartas
          </p>
        </div>
        <div className="turn-chip">
          <strong>
            {player.cards.length}/{m.goal}
          </strong>
          <span>◆ {player.tokens}</span>
        </div>
      </div>
      <PlayerStrip match={m} />
      {m.phase !== 'result' && m.phase !== 'reveal' && (
        <Playback
          key={m.round + ':' + m.current}
          track={track}
          blocked={blocked}
          onUse={() => update(markUsed)}
        />
      )}
      <section className="timeline-panel">
        <div className="timeline-title">
          <h2>Tu línea temporal</h2>
          <small>
            {m.phase === 'place'
              ? 'Toca el hueco correcto'
              : m.phase === 'challenge'
                ? 'Posición elegida'
                : 'Cartas ganadas'}
          </small>
        </div>
        <SongTimeline
          deck={deck}
          player={player}
          match={m}
          blocked={blocked}
          onPlace={(slot) => update((s) => lockSlot(s, slot))}
        />
      </section>
      {m.phase === 'challenge' && (
        <>
          <p className="hint challenge-hint">
            {player.mode === 'pro' || player.mode === 'expert'
              ? 'Decid artista y título' + (player.mode === 'expert' ? ' y año exacto' : '') + ' antes de revelar.'
              : m.tokens && !m.coop ? 'Artista y título acertados: +1 ficha.' : ''}
          </p>
          <div className="round-actions">
            <button className="primary" disabled={blocked} onClick={() => update(revealCard)}>Revelar carta</button>
            <button className="secondary" disabled={blocked || m.challenges.length > 0} onClick={() => update(undoSlot)}>Cambiar posición</button>
            {!m.coop && (m.challenges.length > 0 || m.players.some((p) => p.id !== player.id && p.tokens > 0)) && (
              <ChallengePanel match={m} deck={deck} update={update} blocked={blocked} />
            )}
          </div>
        </>
      )}
      {m.phase === 'reveal' && (
        <Knowledge key={m.round} match={m} track={track} update={update} blocked={blocked} />
      )}
      {m.phase === 'result' && (
        <section className="panel match-result">
          <span className="eyebrow">RESULTADO</span>
          <h2>
            {m.result.wonBy
              ? `¡Carta para ${teamLabel(m.players.find((p) => p.id === m.result.wonBy).name)}!`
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
