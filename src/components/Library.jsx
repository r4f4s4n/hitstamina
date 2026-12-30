import { useMemo, useState } from 'react';
import DeckNameEditor from './DeckNameEditor.jsx';
import ImportDeckPanel from './ImportDeckPanel.jsx';
import { addPersonalDeck, renamePersonalDeck } from '../decks.js';
import BackupPanel from './BackupPanel.jsx';
import TrackBrowser from './TrackBrowser.jsx';
import RoundLength from './RoundLength.jsx';
import Icon from './Icon.jsx';
import {
  deckProgress,
  usedTracks,
  normalizeTrack,
  resetDeckHistory,
  isBuiltInDeck,
} from '../game.js';
import { downloadFile, createDeckId } from '../browser.js';

const emptyForm = { title: '', artist: '', year: '', url: '' };

export default function Library({ state, update, onBack, onStart, roundLength, setRoundLength }) {
  const deck = state.decks.find((d) => d.id === state.selectedId) || state.decks[0];
  const progress = deckProgress(state, deck);
  const playedIds = useMemo(() => new Set(usedTracks(state, deck.id)), [state.history, deck.id]);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [showTracks, setShowTracks] = useState(false);
  const clearAlerts = () => {
    setMessage('');
    setError('');
  };
  function resetEditor() {
    clearAlerts();
    setEditing(null);
    setForm(emptyForm);
    setShowTracks(false);
  }
  function select(id) {
    if (!update((s) => ({ ...s, selectedId: id }))) return;
    resetEditor();
  }
  function createDeck(id, name, tracks = []) {
    if (!update((s) => addPersonalDeck(s, id, name, tracks))) return false;
    resetEditor();
    setMessage(`Mazo «${name.trim()}» creado. ${tracks.length ? 'Ya puedes jugar.' : 'Añade canciones para empezar.'}`);
    return true;
  }
  function renameDeck(name) {
    if (!update((s) => renamePersonalDeck(s, deck.id, name))) return false;
    clearAlerts();
    setMessage(`Mazo renombrado a «${name.trim()}».`);
    return true;
  }
  function saveManual(e) {
    e.preventDefault();
    clearAlerts();
    try {
      const t = normalizeTrack(form);
      if (!isBuiltInDeck(deck.id) && deck.tracks.some((x) => x.id === t.id && x.id !== editing))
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
        <DeckNameEditor key={deck.id} deck={deck} onCreate={createDeck} onRename={renameDeck} />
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
      <ImportDeckPanel onCreate={createDeck} />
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
