import { useRef, useState } from 'react';
import { pending, clearHistory, playable } from '../timeline.js';
import {
  isOfficial,
  createDeck,
  validateImport,
  makeTrack,
  setLink,
  editCustomTrack,
  exportV3,
  importV3,
} from '../v3state.js';
import { playbackLink } from '../youtube.js';
import { createDeckId, downloadFile } from '../browser.js';

const blank = { title: '', artist: '', year: '', youtubeUrl: '' };
const norm = (x) =>
  String(x)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
export default function TimelineLibrary({ state, update, blocked, onBack }) {
  const deck = state.decks.find((d) => d.id === state.selectedId) || state.decks[0];
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all'),
    [decade, setDecade] = useState('all'),
    [page, setPage] = useState(0),
    [expanded, setExpanded] = useState(false);
  const [name, setName] = useState(''),
    [raw, setRaw] = useState(''),
    [preview, setPreview] = useState(null),
    [notice, setNotice] = useState(''),
    [error, setError] = useState('');
  const [rename, setRename] = useState(''),
    [editing, setEditing] = useState(null),
    [link, setLinkValue] = useState(''),
    [form, setForm] = useState(blank),
    [editingMeta, setEditingMeta] = useState(null),
    [restoring, setRestoring] = useState(null);
  const backupFile = useRef(null),
    importFile = useRef(null);
  const used = new Set(state.history[deck.id] || []);
  const decades = [
    ...new Set(deck.tracks.filter(playable).map((t) => Math.floor(t.year / 10) * 10)),
  ].sort((a, b) => a - b);
  const filtered = deck.tracks.filter(
    (t) =>
      norm(t.title + ' ' + t.artist + ' ' + (t.year || '')).includes(norm(query)) &&
      (filter === 'all' ||
        (filter === 'used'
          ? used.has(t.id)
          : filter === 'remaining'
            ? !used.has(t.id) && playable(t)
            : filter === 'direct'
              ? playbackLink(t).direct
              : !playbackLink(t).direct)) &&
      (decade === 'all' || Math.floor(t.year / 10) * 10 === Number(decade)),
  );
  const actualPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / 30) - 1));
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
      setPage(0);
      setQuery('');
      setFilter('all');
      setDecade('all');
      setEditing(null);
      setEditingMeta(null);
      setForm(blank);
      setRename('');
    }
  }
  function validate(text = raw) {
    try {
      setError('');
      setPreview(validateImport(text, createDeckId));
    } catch (e) {
      setPreview(null);
      setError(e.message);
    }
  }
  function saveDeck(tracks) {
    if (apply((s) => createDeck(s, name, tracks), 'Mazo creado.')) {
      setName('');
      setRaw('');
      setPreview(null);
      setExpanded(false);
      setEditing(null);
      setForm(blank);
    }
  }
  async function file(e, isBackup = false) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      if (f.size > (isBackup ? 5_000_000 : 2_000_000)) throw Error('Archivo demasiado grande');
      const txt = await f.text();
      if (isBackup) {
        setRestoring(importV3(txt));
        setError('');
      } else {
        setRaw(txt);
        validate(txt);
      }
    } catch (e) {
      setError(e.message);
      if (isBackup) setRestoring(null);
    }
  }
  function saveLink(t) {
    if (apply((s) => setLink(s, deck.id, t.id, link), 'Enlace actualizado.')) setEditing(null);
  }
  function deleteDeck() {
    if (!window.confirm(`¿Eliminar ${deck.name}, su historial y su partida guardada si existe?`))
      return;
    apply(
      (s) => ({
        ...clearHistory(s, deck.id),
        decks: s.decks.filter((d) => d.id !== deck.id),
        selectedId: 'hits',
      }),
      'Mazo eliminado.',
    );
    setExpanded(false);
    setForm(blank);
  }
  function addSong(e) {
    e.preventDefault();
    try {
      const track = makeTrack(form);
      if (editingMeta) {
        const old = deck.tracks.find((t) => t.id === editingMeta),
          m = state.match;
        const affected =
          m?.deckId === deck.id &&
          old?.year !== track.year &&
          (m.current === editingMeta ||
            m.pile.includes(editingMeta) ||
            m.players.some((p) => p.cards.includes(editingMeta)));
        if (
          affected &&
          !window.confirm('¿Cambiar el año? Se cerrará la partida guardada de este mazo.')
        )
          return;
        if (
          apply(
            (s) => editCustomTrack(s, deck.id, editingMeta, form, { allowClose: !!affected }),
            'Canción actualizada.',
          )
        ) {
          setForm(blank);
          setEditingMeta(null);
        }
        return;
      }
      if (
        deck.tracks.some(
          (t) => norm(t.title + ' ' + t.artist) === norm(track.title + ' ' + track.artist),
        )
      )
        throw Error('La canción ya existe');
      if (
        apply(
          (s) => ({
            ...s,
            decks: s.decks.map((d) =>
              d.id === deck.id ? { ...d, tracks: [...d.tracks, track] } : d,
            ),
          }),
          'Canción añadida.',
        )
      )
        setForm(blank);
    } catch (e) {
      setError(e.message);
    }
  }
  function removeSong(t) {
    const m = state.match,
      affected =
        m?.deckId === deck.id &&
        (m.current === t.id ||
          m.pile.includes(t.id) ||
          m.players.some((p) => p.cards.includes(t.id)));
    if (
      !window.confirm(
        `¿Quitar ${t.title}?${affected ? ' La partida guardada de este mazo se cerrará.' : ''}`,
      )
    )
      return;
    apply(
      (s) => ({
        ...s,
        match: affected ? null : s.match,
        decks: s.decks.map((d) =>
          d.id === deck.id ? { ...d, tracks: d.tracks.filter((x) => x.id !== t.id) } : d,
        ),
        history: {
          ...s.history,
          [deck.id]: (s.history[deck.id] || []).filter((id) => id !== t.id),
        },
      }),
      'Canción eliminada.',
    );
  }
  return (
    <main className="shell timeline-library" id="main-content" tabIndex={-1}>
      <button className="text-button" onClick={onBack}>
        ← Volver al juego
      </button>
      <div className="intro">
        <span className="eyebrow">BIBLIOTECA</span>
        <h1 id="screen-heading" tabIndex={-1}>
          Tus mazos<span className="accent">.</span>
        </h1>
        <p>
          Elige el repertorio, gestiona enlaces de YouTube Music y conserva las cartas utilizadas
          entre partidas.
        </p>
      </div>
      <div role="status" className={error ? 'alert error' : notice ? 'alert' : ''}>
        {error || notice}
      </div>
      <nav className="library-jumps">
        <a href="#create">Crear/importar mazo</a>
        <a href="#backup">Copia de seguridad</a>
      </nav>
      <section className="panel">
        <h2>Seleccionar mazo</h2>
        <div className="decks">
          {state.decks.map((d) => (
            <button
              key={d.id}
              type="button"
              className={'deck ' + (d.id === deck.id ? 'selected' : '')}
              disabled={blocked}
              aria-pressed={d.id === deck.id}
              onClick={() => select(d.id)}
            >
              <span>
                <strong>{d.name}</strong>
                <small>
                  {pending(state, d).length} pendientes · {d.tracks.length} cartas
                </small>
                <small>
                  {d.tracks.filter((t) => playbackLink(t).direct).length} enlaces asociados
                </small>
              </span>
              <span className="radio-dot" />
            </button>
          ))}
        </div>
        <div className="row wrap">
          <button className="primary" onClick={onBack}>
            Volver al juego
          </button>
          <button
            className="secondary"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Ocultar canciones' : 'Ver canciones'}
          </button>
          <button
            className="secondary"
            disabled={blocked || !used.size}
            onClick={() => {
              if (
                window.confirm(
                  `¿Reiniciar las canciones utilizadas de ${deck.name}? Esto cierra su partida guardada.`,
                )
              )
                apply((s) => clearHistory(s, deck.id), 'Historial reiniciado.');
            }}
          >
            Reiniciar historial
          </button>
          <button
            className="text-button"
            onClick={() =>
              downloadFile(
                deck.name.replace(/[^\p{L}\p{N}-]/gu, '-') + '.json',
                JSON.stringify({ name: deck.name, tracks: deck.tracks }, null, 2),
              )
            }
          >
            Exportar mazo
          </button>
          {!isOfficial(deck.id) && (
            <button className="text-button danger" disabled={blocked} onClick={deleteDeck}>
              Eliminar mazo
            </button>
          )}
        </div>
        {!isOfficial(deck.id) && (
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
                    (s) => ({
                      ...s,
                      decks: s.decks.map((d) =>
                        d.id === deck.id ? { ...d, name: rename.trim() } : d,
                      ),
                    }),
                    'Mazo renombrado.',
                  )
                )
                  setRename('');
              }}
            >
              Guardar nombre
            </button>
          </div>
        )}
        {expanded && (
          <section className="catalog-browser">
            <h3>Canciones de {deck.name}</h3>
            <div className="catalog-filters">
              <label className="catalog-query">
                Buscar canción
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                />
              </label>
              <label>
                Estado
                <select
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="all">Todas</option>
                  <option value="remaining">Pendientes</option>
                  <option value="used">Utilizadas</option>
                  <option value="direct">Enlace asociado</option>
                  <option value="search">Solo búsqueda</option>
                </select>
              </label>
              <label>
                Década
                <select
                  value={decade}
                  onChange={(e) => {
                    setDecade(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="all">Todas</option>
                  {decades.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
            </div>
            <p>{filtered.length} canciones</p>
            <ul className="track-list catalog-tracks">
              {filtered.slice(actualPage * 30, actualPage * 30 + 30).map((t) => (
                <li className="track" key={t.id}>
                  <div className="track-details">
                    <strong>{t.title}</strong>
                    <small>
                      {t.artist} · {t.year || 'Sin año'}
                    </small>
                    <small>
                      {used.has(t.id) ? 'Utilizada' : 'Pendiente'} ·{' '}
                      {playbackLink(t).direct ? 'Enlace asociado' : 'Búsqueda'}
                    </small>
                  </div>
                  <div className="row wrap">
                    <button
                      className="small"
                      disabled={blocked}
                      onClick={() => {
                        setEditing(t.id);
                        setLinkValue(t.youtubeUrl || '');
                      }}
                    >
                      Editar enlace
                    </button>
                    {!isOfficial(deck.id) && (
                      <>
                        <button
                          className="small"
                          disabled={blocked}
                          onClick={() => {
                            setEditingMeta(t.id);
                            setForm({
                              title: t.title,
                              artist: t.artist,
                              year: t.year || '',
                              youtubeUrl: t.youtubeUrl || '',
                            });
                            requestAnimationFrame(() =>
                              document.getElementById('manual-v3')?.scrollIntoView(),
                            );
                          }}
                        >
                          Editar canción
                        </button>
                        <button
                          className="small danger"
                          disabled={blocked}
                          onClick={() => removeSong(t)}
                        >
                          Quitar
                        </button>
                      </>
                    )}
                  </div>
                  {editing === t.id && (
                    <div className="link-editor">
                      <label>
                        Enlace a YouTube Music
                        <input
                          type="url"
                          value={link}
                          placeholder="https://music.youtube.com/watch?v=…"
                          onChange={(e) => setLinkValue(e.target.value)}
                        />
                      </label>
                      <div className="row wrap">
                        <button className="primary" disabled={blocked} onClick={() => saveLink(t)}>
                          Guardar enlace
                        </button>
                        <button className="secondary" onClick={() => setEditing(null)}>
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {filtered.length > 30 && (
              <div className="catalog-pagination">
                <button
                  className="secondary"
                  disabled={actualPage === 0}
                  onClick={() => setPage(actualPage - 1)}
                >
                  Anterior
                </button>
                <span>
                  {actualPage + 1}/{Math.ceil(filtered.length / 30)}
                </span>
                <button
                  className="secondary"
                  disabled={(actualPage + 1) * 30 >= filtered.length}
                  onClick={() => setPage(actualPage + 1)}
                >
                  Siguiente
                </button>
              </div>
            )}
          </section>
        )}
      </section>
      <section className="panel" id="create">
        <span className="eyebrow">MAZOS PERSONALES</span>
        <h2>Crear o importar</h2>
        <label>
          Nombre del mazo
          <input
            maxLength={70}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mis favoritas"
          />
        </label>
        <button
          className="secondary"
          disabled={blocked || !name.trim()}
          onClick={() => saveDeck([])}
        >
          Crear mazo vacío
        </button>
        <label>
          Lista CSV/JSON
          <input
            ref={importFile}
            hidden
            type="file"
            accept=".csv,.json,.txt"
            onChange={(e) => file(e)}
          />
          <textarea
            rows={5}
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              setPreview(null);
            }}
            placeholder="title,artist,year,youtubeUrl"
          />
        </label>
        <div className="row wrap">
          <button className="secondary" onClick={() => importFile.current.click()}>
            Elegir archivo
          </button>
          <button className="primary" onClick={() => validate()}>
            Validar lista
          </button>
          <button
            className="text-button"
            onClick={() =>
              downloadFile(
                'plantilla-hitsterbrainz.csv',
                'title,artist,year,youtubeUrl\n',
                'text/csv',
              )
            }
          >
            Plantilla CSV
          </button>
        </div>
        {preview && (
          <div className="preview">
            <strong>{preview.tracks.length} canciones válidas</strong>
            <p>{preview.tracks.filter(playable).length} tienen año y pueden jugarse.</p>
            {preview.errors.length > 0 && (
              <p>
                {preview.errors.length} filas omitidas: {preview.errors.slice(0, 3).join('; ')}
              </p>
            )}
            <button
              className="primary"
              disabled={blocked || !name.trim()}
              onClick={() => saveDeck(preview.tracks)}
            >
              Crear mazo
            </button>
          </div>
        )}
        <p className="hint">
          Año original necesario para jugar. El enlace directo de YouTube Music es opcional; si
          falta se abre la búsqueda.
        </p>
      </section>
      {!isOfficial(deck.id) && (
        <section className="panel" id="manual-v3">
          <h2>{editingMeta ? 'Editar canción' : 'Añadir canción a ' + deck.name}</h2>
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
                    required={key !== 'youtubeUrl'}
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
        </section>
      )}
      <section className="panel" id="backup">
        <span className="eyebrow">TUS DATOS</span>
        <h2>Copia de seguridad</h2>
        <p>
          Guarda mazos propios, enlaces, historial y partida. También puede importar una copia de la
          versión 2.0 y conservar los mazos e historial.
        </p>
        <div className="row wrap">
          <button
            className="primary"
            onClick={() => downloadFile('hitsterbrainz-3-copia.json', exportV3(state))}
          >
            Descargar copia
          </button>
          <input
            ref={backupFile}
            hidden
            type="file"
            accept=".json"
            onChange={(e) => file(e, true)}
          />
          <button
            className="secondary"
            disabled={blocked}
            onClick={() => backupFile.current.click()}
          >
            Importar copia
          </button>
        </div>
        {restoring && (
          <div className="preview">
            <p>
              {restoring.decks.length} mazos · {Object.values(restoring.history).flat().length}{' '}
              cartas utilizadas.
            </p>
            <button
              className="primary"
              disabled={blocked}
              onClick={() => {
                if (
                  window.confirm('¿Sustituir los datos locales por esta copia?') &&
                  update(restoring, { requireSaved: true })
                ) {
                  setRestoring(null);
                  setNotice('Copia restaurada.');
                  setExpanded(false);
                  setEditing(null);
                  setEditingMeta(null);
                  setForm(blank);
                }
              }}
            >
              Restaurar copia
            </button>
            <button className="secondary" onClick={() => setRestoring(null)}>
              Cancelar
            </button>
          </div>
        )}
      </section>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
