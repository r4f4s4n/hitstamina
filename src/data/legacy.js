import { legacyRows, references } from './legacy-records.js';
import { extra as hitsRows } from './hits-records.js';
import { extra as generacionRows } from './generacion-records.js';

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
// Keep the title lookup for the original selections independent of the shared additions.
// Each recording keeps its existing ID and URL. History is shared across decks.
export const hitsExtras = hitsRows.map(row => catalogTrack(row, 'hits'));
export const generacionExtras = generacionRows.map(row => catalogTrack(row, 'gen1966'));
export const legacyDeck = {
  id: 'legacy',
  name: 'Legacy',
  tracks: [...legacyTracks, ...hitsExtras, ...generacionExtras],
};
