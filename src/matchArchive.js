export const personKey = (name) => name.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('es');
export const namesOf = (p) => Array.isArray(p?.members) ? p.members.filter(n => typeof n === 'string' && n.trim()) : [];

export function validatePeople(players) {
  const seen = new Set();
  for (const p of players) for (const name of namesOf(p)) {
    const key = personKey(name);
    if (seen.has(key)) throw Error('«' + name + '» ya figura en la partida. Usa nombres distintos.');
    seen.add(key);
  }
}
export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
export const newId = () => globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random();

export function validRecord(r) {
  return typeof r?.id === 'string' && typeof r.deckId === 'string' &&
    (r.started == null || Number.isFinite(r.started)) && (r.ended == null || Number.isFinite(r.ended)) &&
    typeof r.title === 'string' && typeof r.deckName === 'string' &&
    typeof r.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.date) &&
    Array.isArray(r.players) && r.players.length <= 10 && r.players.every(p =>
      (p?.members == null || (Array.isArray(p?.members) && p.members.every(n=>typeof n === 'string'))) &&
      typeof p?.name === 'string' && typeof p.id === 'string' && Array.isArray(p.cards) &&
      Number.isInteger(p.score) && p.score >= 0 && (p.tokens === null || Number.isInteger(p.tokens))) &&
    Array.isArray(r.sharedIds) && r.sharedIds.every(id => typeof id === 'string') &&
    (r.songs == null || (Array.isArray(r.songs) && r.songs.every(s => typeof s?.title === 'string' && typeof s.artist === 'string'))) &&
    (r.events == null || (Array.isArray(r.events) && r.events.every(e => typeof e?.type === 'string' && (!e.rivals || Array.isArray(e.rivals)))));
}

export function recordFrom(m, deck, now = Date.now()) {
  const sharedIds = m.sharedIds || [];
  const played = new Set(sharedIds);
  const songs = ['legacy','hits','generacion1966','king-gizzard'].includes(deck.id) ? undefined :
    deck.tracks.filter(t => played.has(t.id)).map(({id,title,artist,year,youtubeUrl}) => ({id,title,artist,year,youtubeUrl}));
  return {
    id:m.archiveId, title:m.title || '', date:localDay(new Date(m.started || now)),
    started:m.started, ended:now, deckId:deck.id, deckName:deck.name,
    players:m.players.map(p => ({...p, score:p.cards.length, members:namesOf(p)})),
    coop:m.coop, tokens:m.tokens, goal:m.goal, winner:m.winner, reason:m.reason,
    sharedIds, songs, events:m.events,
  };
}

// A match has one record, even when a correction reopens it and changes the winner.
export function captureFinish(before, next, now = Date.now()) {
  const m = next.match;
  if (!m?.archiveId || m === before.match) return next;
  const list = next.archive || [];
  const last = list.find(r => r.id === m.archiveId);
  if (m.phase !== 'finished') {
    return last ? { ...next, archive:list.filter(r => r !== last) } : next;
  }
  const deck = next.decks.find(d => d.id === m.deckId);
  if (!deck) return next;
  const entry = recordFrom(m, deck, last?.ended || now);
  if (last) entry.title = last.title;
  return { ...next, archive:[entry, ...list.filter(r => r !== last)] };
}

export function saveEntry(state, entry) {
  validatePeople(entry.players);
  const archive = [entry, ...(state.archive || []).filter(r => r.id !== entry.id)];
  const m = state.match;
  if (m?.archiveId !== entry.id) return { ...state, archive };
  return { ...state, archive, match:{ ...m, title:entry.title,
    players:m.players.map(p => ({ ...p, members:namesOf(entry.players.find(t => t.id === p.id)) })) } };
}

export function rematch(r) {
  const first = r.players[0];
  return { players:r.coop ? [] : r.players.map(({name,mode,color,members}) => ({name,mode,color,members})),
    coop:!!r.coop, coopName:r.coop ? first.name : '', coopColor:first.color,
    coopMembers:r.coop ? namesOf(first) : [], tokens:r.tokens !== false, goal:String(r.goal || 10) };
}

export function rankPeople(records) {
  const all = new Map();
  for (const r of [...records].sort((a,b) => a.date.localeCompare(b.date) || (a.started || 0)-(b.started || 0) || a.id.localeCompare(b.id))) {
    if (!r.winner || r.coop || !r.players.some(p => p.id === r.winner)) continue;
    const seen = new Set();
    for (const team of r.players) for (const name of namesOf(team)) {
      const key = personKey(name);
      if (seen.has(key)) continue;
      seen.add(key);
      const row = all.get(key) || {name, played:0,wins:0,run:0,best:0,partners:new Map(),rivals:new Map(),decks:new Map()};
      const won = team.id === r.winner;
      row.played++;
      row.wins += Number(won);
      row.run = won ? row.run+1 : 0;
      row.best = Math.max(row.best,row.run);
      const deck = row.decks.get(r.deckName) || {wins:0, played:0};
      deck.played++; deck.wins += Number(won);
      row.decks.set(r.deckName,deck);
      const map = won ? row.partners : row.rivals;
      for (const mate of namesOf(r.players.find(t => t.id === r.winner))) {
        const k = personKey(mate);
        if (k === key) continue;
        map.set(k,{name:mate,count:(map.get(k)?.count || 0)+1});
      }
      all.set(key,row);
    }
  }
  return [...all.values()].map(row => ({...row,rate:row.wins/row.played}));
}

export function performance(events, id) {
  const turns = events.filter(e => e.type === 'turn' && (!id || e.team === id));
  const rivals = events.filter(e => e.type === 'turn' && e.rivals?.length && (!id || e.rivals.includes(id)));
  const challenges = rivals.reduce((n,e) => n + (id ? 1 : e.rivals.length),0);
  const stolen = rivals.filter(e => e.won && e.rivals.includes(e.won) && (!id || e.won === id)).length;
  const own = events.filter(e => !id || e.team === id);
  const purchased = own.filter(e => e.type === 'buy').length;
  const answers = own.filter(e => typeof e.identity === 'boolean');
  return { turns:turns.length, correct:turns.filter(e => e.correct).length,
    answers:answers.length, known:answers.filter(e=>e.identity).length, challenges, stolen, purchased,
    earned:own.filter(e=>e.earned).length,
    spent:challenges+3*purchased+own.filter(e=>e.type === 'skip' || e.lost).length };
}

// An empty selection means the whole ranking. The shared-game
// restriction applies before counting wins, streaks and deck breakdowns.
export function filteredRanking(records, selected, sort) {
  const keys = new Set(selected.map(personKey));
  const games = keys.size>0 ? records.filter(r=>{
    const present = new Set(r.players.flatMap(namesOf).map(personKey));
    return [...keys].every(k=>present.has(k));
  }) : records;
  return rankPeople(games)
    .filter(p=>!keys.size || keys.has(personKey(p.name)))
    .sort((a,b)=>b[sort]-a[sort] || b.wins-a.wins || b.rate-a.rate || a.name.localeCompare(b.name,'es'));
}
