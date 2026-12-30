import {legacyTracks,catalogTrack} from './legacy.js';
import {hitsDeck} from './hits.js';
import {selection,extra} from './generacion-records.js';

const byTitle=new Map([...legacyTracks,...hitsDeck.tracks].map(t=>[t.title,t]));
const selected=selection.map(title=>{
 const track=byTitle.get(title);
 if(!track)throw new Error('Missing Generación 66 track: '+title);
 return track;
});
const additions=extra.map(row=>catalogTrack(row,'gen1966'));
export const generacionDeck={id:'generacion1966',name:'Generación 66',tracks:[...selected,...additions]};
