import { recordFrom } from './matchArchive.js';

const key = 'legacy-20261231-';
export function inspectGames(state) {
  const m = state.match;
  if (state.archive?.some(r => r.id.startsWith(key))) return {error:'La recuperación ya está guardada. Puedes editarla en el histórico.'};
  if (!m || m.archiveId || m.deckId !== 'generacion1966' || m.coop)
    return {error:'No se encuentra una partida antigua de Generación 66 en este navegador. Comprueba el dispositivo y el perfil utilizados.'};
  const deck = state.decks.find(d=>d.id===m.deckId);
  const ids = state.history[m.deckId] || [];
  // The old deal marked one seed per team, in team order, before any turn.
  // Cards are subsequently sorted by year, so use the log, not cards[0].
  const owned = new Set(m.players.flatMap(p=>p.cards));
  const cut = ids.findIndex(id => owned.has(id));
  const block = m.players.every((p,i) => p.cards.includes(ids[cut+i]));
  const pile = new Set(m.pile);
  const suffix = ids.slice(cut);
  const currentKnown = ids.includes(m.current);
  const played = suffix.length - m.players.length;
  const split = cut >= 2 && block && !m.sharedIds &&
    [334, deck.tracks.length].includes(ids.length + pile.size + Number(!currentKnown)) &&
    !ids.some(id => pile.has(id)) && played >= m.round-1 &&
    (!m.result || currentKnown) && (m.resolved || []).every(id => suffix.includes(id));
  return { m, deck, ids, cut, split, known:[...owned], suffix };
}

export function recoveredEntries(state, both) {
  const {m,deck,ids,cut,split,known,suffix} = inspectGames(state);
  if (!m || (both && !split)) throw Error('No hay datos suficientes para separar las partidas.');
  const latest = recordFrom(m,deck);
  const second = { ...latest,id:key+'2',title:'Nochevieja · Segunda partida',date:'2026-12-31',
    started:null,ended:null,recovered:true,partial:!both,sharedIds:both ? suffix : known,
    reason:m.phase === 'finished' ? m.reason : 'partial',winner:m.phase === 'finished' ? m.winner : null };
  if (!both) return [second];
  return [second,{id:key+'1',title:'Nochevieja · Primera partida',date:second.date,deckId:deck.id,
    deckName:deck.name,sharedIds:ids.slice(0,cut),players:[],winner:null,manual:true,recovered:true}];
}
