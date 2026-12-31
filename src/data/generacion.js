import {legacyTracks,generacionExtras} from './legacy.js';
import {hitsDeck} from './hits.js';
import {selection} from './generacion-records.js';

const byTitle=new Map([...legacyTracks,...hitsDeck.tracks].map(t=>[t.title,t]));
const selected=selection.map(title=>{
 const track=byTitle.get(title);
 if(!track)throw new Error('Missing Generación 66 track: '+title);
 return track;
});
export const generacionDeck={id:'generacion1966',name:'Generación 66',tracks:[...selected,...generacionExtras]};
