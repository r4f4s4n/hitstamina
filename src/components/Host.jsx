import { useRef, useState } from 'react';
import Icon from './Icon.jsx';
import DisplayToggle from './DisplayToggle.jsx';

export default function Host({ track, largeText, onToggleText }) {
  const [status, setStatus] = useState('');
  const queryField = useRef(null);
  const back = window.location.pathname;
  if (!track)
    return (
      <div className={`app host-app${largeText ? ' reading-mode' : ''}`}>
        <main className="shell host-shell">
          <section className="panel host-panel">
            <span className="eyebrow">MODO DJ</span>
            <h1>Canción no disponible</h1>
            <p>El enlace no corresponde a una canción de esta versión de HitsterBrainz.</p>
            <a className="secondary" href={back}>
              <Icon name="back" /> Volver al juego
            </a>
          </section>
        </main>
      </div>
    );
  const query = track.artist + ' ' + track.title;
  async function copyQuery() {
    try {
      await navigator.clipboard.writeText(query);
      setStatus('Búsqueda copiada. Pégala en el buscador de Qobuz.');
    } catch {
      queryField.current?.focus();
      queryField.current?.select();
      setStatus('El texto está seleccionado. Cópialo manualmente.');
    }
  }
  return (
    <div className={`app host-app${largeText ? ' reading-mode' : ''}`}>
      <header className="host-header">
        <span className="host-brand">
          <img src={import.meta.env.BASE_URL + 'favicon.svg'} alt="" /> hitsterbrainz
          <span className="accent">.</span>
        </span>
        <div className="host-controls">
          <DisplayToggle largeText={largeText} onToggle={onToggleText} />
          <span className="host-pill">MODO DJ</span>
        </div>
      </header>
      <main className="shell host-shell">
        <div className="host-warning">
          <Icon name="eye" size={22} />
          <div>
            <strong>Solo para quien pone la música</strong>
            <small>Oculta esta pantalla a los jugadores.</small>
          </div>
        </div>
        <section className="panel host-panel">
          <span className="eyebrow">CANCIÓN QUE DEBES PREPARAR</span>
          <div className="host-track">
            <h1>{track.title}</h1>
            <p>{track.artist}</p>
          </div>
          <div className="host-step">
            <span className="host-step-number">1</span>
            <div>
              <h2>Copia la búsqueda</h2>
              <p>Busca exactamente esta canción y este artista.</p>
            </div>
            <div className="host-step-content">
              <label htmlFor="host-query">Texto de búsqueda</label>
              <textarea
                ref={queryField}
                id="host-query"
                readOnly
                rows={2}
                value={query}
                onFocus={(event) => event.target.select()}
              />
              <button className="primary large" onClick={copyQuery}>
                <Icon name="copy" /> Copiar búsqueda
              </button>
              <p role="status" className="host-status">
                {status}
              </p>
            </div>
          </div>
          <div className="host-step">
            <span className="host-step-number">2</span>
            <div>
              <h2>Reproduce en Qobuz</h2>
              <p>
                Abre la app oficial en tu móvil, pega la búsqueda y elige la versión correcta. Si
                prefieres el navegador:
              </p>
            </div>
            <div className="host-step-content">
              <a
                className="secondary large"
                target="_blank"
                rel="noopener noreferrer"
                href="https://play.qobuz.com/"
              >
                Abrir Qobuz web <Icon name="arrow" />
              </a>
            </div>
          </div>
          <div className="host-step host-last-step">
            <span className="host-step-number">3</span>
            <div>
              <h2>¡Que empiece el juego!</h2>
              <p>
                Deja que escuchen la canción. Revelad la respuesta en la pantalla de la partida, no
                en esta.
              </p>
            </div>
          </div>
          <p className="hint host-note">
            El enlace directo de esta grabación está pendiente. No se reproduce música dentro de
            HitsterBrainz.
          </p>
          <div className="host-links">
            {track.musicbrainzUrl && (
              <a
                className="text-button"
                href={track.musicbrainzUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Consultar MusicBrainz <Icon name="arrow" size={17} />
              </a>
            )}
            <a className="text-button" href={back}>
              <Icon name="back" size={18} /> Volver al juego
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}
