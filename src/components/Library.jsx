import { useMemo, useRef, useState } from 'react';
import BackupPanel from './BackupPanel.jsx';
import TrackBrowser from './TrackBrowser.jsx';
import RoundLength from './RoundLength.jsx';
import Icon from './Icon.jsx';
import {
  deckProgress,
  usedTracks,
  normalizeTrack,
  importTracks,
  csvTemplate,
  resetDeckHistory,
  isBuiltInDeck,
} from '../game.js';
import { downloadFile, createDeckId } from '../browser.js';

const emptyForm = { title: '', artist: '', year: '', url: '' };

export default function Library({ state, update, onBack, onStart, roundLength, setRoundLength }) {
  const deck = state.decks.find((d) => d.id === state.selectedId) || state.decks[0];
  const progress = deckProgress(state, deck);
  const playedIds = useMemo(() => new Set(usedTracks(state, deck.id)), [state.history, deck.id]);
  const [name, setName] = useState('');
  const [input, setInput] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [editing, setEditing] = useState(null);
  const [showTracks, setShowTracks] = useState(false);
  const fileRef = useRef();
  const clearAlerts = () => {
    setMessage('');
    setError('');
  };
  function select(id) {
    if (!update((s) => ({ ...s, selectedId: id }))) return;
    clearAlerts();
    setEditing(null);
    setForm(emptyForm);
    setShowTracks(false);
  }
  function importPreview(raw = input) {
    clearAlerts();
    try {
      setPreview(importTracks(raw));
      if (!name.trim() && raw.trim().startsWith('{')) {
        try {
          const data = JSON.parse(raw);
          if (typeof data.name === 'string') setName(data.name.slice(0, 70));
        } catch {}
      }
    } catch (e) {
      setPreview(null);
      setError(e.message);
    }
  }
  function saveImported() {
    if (!preview) return;
    const newDeck = {
      id: createDeckId(),
      name: name.trim() || 'Mi mazo Qobuz',
      tracks: preview.tracks,
    };
    if (!update((s) => ({ ...s, decks: [...s.decks, newDeck], selectedId: newDeck.id }))) return;
    setMessage(`Mazo creado con ${newDeck.tracks.length} canciones.`);
    setPreview(null);
    setInput('');
    setName('');
    setEditing(null);
    setForm(emptyForm);
    setShowTracks(false);
  }
  async function loadFile(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    clearAlerts();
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
  function saveManual(e) {
    e.preventDefault();
    clearAlerts();
    try {
      const t = normalizeTrack(form);
      if (deck.tracks.some((x) => x.id === t.id && x.id !== editing))
        throw new Error('Esta pista ya existe en el mazo.');
      const target = isBuiltInDeck(deck.id)
        ? { id: createDeckId(), name: 'Mi mazo Qobuz', tracks: [t] }
        : {
            ...deck,
            tracks: editing
              ? deck.tracks.map((x) => (x.id === editing ? t : x))
              : [...deck.tracks, t],
          };
      if (
        !update((s) => ({
          ...s,
          decks: isBuiltInDeck(deck.id)
            ? [...s.decks, target]
            : s.decks.map((x) => (x.id === target.id ? target : x)),
          selectedId: target.id,
          game: s.game?.deckId === target.id ? null : s.game,
        }))
      )
        return;
      setForm(emptyForm);
      setEditing(null);
      setMessage(editing ? 'Canción actualizada.' : 'Canción añadida.');
    } catch (e) {
      setError(e.message);
    }
  }
  function deleteTrack(id) {
    if (isBuiltInDeck(deck.id)) return;
    if (!window.confirm('¿Eliminar esta canción del mazo?')) return;
    update((s) => ({
      ...s,
      decks: s.decks.map((d) =>
        d.id === deck.id ? { ...d, tracks: d.tracks.filter((t) => t.id !== id) } : d,
      ),
      game: s.game?.deckId === deck.id ? null : s.game,
    }));
  }
  function editTrack(t) {
    setForm({ title: t.title, artist: t.artist, year: t.year || '', url: t.url });
    setEditing(t.id);
    document.getElementById('manual-title')?.focus({ preventScroll: true });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById('manual-form')
      ?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }
  function resetUsed() {
    if (!progress.used) return;
    const active = state.game?.deckId === deck.id;
    if (
      !window.confirm(
        `¿Reiniciar las ${progress.used} canciones utilizadas de «${deck.name}»? Volverán a salir en nuevas partidas.${active ? ' La partida actual de este mazo se cerrará.' : ''}`,
      )
    )
      return;
    if (!update((s) => resetDeckHistory(s, deck.id))) return;
    setMessage('Historial de este mazo reiniciado. Todas las canciones están disponibles.');
  }
  function deleteDeck() {
    if (
      isBuiltInDeck(deck.id) ||
      !window.confirm(`¿Eliminar el mazo ${deck.name} y sus canciones?`)
    )
      return;
    if (
      !update((s) => ({
        ...resetDeckHistory(s, deck.id),
        decks: s.decks.filter((d) => d.id !== deck.id),
        selectedId: 'legacy',
      }))
    )
      return;
    setMessage('Mazo eliminado.');
    setForm(emptyForm);
    setEditing(null);
  }
  return (
    <main id="main-content" tabIndex={-1} className="library shell">
      <button className="text-button" onClick={onBack}>
        <Icon name="back" /> Volver a la partida
      </button>
      <div className="intro">
        <span className="eyebrow">BIBLIOTECA / 01</span>
        <h1 id="screen-heading" tabIndex={-1}>
          Tus mazos<span className="accent">.</span>
        </h1>
        <p>
          Prepara una selección de canciones. Los títulos y años no aparecen durante la partida
          hasta que reveles la respuesta.
        </p>
      </div>
      <div role="status" className={error ? 'alert error' : message ? 'alert' : ''}>
        {error || message}
      </div>
      <nav className="library-jumps" aria-label="Accesos a la biblioteca">
        <a href="#import-deck">Importar mazo</a>
        <a href="#manual-form">Añadir canción</a>
        <a href="#backup-heading">Copia de seguridad</a>
      </nav>
      <section className="panel">
        <h2>Seleccionar mazo</h2>
        <div className="decks">
          {state.decks.map((d) => {
            const stats = deckProgress(state, d);
            return (
              <button
                key={d.id}
                type="button"
                className={`deck ${d.id === deck.id ? 'selected' : ''}`}
                aria-pressed={d.id === deck.id}
                onClick={() => select(d.id)}
              >
                <span className="deck-card-content">
                  <strong>{d.name}</strong>
                  <small>
                    {d.id === 'demo'
                      ? 'Solo demostración'
                      : d.id === 'generacion1966'
                        ? 'España, clásicos de tu generación'
                        : isBuiltInDeck(d.id)
                          ? 'Modo DJ'
                          : 'Mazo personal'}
                  </small>
                  <span className="deck-card-progress">
                    <span>
                      {stats.remaining} de {stats.total} pendientes
                    </span>
                    <span className="deck-mini-bar" aria-hidden="true">
                      <span
                        style={{ width: `${stats.total ? (100 * stats.used) / stats.total : 0}%` }}
                      />
                    </span>
                  </span>
                </span>
                <span className="radio-dot" aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <RoundLength value={roundLength} onChange={setRoundLength} remaining={progress.remaining} />
        <div className="row wrap">
          <button className="primary" disabled={!progress.remaining} onClick={() => onStart(deck)}>
            Jugar este mazo <Icon name="next" />
          </button>
          <button
            className="secondary"
            aria-expanded={showTracks}
            aria-controls={showTracks ? 'track-browser' : undefined}
            onClick={() => setShowTracks(!showTracks)}
          >
            {showTracks ? 'Ocultar canciones' : 'Ver canciones'}
          </button>
          {!isBuiltInDeck(deck.id) && (
            <button className="text-button danger" onClick={deleteDeck}>
              Eliminar mazo
            </button>
          )}
        </div>
        <div className="deck-history">
          <div>
            <strong>{progress.remaining} pendientes</strong>
            <small>
              {progress.used} de {progress.total} utilizadas
            </small>
          </div>
          <button className="secondary" disabled={!progress.used} onClick={resetUsed}>
            Reiniciar canciones reproducidas
          </button>
        </div>
        {!progress.remaining && (
          <p className="hint">
            {progress.total
              ? 'Has usado todas las canciones. Reinicia el historial de este mazo para volver a jugar.'
              : 'Añade canciones a este mazo para jugar.'}
          </p>
        )}
        {showTracks && (
          <TrackBrowser
            key={deck.id}
            deck={deck}
            usedIds={playedIds}
            editable={!isBuiltInDeck(deck.id)}
            onEdit={editTrack}
            onDelete={deleteTrack}
          />
        )}
        <button
          className="text-button"
          onClick={() =>
            downloadFile(
              `${deck.name.replace(/[^\p{L}\p{N}-]/gu, '-')}.json`,
              JSON.stringify({ name: deck.name, tracks: deck.tracks }, null, 2),
            )
          }
        >
          {['legacy', 'hits', 'generacion1966'].includes(deck.id)
            ? 'Exportar catálogo (JSON)'
            : 'Exportar este mazo (JSON)'}
        </button>
      </section>
      <section className="panel" id="import-deck" tabIndex={-1}>
        <span className="eyebrow">IMPORTAR</span>
        <h2>Tus playlists, sin API</h2>
        <p>
          Sube o pega un CSV o JSON con título, artista, año y enlaces de pista Qobuz. Acepta
          exportaciones de Soundiiz que incluyan URL o identificador de pista y plataforma Qobuz. El
          año puede estar vacío. También admite JSON de grabaciones de MusicBrainz con sus
          relaciones URL; solo se conservan las que tienen un enlace directo de streaming de Qobuz.
        </p>
        <label>
          Nombre del nuevo mazo
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Hits de los 90"
            maxLength={70}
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
        <p className="hint">
          Los enlaces de playlists completas aún no se pueden importar automáticamente: estamos
          esperando autorización de Qobuz. No pedimos tus claves.
        </p>
      </section>
      <section className="panel" id="manual-form" tabIndex={-1}>
        <span className="eyebrow">AÑADIR A MANO</span>
        <h2>{editing ? 'Editar canción' : 'Una canción, un enlace'}</h2>
        <p>{isBuiltInDeck(deck.id) ? 'Crearemos un mazo personal.' : `Mazo: ${deck.name}`}</p>
        <form onSubmit={saveManual}>
          <div className="form-grid">
            <label>
              Título
              <input
                required
                id="manual-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label>
              Artista
              <input
                required
                value={form.artist}
                onChange={(e) => setForm({ ...form, artist: e.target.value })}
              />
            </label>
            <label>
              Año original (opcional)
              <input
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
              />
            </label>
            <label>
              Enlace a la canción
              <input
                type="url"
                required
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://open.qobuz.com/track/…"
              />
            </label>
          </div>
          <div className="row wrap">
            <button className="primary" type="submit">
              <Icon name="plus" /> {editing ? 'Guardar edición' : 'Añadir canción'}
            </button>
            {editing && (
              <button
                className="secondary"
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm(emptyForm);
                }}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </section>
      <BackupPanel state={state} update={update} />
    </main>
  );
}
