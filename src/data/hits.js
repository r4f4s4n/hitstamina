import { legacyTracks,catalogTrack } from './legacy.js';
import { selection,extra } from './hits-records.js';

const byTitle=new Map(legacyTracks.map(t=>[t.title,t]));
const selected=selection.map(title=>{
 const track=byTitle.get(title);
 if(!track)throw new Error('Missing curated track: '+title);
 return track;
});
const additions=extra.map(row=>catalogTrack(row,'hits'));
export const hitsDeck={id:'hits',name:'Hits',tracks:[...selected,...additions]};
export const hostTrack=id=>legacyTracks.find(t=>t.id===id)||hitsDeck.tracks.find(t=>t.id===id);
