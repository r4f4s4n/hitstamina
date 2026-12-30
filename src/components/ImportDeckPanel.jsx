import { useRef, useState } from 'react';
import { importTracks, csvTemplate } from '../game.js';
import { MAX_DECK_NAME } from '../decks.js';
import { downloadFile, createDeckId } from '../browser.js';

export default function ImportDeckPanel({ onCreate }) {
  const [name, setName] = useState('');
  const [input, setInput] = useState('');
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef();
  const clearAlerts = () => {
    setMessage('');
    setError('');
  };
  function importPreview(raw = input) {
    clearAlerts();
    try {
      setPreview(importTracks(raw));
      if (!name.trim() && raw.trim().startsWith('{')) {
        try {
          const data = JSON.parse(raw);
          if (typeof data.name === 'string') setName(data.name.slice(0, MAX_DECK_NAME));
        } catch {}
      }
    } catch (e) {
      setPreview(null);
      setError(e.message);
    }
  }
  function saveImported() {
    if (!preview) return;
    clearAlerts();
    try {
      const id = createDeckId();
      if (!onCreate(id, name.trim() || 'Mi mazo Qobuz', preview.tracks)) return;
      setMessage(`Mazo creado con ${preview.tracks.length} canciones.`);
      setPreview(null);
      setInput('');
      setName('');
    } catch (e) {
      setError(e.message);
    }
  }
  async function loadFile(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    clearAlerts();
    setPreview(null);
    if (f.size > 2_000_000) {
      setError('El archivo supera 2 MB.');
      return;
    }
    try {
      const text = await f.text();
      setInput(text);
      importPreview(text);
    } catch {
      setError('No se pudo leer el archivo.');
    }
  }
  return (
    <section className="panel" id="import-deck" tabIndex={-1}>
      <span className="eyebrow">IMPORTAR</span>
      <h2>Tus playlists, sin API</h2>
      <p>
        Sube o pega un CSV o JSON con título, artista, año y enlaces de pista Qobuz. Acepta
        exportaciones de Soundiiz que incluyan URL o identificador de pista y plataforma Qobuz. El
        año puede estar vacío. También admite JSON de grabaciones de MusicBrainz con sus relaciones
        URL; solo se conservan las que tienen un enlace directo de streaming de Qobuz.
      </p>
      <label>
        Nombre del nuevo mazo
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ej. Hits de los 90"
          maxLength={MAX_DECK_NAME}
        />
      </label>
      <label>
        Lista de canciones
        <textarea
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setPreview(null);
          }}
          placeholder="title,artist,year,url"
          rows={5}
        />
      </label>
      <div className="row wrap">
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.json,.txt,text/csv,application/json"
          onChange={loadFile}
          hidden
        />
        <button className="secondary" onClick={() => fileRef.current.click()}>
          Elegir archivo
        </button>
        <button className="primary" onClick={() => importPreview()}>
          Validar lista
        </button>
        <button
          className="text-button"
          onClick={() =>
            downloadFile('hitsterbrainz-plantilla.csv', csvTemplate, 'text/csv;charset=utf-8')
          }
        >
          Plantilla CSV
        </button>
      </div>
      {preview && (
        <div className="preview">
          <strong>{preview.tracks.length} pistas válidas</strong>
          {preview.errors.length > 0 && (
            <>
              <p>{preview.errors.length} filas no válidas o repetidas; no se incluirán.</p>
              <ul>
                {preview.errors.slice(0, 8).map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
              {preview.errors.length > 8 && <p>Y {preview.errors.length - 8} más.</p>}
            </>
          )}
          <button className="primary" onClick={saveImported}>
            Crear mazo
          </button>
        </div>
      )}
      <div role="status" className={error ? 'alert error' : message ? 'alert' : ''}>
        {error || message}
      </div>
      <p className="hint">
        Los enlaces de playlists completas aún no se pueden importar automáticamente: estamos
        esperando autorización de Qobuz. No pedimos tus claves.
      </p>
    </section>
  );
}
