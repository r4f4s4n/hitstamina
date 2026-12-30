import Icon from './Icon.jsx';
import QR from './QR.jsx';

export default function RoundCard({
  game,
  activeDeck,
  track,
  counts,
  link,
  qr,
  status,
  onToggleQR,
  onConsume,
  onCopy,
  onShare,
  onReveal,
  onEnd,
}) {
  return (
    <>
      <div className="round-meta">
        <div>
          <span className="eyebrow">
            RONDA {String(game.index + 1).padStart(2, '0')} /{' '}
            {String(game.order.length).padStart(2, '0')}
          </span>
          <h2>{activeDeck.name}</h2>
        </div>
        <div className="score-pill">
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
            <span className="answer-year">{track.year || '—'}</span>
            <small>
              {track.year
                ? track.yearStatus === 'editorial'
                  ? 'AÑO DE REFERENCIA'
                  : 'AÑO DE LA CANCIÓN'
                : 'AÑO NO VERIFICADO'}
            </small>
            <h1>{track.title}</h1>
            <p>{track.artist}</p>
            {track.album && <small>{track.album}</small>}
          </div>
        ) : (
          <div className="mystery">
            <div className="record" aria-hidden="true">
              <div className="record-ring" />
              <div className="record-center">?</div>
            </div>
            <div className="mystery-copy">
              <h1>¿La reconoces?</h1>
              <p>Sin pistas hasta que tú decidas.</p>
            </div>
          </div>
        )}
        <a
          className="qobuz-button"
          onClick={onConsume}
          href={link}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="play-marker" aria-hidden="true">
            ▶
          </span>
          <span>
            <strong>{track.url ? 'Abrir en Qobuz' : 'Preparar en modo DJ'}</strong>
            <small>
              {track.url ? 'Reproduce con tu cuenta' : 'Solo el DJ verá qué buscar en Qobuz'}
            </small>
          </span>
          <Icon name="arrow" />
        </a>
        <div className="utilities">
          <button onClick={onCopy} className="secondary">
            <Icon name="copy" /> Copiar
          </button>
          <button onClick={onToggleQR} aria-expanded={qr} className="secondary">
            <Icon name="qr" /> {qr ? 'Ocultar QR' : 'Código QR'}
          </button>
          <button onClick={onShare} className="secondary share-btn">
            Compartir <Icon name="arrow" size={18} />
          </button>
        </div>
        {qr && <QR url={link} host={!track.url} />}
        <p role="status" className="status">
          {status}
        </p>
      </section>
      {game.revealed ? (
        <div className="round-actions">
          <button className="primary large" onClick={() => onEnd('correct')}>
            <Icon name="check" /> ¡Acertada! · Siguiente
          </button>
          <button className="secondary large" onClick={() => onEnd('incorrect')}>
            <Icon name="close" /> Fallada · Siguiente
          </button>
        </div>
      ) : (
        <div className="round-actions">
          <button className="primary large" onClick={() => onReveal()}>
            <Icon name="eye" /> Revelar
          </button>
          <button className="secondary large" onClick={() => onEnd('skipped')}>
            <Icon name="next" /> Saltar pista
          </button>
        </div>
      )}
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
