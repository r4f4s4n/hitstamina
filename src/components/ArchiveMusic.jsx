import { useState } from 'react';
import { playerTheme } from '../playerColors.js';
import { youtubeTrackUrl } from '../youtube.js';
import { normalizeSearch } from '../searchText.js';

function SongList({record,tracks}) {
  const [sort,order]=useState('list');
  const [query,search]=useState('');
  const songs=new Map(tracks.map(t=>[t.id,t]));
  const owners=new Map(record.players.flatMap((p,i)=>p.cards.map(id=>[id,{p,i}])));
  const needle=normalizeSearch(query.trim());
  const rows=record.sharedIds.map((id,i)=>({id,i,track:songs.get(id),owner:owners.get(id)}))
    .filter(({track})=>!needle || normalizeSearch([track?.title,track?.artist,track?.year].join(' ')).includes(needle));
  if (sort==='year') rows.sort((a,b)=>(a.track?.year ?? Infinity)-(b.track?.year ?? Infinity));
  return <div className="archive-music">
    <div className="music-sort">
      <button className="secondary" aria-pressed={sort==='list'} onClick={()=>order('list')}>Partida</button>
      <button className="secondary" aria-pressed={sort==='year'} onClick={()=>order('year')}>Por año</button>
    </div>
    <input type="search" aria-label="Buscar en la partida" placeholder="Canción, artista o año" value={query} onChange={e=>search(e.target.value)}/>
    {!rows.length && <p role="status">No hay coincidencias.</p>}
    <ol>{rows.map(({id,i,track,owner})=>{
      const url=youtubeTrackUrl(track?.youtubeUrl);
      return <li key={id} style={owner?playerTheme(owner.p.color,owner.i):undefined}>
        <span className="track-index">{String(i+1).padStart(2,'0')}</span>
        <div>
          <strong>{track?.title || 'Canción no disponible'}</strong>
          {track && <small>{track.artist}</small>}
          {owner && <span className="song-owner">{owner.p.name}</span>}
        </div>
        <div className="song-year">{track?.year}
          {url && <a href={url} target="_blank" rel="noopener noreferrer" aria-label={'Abrir '+track.title+' de '+track.artist+' en YouTube Music'}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" fill="none"/><path d="M9 6.8v10.4l8-5.2z" fill="currentColor"/></svg>
          </a>}
        </div>
      </li>;
    })}</ol>
    <p className="hint">El número indica la posición en la lista original. El color identifica al equipo que conservó la carta.</p>
  </div>;
}

export default function ArchiveMusic(props) {
  const [visible,show]=useState(false);
  return <details onToggle={e=>show(e.currentTarget.open)}>
    <summary>Canciones · {props.record.sharedIds.length} · Contiene spoilers</summary>
    {visible && <SongList {...props}/>}
  </details>;
}
