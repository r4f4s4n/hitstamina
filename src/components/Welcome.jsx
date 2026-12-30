import RoundLength from './RoundLength.jsx';
import Icon from './Icon.jsx';
import { deckProgress } from '../game.js';

export default function Welcome({
  state,
  selected,
  roundLength,
  setRoundLength,
  onStart,
  onLibrary,
  installed,
  installPrompt,
  installApp,
}) {
  const progress = deckProgress(state, selected);
  return (
    <>
      <section className="welcome welcome-layout">
        <div className="welcome-copy">
          <span className="eyebrow">
            <span className="live-dot" /> EL JUEGO DE TU MÚSICA
          </span>
          <h1 id="screen-heading" tabIndex={-1}>
            ¿De qué año es esa <em>canción?</em>
          </h1>
          <p>
            Recorre las canciones de tu vida: escucha, adivina el título, el artista y el año, y
            descubre si has acertado.
          </p>
          <div className="welcome-detail">
            <span className="provider-dot" /> Reproducción externa con Qobuz · Sin repetir canciones
          </div>
        </div>
        <section className="deck-preview" aria-label="Mazo seleccionado">
          <div className="deck-preview-top">
            <span className="eyebrow">LISTO PARA JUGAR</span>
            <div className="deck-preview-icon" aria-hidden="true">
              <div className="record">
                <div className="record-ring" />
                <div className="record-center">♪</div>
              </div>
            </div>
          </div>
          <h2>{selected.name}</h2>
          <div className="deck-preview-count">
            <strong>{progress.remaining}</strong>
            <span>
              de {selected.tracks.length}
              <br />
              canciones pendientes
            </span>
          </div>
          <div
            className="deck-preview-bar"
            role="progressbar"
            aria-label="Canciones utilizadas"
            aria-valuemin={0}
            aria-valuemax={selected.tracks.length || 1}
            aria-valuenow={progress.used}
          >
            <span
              style={{
                width: `${selected.tracks.length ? (progress.used / selected.tracks.length) * 100 : 0}%`,
              }}
            />
          </div>
          {!progress.remaining && (
            <p className="hint">
              {selected.tracks.length
                ? 'Mazo agotado. Reinicia su historial en Mis mazos.'
                : 'Añade canciones a este mazo desde Mis mazos.'}
            </p>
          )}
          <RoundLength
            value={roundLength}
            onChange={setRoundLength}
            remaining={progress.remaining}
          />
          <div className="welcome-actions">
            <button
              className="primary large"
              onClick={() => onStart(selected)}
              disabled={!progress.remaining}
            >
              Empezar partida <Icon name="next" />
            </button>
            <button className="secondary large" onClick={() => onLibrary()}>
              Cambiar de mazo
            </button>
          </div>
          {!installed && installPrompt && (
            <button className="text-button install-link" onClick={installApp}>
              Instalar app en este dispositivo
            </button>
          )}
        </section>
      </section>
      <section className="how-to" aria-label="Cómo jugar">
        <h2>¿Cómo se juega?</h2>
        <div className="info-band">
          <div>
            <span className="step-icon">
              <Icon name="qr" />
            </span>
            <strong>1. Prepara</strong>
            <span>El DJ abre el enlace o escanea el QR.</span>
          </div>
          <div>
            <span className="step-icon">
              <Icon name="next" />
            </span>
            <strong>2. Escucha</strong>
            <span>Reproduce la canción en Qobuz y adivina.</span>
          </div>
          <div>
            <span className="step-icon">
              <Icon name="eye" />
            </span>
            <strong>3. Revela</strong>
            <span>Descubre la respuesta y suma un acierto.</span>
          </div>
        </div>
      </section>
    </>
  );
}
