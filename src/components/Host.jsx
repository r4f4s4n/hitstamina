import { useState } from 'react';

export default function Host({ track }) {
  const [status, setStatus] = useState('');
  if (!track)
    return (
      <main className="shell">
        <section className="panel">
          <h1>Canción no disponible</h1>
          <a href={window.location.pathname}>Volver al juego</a>
        </section>
      </main>
    );
  const query = track.artist + ' ' + track.title;
  async function copyQuery() {
    try {
      await navigator.clipboard.writeText(query);
      setStatus('Búsqueda copiada. Pégala en el buscador de Qobuz.');
    } catch {
      setStatus('Copia manualmente el texto del recuadro.');
    }
  }
  return (
    <main className="shell">
      <section className="panel">
        <span className="eyebrow">SOLO PARA QUIEN PONE LA MÚSICA</span>
        <h1>{track.title}</h1>
        <p>{track.artist}</p>
        <p>
          El enlace directo de esta grabación está pendiente. Busca la pista en tu aplicación
          oficial de Qobuz. No enseñes esta pantalla al resto de jugadores.
        </p>
        <label>
          Texto de búsqueda
          <input readOnly value={query} onFocus={(e) => e.target.select()} />
        </label>
        <div className="row wrap">
          <button className="primary" onClick={copyQuery}>
            Copiar búsqueda
          </button>
          <a
            className="secondary"
            target="_blank"
            rel="noopener noreferrer"
            href="https://play.qobuz.com/"
          >
            Abrir Qobuz
          </a>
        </div>
        <p role="status">{status}</p>
        <a
          className="text-button"
          href={track.musicbrainzUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Consultar MusicBrainz
        </a>
      </section>
    </main>
  );
}
