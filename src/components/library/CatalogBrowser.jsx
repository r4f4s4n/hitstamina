import { isOfficial } from '../../v3state.js';
import { playbackLink } from '../../youtube.js';

export default function CatalogBrowser({ deck, used, blocked, catalog, linkEditor, onEditTrack, onRemoveTrack }) {
  const { query, filter, decade, decades, actualPage, totalPages, totalTracks, visibleTracks,
    setQuery, setFilter, setDecade, setPage } = catalog;
  return (
    <section className="catalog-browser">
      <h3>Canciones de {deck.name}</h3>
      <div className="catalog-filters">
        <label className="catalog-query">
          Buscar canción
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          Estado
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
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
            onChange={(e) => setDecade(e.target.value)}
          >
            <option value="all">Todas</option>
            {decades.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
      </div>
      <p>{totalTracks} canciones</p>
      <ul className="track-list catalog-tracks">
        {visibleTracks.map((t) => (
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
                onClick={() => linkEditor.onEdit(t)}
              >
                Editar enlace
              </button>
              {!isOfficial(deck.id) && (
                <>
                  <button
                    className="small"
                    disabled={blocked}
                    onClick={() => onEditTrack(t)}
                  >
                    Editar canción
                  </button>
                  <button
                    className="small danger"
                    disabled={blocked}
                    onClick={() => onRemoveTrack(t)}
                  >
                    Quitar
                  </button>
                </>
              )}
            </div>
            {linkEditor.trackId === t.id && (
              <div className="link-editor">
                <label>
                  Enlace a YouTube Music
                  <input
                    type="url"
                    value={linkEditor.value}
                    placeholder="https://music.youtube.com/watch?v=…"
                    onChange={(e) => linkEditor.onChange(e.target.value)}
                  />
                </label>
                <div className="row wrap">
                  <button className="primary" disabled={blocked} onClick={() => linkEditor.onSave(t)}>
                    Guardar enlace
                  </button>
                  <button className="secondary" onClick={linkEditor.onCancel}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <div className="catalog-pagination">
          <button
            className="secondary"
            disabled={actualPage === 0}
            onClick={() => setPage(actualPage - 1)}
          >
            Anterior
          </button>
          <span>
            {actualPage + 1}/{totalPages}
          </span>
          <button
            className="secondary"
            disabled={actualPage + 1 >= totalPages}
            onClick={() => setPage(actualPage + 1)}
          >
            Siguiente
          </button>
        </div>
      )}
    </section>
  );
}
