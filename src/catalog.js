// Display-only catalogue helpers: never alter deck order, tracks or history.
const searchText = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('es');
const decadeOf = year => Number.isInteger(year) ? Math.floor(year/10)*10 : null;
export const TRACK_PAGE_SIZE = 30;

export function catalogDecades(tracks) {
  const values = [...new Set(tracks.map(track=>decadeOf(track.year)))];
  return values.filter(value=>value!==null).sort((a,b)=>a-b).map(String)
    .concat(values.includes(null)?['unknown']:[]);
}

export function filterCatalog(tracks, usedIds, {query='',status='all',decade='all'}={}) {
  const terms=searchText(query).trim().split(/\s+/).filter(Boolean);
  return tracks.filter(track=>{
    const used=usedIds.has(track.id);
    if((status==='used'&&!used)||(status==='remaining'&&used))return false;
    const trackDecade=decadeOf(track.year);
    if(decade!=='all'&&(decade==='unknown'?trackDecade!==null:String(trackDecade)!==decade))return false;
    const text=searchText([track.title,track.artist,track.year].join(' '));
    return terms.every(term=>text.includes(term));
  });
}

export function catalogPage(tracks,pageIndex,size=TRACK_PAGE_SIZE) {
  const count=Math.max(1,Math.ceil(tracks.length/size));
  const index=Math.max(0,Math.min(count-1,Number.isInteger(pageIndex)?pageIndex:0));
  return {index,count,tracks:tracks.slice(index*size,(index+1)*size),start:tracks.length?index*size+1:0,end:Math.min((index+1)*size,tracks.length)};
}
