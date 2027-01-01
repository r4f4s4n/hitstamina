import { namesOf, personKey, performance } from './matchArchive.js';

export const elapsed = r => r.started && r.ended ? Math.max(0, r.ended-r.started) : 0;
const decade = year => Math.floor(year/10)*10;

export function archiveStats(records,decks) {
  const catalogs=new Map(decks.map(d=>[d.id,new Map(d.tracks.map(t=>[t.id,t]))]));
  const people=new Set(), usage=new Map(), years=new Map();
  const bucket=year=>{
    const key=decade(year);
    if (!years.has(key)) years.set(key,{year:key,songs:0,turns:0,hits:0});
    return years.get(key);
  };
  let songs=0, dated=0, withList=0, cards=0, wins=0, timed=0, time=0, logged=0;
  let longest=null, closest=null, margin=Infinity;
  const events=[];
  for (const r of records) {
    for (const player of r.players) {
      namesOf(player).forEach(n=>people.add(personKey(n)));
      cards+=player.score;
    }
    const deck=usage.get(r.deckId) || {id:r.deckId,name:r.deckName,count:0};
    deck.count++;
    usage.set(r.deckId,deck);
    if (r.winner) wins++;
    if (r.winner && !r.coop && r.players.length>1) {
      const scores=r.players.map(p=>p.score).sort((a,b)=>b-a);
      const gap=scores[0]-scores[1];
      if (gap<margin) { closest=r; margin=gap; }
    }
    if (r.started && r.ended && r.ended>=r.started) {
      time+=elapsed(r);
      timed++;
      if (!longest || elapsed(r)>elapsed(longest)) longest=r;
    }
    if (r.sharedIds.length) withList++;
    songs+=r.sharedIds.length;
    const tracks=r.songs ? new Map(r.songs.map(t=>[t.id,t])) : catalogs.get(r.deckId);
    for (const id of r.sharedIds) {
      const year=tracks?.get(id)?.year;
      if (Number.isInteger(year)) { bucket(year).songs++; dated++; }
    }
    if (r.events?.length) logged++;
    for (const e of r.events || []) {
      events.push(e);
      if (e.type==='turn' && Number.isInteger(e.year)) {
        const d=bucket(e.year);
        d.turns++;
        if (e.correct) d.hits++;
      }
    }
  }
  return {total:records.length,people:people.size,songs,dated,withList,cards,wins,timed,time,longest,closest,margin,logged,
    play:performance(events),skips:events.filter(e=>e.type==='skip').length,
    usage:[...usage.values()].sort((a,b)=>b.count-a.count),
    decades:[...years.values()].sort((a,b)=>a.year-b.year)};
}
