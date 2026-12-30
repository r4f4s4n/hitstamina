import { useRef, useState } from 'react';
import ConfirmDialog from './ConfirmDialog.jsx';
import Icon from './Icon.jsx';
import QR from './QR.jsx';

export default function RoundCard({
  game,
  activeDeck,
  track,
  counts,
  link,
  blocked = false,
  onConsume,
  onReveal,
  onEnd,
  currentUsed,
  onFinish,
}) {
  // The parent keys this component by round. QR and async copy/share status
  // therefore cannot carry over to a different song when a round advances.
  const [qr, setQr] = useState(false);
  const [status, setStatus] = useState('');
  const finishDialog = useRef(null);
  function onToggleQR() {
    if (!qr && !onConsume()) return;
    setQr(!qr);
  }
  async function onCopy() {
    if (!onConsume()) return;
    try {
      await navigator.clipboard.writeText(link);
      setStatus('Enlace copiado.');
    } catch {
      setStatus('No se pudo copiar. Mantén pulsado el enlace de preparación o muestra el QR.');
    }
  }
  async function onShare() {
    if (!navigator.share) return onCopy();
    if (!onConsume()) return;
    try {
      await navigator.share({ title: 'HitsterBrainz · canción secreta', url: link });
      setStatus('Enlace compartido.');
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('No se pudo compartir. Puedes copiar el enlace.');
    }
  }
  return (
    <>
      <div className="round-meta">
        <div>
          <span className="eyebrow" id="round-context">
            RONDA {String(game.index + 1).padStart(2, '0')} /{' '}
            {String(game.order.length).padStart(2, '0')}
          </span>
          <h2>{activeDeck.name}</h2>
        </div>
        <div className="score-pill" id="score-context">
          <span>ACIERTOS</span>
          <strong>{counts.correct}</strong>
        </div>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Rondas completadas"
        aria-valuemin={0}
        aria-valuemax={game.order.length}
        aria-valuenow={game.index}
      >
        <span style={{ width: `${(game.index / game.order.length) * 100}%` }} />
      </div>
      <section className={`round-card ${game.revealed ? 'revealed' : ''}`}>
        <div className="card-label">
          <span className="live-dot" /> {game.revealed ? 'RESPUESTA' : 'CANCIÓN SECRETA'}
        </div>
        {game.revealed ? (
          <div className="answer">
            <span className="answer-year" id="answer-year">
              {track.year || '—'}
            </span>
            <small id="answer-year-label">
              {track.year
                ? track.yearStatus === 'editorial'
                  ? 'AÑO DE REFERENCIA'
                  : 'AÑO DE LA CANCIÓN'
                : 'AÑO NO VERIFICADO'}
            </small>
            <h1
              id="screen-heading"
              tabIndex={-1}
              aria-describedby="answer-artist answer-year-label answer-year"
            >
              {track.title}
            </h1>
            <p id="answer-artist">{track.artist}</p>
            {track.album && <small>{track.album}</small>}
          </div>
        ) : (
          <div className="mystery">
            <div className="record" aria-hidden="true">
              <div className="record-ring" />
              <div className="record-center">?</div>
            </div>
            <div className="mystery-copy">
              <h1 id="screen-heading" tabIndex={-1} aria-describedby="round-context score-context">
                ¿La reconoces?
              </h1>
              <p>Sin pistas hasta que tú decidas.</p>
            </div>
          </div>
        )}
        <a
          className="qobuz-button"
          onClick={(event) => {
            if (!onConsume()) event.preventDefault();
          }}
          onAuxClick={(event) => {
            if (event.button === 1 && !onConsume()) event.preventDefault();
          }}
          href={blocked ? undefined : link}
          aria-disabled={blocked}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="play-marker" aria-hidden="true">
            ▶
          </span>
          <span>
            <strong>{track.url ? 'Abrir en Qobuz' : 'Preparar en modo DJ'}</strong>
            <small>
              {track.url ? 'Reproduce con tu cuenta' : 'Abre la respuesta solo en el móvil del DJ'}
            </small>
          </span>
          <Icon name="arrow" />
        </a>
        <div className="utilities">
          <button onClick={onCopy} className="secondary" disabled={blocked}>
            <Icon name="copy" /> Copiar
          </button>
          <button
            onClick={onToggleQR}
            disabled={blocked}
            aria-expanded={qr && !blocked}
            aria-controls={qr && !blocked ? 'round-qr' : undefined}
            className="secondary"
          >
            <Icon name="qr" /> {qr ? 'Ocultar QR' : 'Código QR'}
          </button>
          <button onClick={onShare} className="secondary share-btn" disabled={blocked}>
            Compartir <Icon name="arrow" size={18} />
          </button>
        </div>
        {qr && !blocked && <QR key={link} url={link} host={!track.url} />}
        {!track.url && !game.revealed && !qr && (
          <p className="dj-privacy-hint">
            ¿Estás jugando? Muestra el QR al DJ sin abrir el enlace tú.
          </p>
        )}
        <p role="status" className="status">
          {status}
        </p>
      </section>
      {game.revealed ? (
        <div className="round-actions">
          <button className="primary large" disabled={blocked} onClick={() => onEnd('correct')}>
            <Icon name="check" /> ¡Acertada! · Siguiente
          </button>
          <button className="secondary large" disabled={blocked} onClick={() => onEnd('incorrect')}>
            <Icon name="close" /> Fallada · Siguiente
          </button>
        </div>
      ) : (
        <div className="round-actions">
          <button className="primary large" disabled={blocked} onClick={() => onReveal()}>
            <Icon name="eye" /> Revelar
          </button>
          <button className="secondary large" disabled={blocked} onClick={() => onEnd('skipped')}>
            <Icon name="next" /> Saltar pista
          </button>
        </div>
      )}
      <div className="finish-action">
        <button
          type="button"
          className="text-button"
          disabled={blocked}
          onClick={() => finishDialog.current?.showModal()}
        >
          Finalizar partida
        </button>
      </div>
      <ConfirmDialog
        dialogRef={finishDialog}
        title="¿Dar por terminada la partida?"
        confirmLabel="Finalizar partida"
        onConfirm={onFinish}
        cancelLabel="Seguir jugando"
      >
        <p>
          {game.index
            ? `Verás el resultado de ${game.index} ${game.index === 1 ? 'ronda terminada' : 'rondas terminadas'}. Las canciones que no has utilizado seguirán disponibles.`
            : 'Volverás al inicio. Aún no has terminado ninguna ronda.'}
        </p>
        {currentUsed || game.revealed ? (
          <p>
            La canción actual ya está utilizada y no volverá a salir, aunque no contará en la
            puntuación.
          </p>
        ) : (
          <p>La canción actual seguirá disponible porque todavía no la has utilizado.</p>
        )}
      </ConfirmDialog>
      <p className="hint centered round-help">
        El DJ debe controlar el reproductor sin enseñar el título a los jugadores.
      </p>
      <p className="subtle centered">
        Abrir, copiar, compartir, mostrar el QR, revelar o saltar consume la pista. No volverá a
        salir hasta reiniciar el historial de este mazo.
      </p>
    </>
  );
}
