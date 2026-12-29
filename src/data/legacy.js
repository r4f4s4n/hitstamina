import { legacyRows, references } from './legacy-records.js';

// Non-secret opaque ID: avoids printing title/artist inside the DJ URL.
function opaqueKey(text) {
  let hash=2166136261;
  for(const char of text.normalize('NFC')) {hash^=char.codePointAt(0);hash=Math.imul(hash,16777619);}
  return (hash>>>0).toString(36);
}
const referenceMap = new Map(references.map(x => [x.title+'\t'+x.artist,x.mbid]));
export function catalogTrack([year,title,artist], prefix='legacy'){
  const mbid=referenceMap.get(title+'\t'+artist)||null;
  // Stable identifiers are independent of year, ordering and Qobuz availability.
  const key=opaqueKey(artist+'\t'+title);
  const search=new URL('https://musicbrainz.org/search');
  search.search=new URLSearchParams({query:title+' '+artist,type:'recording',method:'indexed'});
  return {id:prefix+'-'+key,title,artist,year:Number(year),album:'',mbid,
    musicbrainzUrl:mbid?'https://musicbrainz.org/recording/'+mbid:search.href,
    url:null,yearStatus:'editorial'};
}
export const legacyTracks=legacyRows.map(row=>catalogTrack(row));
export const legacyDeck={id:'legacy',name:'HitsterBrainz Legacy',tracks:legacyTracks};
