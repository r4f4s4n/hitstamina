import {useMemo,useRef,useState} from 'react';
import {catalogDecades,filterCatalog,catalogPage} from '../catalog.js';

const defaults={query:'',status:'all',decade:'all'};

export default function TrackBrowser({deck,usedIds,editable,onEdit,onDelete}){
  const [filters,setFilters]=useState(defaults);
  const [page,setPage]=useState(0);
  const listHeading=useRef(null);
  const decades=useMemo(()=>catalogDecades(deck.tracks),[deck.tracks]);
  const filtered=useMemo(()=>filterCatalog(deck.tracks,usedIds,filters),[deck.tracks,usedIds,filters]);
  const current=catalogPage(filtered,page);
  const hasFilters=Object.keys(defaults).some(key=>filters[key]!==defaults[key]);
  function change(key,value){setFilters(old=>({...old,[key]:value}));setPage(0);}
  function clear(){setFilters(defaults);setPage(0);}
  function go(index){setPage(index);listHeading.current?.focus();}
  return <section className="catalog-browser" id="track-browser" aria-labelledby="catalog-heading">
    <h3 id="catalog-heading">Canciones de {deck.name}</h3>
    <p className="hint">Aquí se muestran las respuestas; consulta esta lista fuera de la partida.</p>
    <div className="catalog-filters">
      <label className="catalog-query">Buscar canción<input type="search" value={filters.query} onChange={event=>change('query',event.target.value)} placeholder="Título, artista o año"/></label>
      <label>Estado<select aria-label="Estado" value={filters.status} onChange={event=>change('status',event.target.value)}><option value="all">Todas</option><option value="remaining">Pendientes</option><option value="used">Utilizadas</option></select></label>
      <label>Década<select aria-label="Década" value={filters.decade} onChange={event=>change('decade',event.target.value)}><option value="all">Todas</option>{decades.map(decade=><option value={decade} key={decade}>{decade==='unknown'?'Sin año':decade+'–'+(Number(decade)+9)}</option>)}</select></label>
    </div>
    <div className="catalog-results">
      <h4 ref={listHeading} tabIndex={-1} aria-live="polite">{filtered.length} {filtered.length===1?'canción':'canciones'}{hasFilters?' encontradas':''}{filtered.length>0&&<small> · {current.start}–{current.end} de {filtered.length}</small>}</h4>
      {hasFilters&&<button className="text-button" onClick={clear}>Limpiar filtros</button>}
    </div>
    {current.tracks.length>0?<ul className="track-list catalog-tracks">{current.tracks.map(track=><li className="track" key={track.id}>
      <div className="track-details"><strong>{track.title}</strong><small>{track.artist} · {track.year||'Año sin verificar'}</small><span className={'track-badge '+(usedIds.has(track.id)?'track-used':'track-pending')}>{usedIds.has(track.id)?'Utilizada':'Pendiente'}</span></div>
      <div className="row track-actions">{editable&&<><button className="small" onClick={()=>onEdit(track)} aria-label={'Editar '+track.title}>Editar</button><button className="small danger" onClick={()=>onDelete(track.id)} aria-label={'Quitar '+track.title}>Quitar</button></>}<a className="small" href={track.url||track.musicbrainzUrl} target="_blank" rel="noopener noreferrer" aria-label={'Consultar '+track.title}>↗</a></div>
    </li>)}</ul>:<div className="catalog-empty">{deck.tracks.length?'Ninguna canción coincide con estos filtros.':'Este mazo todavía no tiene canciones.'}</div>}
    {current.count>1&&<nav className="catalog-pagination" aria-label="Páginas de canciones"><button className="secondary" disabled={current.index===0} onClick={()=>go(current.index-1)}>Anterior</button><span>Pág. {current.index+1} de {current.count}</span><button className="secondary" disabled={current.index===current.count-1} onClick={()=>go(current.index+1)}>Siguiente</button></nav>}
  </section>;
}
