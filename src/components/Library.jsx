import { useMemo, useState } from 'react';
import DeckNameEditor from './DeckNameEditor.jsx';
import ImportDeckPanel from './ImportDeckPanel.jsx';
import {
  addPersonalDeck,
  renamePersonalDeck,
  gameReferencesTrack,
  savePersonalTrack,
  removePersonalTrack,
} from '../decks.js';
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
  const [manualStatus, setManualStatus] = useState(null);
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
    setManualStatus(null);
    setShowTracks(false);
  }
  function select(id) {
    if (!update((s) => ({ ...s, selectedId: id }))) return;
    resetEditor();
  }
  function createDeck(id, name, tracks = []) {
    if (!update((s) => addPersonalDeck(s, id, name, tracks))) return false;
    resetEditor();
    setMessage(
      `Mazo «${name.trim()}» creado. ${tracks.length ? 'Ya puedes jugar.' : 'Añade canciones para empezar.'}`,
    );
    return true;
  }
  function renameDeck(name) {
    if (!update((s) => renamePersonalDeck(s, deck.id, name))) return false;
    clearAlerts();
    setMessage(`Mazo renombrado a «${name.trim()}».`);
    return true;
  }
  function gameImpact() {
    return state.game.index < state.game.order.length
      ? 'La partida en curso se cerrará y se perderá su puntuación; se conservará el historial de las demás canciones.'
      : 'Se eliminará el resumen de la última partida; se conservará el historial de las demás canciones.';
  }
  function saveManual(e) {
    e.preventDefault();
    clearAlerts();
    setManualStatus(null);
    try {
      const t = normalizeTrack(form);
      if (isBuiltInDeck(deck.id)) {
        const id = createDeckId();
        if (!createDeck(id, 'Mi mazo Qobuz', [t])) return;
      } else {
        const affectsGame =
          editing && editing !== t.id && gameReferencesTrack(state, deck.id, editing);
        // Validate the operation before asking, so duplicate links don't
        // trigger a misleading confirmation.
        savePersonalTrack(state, deck.id, t, editing, { allowClose: true });
        if (
          affectsGame &&
          !window.confirm(
            `¿Cambiar el enlace de esta canción? ${gameImpact()} La canción conservará su condición de utilizada si ya salió.`,
          )
        )
          return;
        if (
          !update((s) =>
            savePersonalTrack(s, deck.id, t, editing, { allowClose: Boolean(affectsGame) }),
          )
        )
          return;
      }
      setForm(emptyForm);
      setEditing(null);
      setManualStatus({ text: editing ? 'Canción actualizada.' : 'Canción añadida.' });
    } catch (e) {
      setManualStatus({ text: e.message, error: true });
    }
  }
  function deleteTrack(id) {
    if (isBuiltInDeck(deck.id)) return;
    clearAlerts();
    const affectsGame = gameReferencesTrack(state, deck.id, id);
    if (!window.confirm(`¿Eliminar esta canción del mazo?${affectsGame ? ' ' + gameImpact() : ''}`))
      return;
    try {
      if (!update((s) => removePersonalTrack(s, deck.id, id, { allowClose: affectsGame }))) return;
      if (editing === id) {
        setEditing(null);
        setForm(emptyForm);
        setManualStatus(null);
      }
      setMessage('Canción eliminada.');
    } catch (e) {
      setError(e.message);
    }
  }
  function editTrack(t) {
    setManualStatus(null);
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
      !window.confirm(
        `¿Eliminar el mazo ${deck.name}, sus canciones e historial?${state.game?.deckId === deck.id ? ' También se eliminará su partida guardada.' : ''}`,
      )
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
    resetEditor();
    setMessage('Mazo eliminado.');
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
                  setManualStatus(null);
                }}
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
        <div
          role="status"
          className={manualStatus?.error ? 'alert error' : manualStatus ? 'alert' : ''}
        >
          {manualStatus?.text}
        </div>
      </section>
      <BackupPanel state={state} update={update} onRestored={resetEditor} />
    </main>
  );
}
