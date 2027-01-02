import { ShareHistory, PasteShare } from './ShareHistory.jsx';
import { useRef, useState } from 'react';
import { pending, resetDeck, clearHistory, matchReferencesTrack } from '../timeline.js';
import { usedForDeck, historyForState } from '../globalHistory.js';
import {
  isOfficial,
  createDeck,
  makeTrack,
  setLink,
  editCustomTrack,
  yearChangeClosesMatch,
} from '../v3state.js';
import { downloadFile } from '../browser.js';
import DeckCreation from './DeckCreation.jsx';
import { festivalStage } from '../festival.js';
import { appendCustomTrack, removeCustomTrack, renameCustomDeck, deleteCustomDeck } from '../libraryActions.js';
import { useCatalogFilters } from './library/useCatalogFilters.js';
import CatalogBrowser from './library/CatalogBrowser.jsx';
import LibraryBackup from './library/LibraryBackup.jsx';

const symbols = {
  songs: 'M9 18V5l12-3v13M9 18a3 3 0 1 1-3-3h3m12 0a3 3 0 1 1-3-3h3',
  export: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  share: 'M8 11l8-5M8 13l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  backup: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
};
function Icon({name}) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={symbols[name]} />
  </svg>;
}

const blank = { title: '', artist: '', year: '', youtubeUrl: '' };
export default function TimelineLibrary({ state, update, blocked }) {
  const deck = state.decks.find((d) => d.id === state.selectedId) || state.decks[0];
  const [expanded, setExpanded] = useState(false);
  const [notice, setNotice] = useState(''),
    [error, setError] = useState('');
  const [rename, setRename] = useState(''),
    [editing, setEditing] = useState(null),
    [link, setLinkValue] = useState(''),
    [form, setForm] = useState(blank),
    [editingMeta, setEditingMeta] = useState(null);
  const createDialog = useRef(null);
  const used = usedForDeck(state, deck);
  const globalCount = historyForState(state).length;
  const catalog = useCatalogFilters(deck.tracks, used);
  function apply(action, message) {
    try {
      setError('');
      if (update(action)) {
        setNotice(message);
        return true;
      }
    } catch (e) {
      setError(e.message);
    }
    return false;
  }
  function select(id) {
    if (apply((s) => ({ ...s, selectedId: id }), '')) {
      setExpanded(false);
      catalog.reset();
      setEditing(null);
      setEditingMeta(null);
      setForm(blank);
      setRename('');
    }
  }
  function saveDeck(name, tracks) {
    if (!apply((s) => createDeck(s, name, tracks), 'Mazo creado.')) return false;
    setExpanded(false);
    setEditing(null);
    setEditingMeta(null);
    setForm(blank);
    catalog.reset();
    setRename('');
    return true;
  }
  function saveLink(t) {
    if (apply((s) => setLink(s, deck.id, t.id, link), 'Enlace actualizado.')) setEditing(null);
  }
  function deleteDeck() {
    if (!window.confirm(`¿Eliminar ${deck.name} y su partida guardada si existe? El historial global se conserva.`))
      return;
    apply(
      (s) => deleteCustomDeck(s, deck.id),
      'Mazo eliminado.',
    );
    setExpanded(false);
    setForm(blank);
  }
  function addSong(e) {
    e.preventDefault();
    try {
      const track = makeTrack(form);
      if (!track.youtubeUrl) throw Error('Añade un enlace directo de YouTube Music.');
      if (editingMeta) {
        const affected = yearChangeClosesMatch(state, deck.id, editingMeta, track.year);
        if (
          affected &&
          !window.confirm('¿Cambiar el año? Se cerrará la partida guardada de este mazo.')
        )
          return;
        if (
          apply(
            (s) => editCustomTrack(s, deck.id, editingMeta, form, { allowClose: affected }),
            'Canción actualizada.',
          )
        ) {
          setForm(blank);
          setEditingMeta(null);
        }
        return;
      }
      if (
        apply(
          (s) => appendCustomTrack(s, deck.id, track),
          'Canción añadida.',
        )
      )
        setForm(blank);
    } catch (e) {
      setError(e.message);
    }
  }
  function editTrack(track) {
    setEditingMeta(track.id);
    setForm({
      title: track.title,
      artist: track.artist,
      year: track.year || '',
      youtubeUrl: track.youtubeUrl || '',
    });
    requestAnimationFrame(() => {
      const manual = document.getElementById('manual-v3');
      if (manual) {
        manual.open = true;
        manual.scrollIntoView();
      }
    });
  }

  function removeSong(t) {
    const affected = matchReferencesTrack(state.match, deck.id, t.id);
    if (
      !window.confirm(
        `¿Quitar ${t.title}?${affected ? ' La partida guardada de este mazo se cerrará.' : ''}`,
      )
    )
      return;
    apply(
      (s) => removeCustomTrack(s, deck.id, t.id, { allowClose: affected }),
      'Canción eliminada.',
    );
  }
  return (
    <main className="shell timeline-library" id="main-content" tabIndex={-1}>
      <div className="library-title">
        <h1 id="screen-heading" tabIndex={-1}>Mis mazos<span className="accent">.</span></h1>
        <button className="secondary" aria-label="Crear mazo con IA" aria-haspopup="dialog"
          disabled={blocked} onClick={() => createDialog.current?.showModal()}>
          <span aria-hidden="true">＋</span> Crear mazo
        </button>
      </div>
      <div role="status" className={error ? 'alert error' : notice ? 'alert' : ''}>
        {error || notice}
      </div>
      <section aria-label="Mazos">
        <div className="decks" role="group" aria-label="Seleccionar mazo">
          {state.decks.map((d) => {
            const left = pending(state, d).length;
            const percent = d.tracks.length ? left * 100 / d.tracks.length : 0;
            return (
              <button
                key={d.id}
                type="button"
                className={'deck stage-library-deck ' + (d.id === deck.id ? 'selected' : '')}
                data-deck-stage={festivalStage(d.id)}
                disabled={blocked}
                aria-pressed={d.id === deck.id}
                onClick={() => select(d.id)}
              >
                <span className={'deck-poster poster-' + festivalStage(d.id)} aria-hidden="true"><i /></span>
                <span className="stage-library-copy">
                  <strong>{d.name}</strong>
                  <small>{left} pendientes · {d.tracks.length} cartas</small>
                  <span className="library-meter" aria-hidden="true"><i style={{width:percent+'%'}} /></span>
                </span>
                <span className="radio-dot" />
              </button>
            );
          })}
        </div>
        <div className="deck-tools" role="group" aria-label={'Acciones de ' + deck.name}>
          <button className="primary" aria-expanded={expanded} onClick={() => {
            setExpanded(!expanded);
            if (!expanded) requestAnimationFrame(() =>
              document.querySelector('.deck-tools')?.scrollIntoView({block: 'start'}));
          }}>
            <Icon name="songs" /> {expanded ? 'Ocultar canciones' : 'Ver canciones'}
          </button>
          <button
            className="secondary" aria-label="Exportar mazo"
            onClick={() =>
              downloadFile(
                deck.name.replace(/[^\p{L}\p{N}-]/gu, '-') + '.json',
                JSON.stringify({ name: deck.name, tracks: deck.tracks }, null, 2),
              )
            }
          >
            <Icon name="export" /> Exportar
          </button>
          <button
            className="secondary" aria-label="Reiniciar este mazo"
            disabled={blocked || !used.size}
            onClick={() => {
              const warning = state.match?.deckId === deck.id
                ? ' Se cerrará la partida guardada de este mazo.' : '';
              if (window.confirm(
                `¿Reiniciar «${deck.name}»? Todas sus canciones volverán a estar disponibles solo en este mazo. Se conservarán el histórico y las estadísticas.${warning}`,
              )) apply(s => resetDeck(s, deck.id), `Mazo reiniciado · ${deck.name}`);
            }}
          >
            <Icon name="reset" /> Reiniciar
          </button>
        </div>
        {!isOfficial(deck.id) && (
          <details className="library-fold" key={deck.id}>
            <summary>Editar mazo</summary>
            <div className="deck-management">
              <label>
                Renombrar mazo
                <input
                  maxLength={70}
                  value={rename}
                  placeholder={deck.name}
                  onChange={(e) => setRename(e.target.value)}
                />
              </label>
              <button
                className="secondary"
                disabled={blocked || !rename.trim()}
                onClick={() => {
                  if (
                    apply(
                      (s) => renameCustomDeck(s, deck.id, rename),
                      'Mazo renombrado.',
                    )
                  )
                    setRename('');
                }}
              >
                Guardar nombre
              </button>
            </div>
            <button className="text-button danger" disabled={blocked} onClick={deleteDeck}>
              Eliminar mazo
            </button>
          </details>
        )}
        {expanded && (
          <CatalogBrowser
            deck={deck}
            used={used}
            blocked={blocked}
            catalog={catalog}
            linkEditor={{
              trackId: editing,
              value: link,
              onEdit: (track) => {
                setEditing(track.id);
                setLinkValue(track.youtubeUrl || '');
              },
              onChange: setLinkValue,
              onSave: saveLink,
              onCancel: () => setEditing(null),
            }}
            onEditTrack={editTrack}
            onRemoveTrack={removeSong}
          />
        )}
      </section>
      <DeckCreation dialogRef={createDialog} blocked={blocked} onSave={saveDeck} />
      {!isOfficial(deck.id) && (
        <details className="library-fold" key={deck.id} id="manual-v3">
          <summary>{editingMeta ? 'Editar canción' : 'Añadir canción'}</summary>
          <form onSubmit={addSong}>
            <div className="form-grid">
              {[
                ['title', 'Título'],
                ['artist', 'Artista'],
                ['year', 'Año'],
                ['youtubeUrl', 'Enlace a YouTube Music'],
              ].map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    required
                    value={form[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                  />
                </label>
              ))}
            </div>
            <button className="primary" disabled={blocked}>
              {editingMeta ? 'Guardar edición' : 'Añadir canción'}
            </button>
            {editingMeta && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setEditingMeta(null);
                  setForm(blank);
                }}
              >
                Cancelar edición
              </button>
            )}
          </form>
        </details>
      )}
      <div className="library-data">
        <details className="library-fold" id="compartir">
          <summary><Icon name="share" /> Historial de escucha <span>{globalCount}</span></summary>
          <div className="library-content">
            <div className="row wrap">
              <ShareHistory state={state} blocked={blocked} full />
              {state.match?.phase === 'finished' && <ShareHistory state={state} blocked={blocked} />}
            </div>
            <PasteShare />
            <button
              className="text-button danger"
              disabled={blocked || !globalCount}
              onClick={() => {
                if (
                  window.confirm(
                    '¿Reiniciar el historial de todos los mazos? Todas las canciones volverán a estar disponibles y se cerrará la partida guardada.',
                  )
                )
                  apply((s) => clearHistory(s), 'Historial global reiniciado.');
              }}
            >
              Reiniciar historial global
            </button>
          </div>
        </details>
        <details className="library-fold" id="backup">
          <summary><Icon name="backup" /> Copia de seguridad</summary>
          <LibraryBackup state={state} update={update} blocked={blocked} onError={setError}
            onRestored={() => {
              setNotice('Copia restaurada.');
              setExpanded(false);
              setEditing(null);
              setEditingMeta(null);
              setForm(blank);
            }}
          />
        </details>
      </div>
    </main>
  );
}
