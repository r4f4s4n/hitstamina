import { newId, namesOf, validatePeople } from './matchArchive.js';
import { shuffle } from './game.js';
import { playbackLink } from './youtube.js';
import { assignPlayerColors } from './playerColors.js';
import { resolveTeamNames } from './teamNames.js';
import { deckKeys, consumeReplay, usedForDeck, historyForState, rememberSong, uniqueUnplayed, songAliases, songIsUsed } from './globalHistory.js';

const log = (m, event) => m.events ? [...m.events,event] : undefined;
export const MODES = { original: 'Original', pro: 'Pro', expert: 'Experto', coop: 'Cooperativo' };
export const playable = (track) => Number.isInteger(track.year) && track.year >= 1000;
export const pending = (state, deck) => {
  return uniqueUnplayed(deck.tracks.filter((t) => playable(t) && playbackLink(t).direct), deckKeys(state, deck));
};
export const deckFor = (state) => state.decks.find((d) => d.id === state.match?.deckId);
export const byId = (deck, id) => deck?.tracks.find((t) => t.id === id);
/** Keep the current turn intact; remove consumed/duplicate future reservations. */
export function pruneMatchPile(state) {
  const match = state.match, deck = deckFor(state);
  if (!match || !deck) return state;
  const indexed = new Map(deck.tracks.map((t) => [t.id, t]));
  const keys = deckKeys(state, deck);
  const current = indexed.get(match.current);
  if (current) for (const key of songAliases(current)) keys.add(key);
  const pile = uniqueUnplayed(match.pile.map((id) => indexed.get(id))
    .filter((t) => t && playable(t) && playbackLink(t).direct), keys).map((t) => t.id);
  if (pile.length === match.pile.length) return state;
  return { ...state, match: { ...match, pile } };
}

/** A formerly per-deck save may reserve a current card already played elsewhere.
 * Keep a card already opened/revealed in this turn, but replace an untouched
 * reservation without consuming it here, moving turns, or charging tokens. */
export function reconcileMatchHistory(state) {
  state = pruneMatchPile(state);
  const match = state.match, deck = deckFor(state);
  if (!match || !deck || !['warmup', 'warmupReveal', 'place', 'challenge'].includes(match.phase))
    return state;
  const current = byId(deck, match.current);
  if (!current || match.keepCurrent === match.current || (state.history[deck.id] || []).includes(current.id) ||
      !songIsUsed(deckKeys(state, deck), current)) return state;
  const [replacement, ...pile] = match.pile;
  const players = match.phase === 'challenge'
    ? match.players.map((player) => match.challenges.some((c) => c.playerId === player.id)
      ? { ...player, tokens: Math.min(5, player.tokens + 1) } : player)
    : match.players;
  return { ...state, match: {
    ...match, players, current: replacement ?? match.current, pile,
    phase: replacement ? (match.phase === 'challenge' ? 'place' : match.phase) : 'finished',
    slot: null, challenges: [], result: null,
    winner: null, reason: replacement ? null : 'exhausted',
  } };
}
/** A match reserves its current song, undealt pile and every team's cards,
 * including the hidden opening cards before the warmup reveals them. */
export function matchReferencesTrack(match, deckId, trackId) {
  return Boolean(
    match?.deckId === deckId &&
      (match.current === trackId ||
        match.pile.includes(trackId) ||
        match.resolved?.includes(trackId) ||
        match.sharedIds?.includes(trackId) ||
        match.players.some((player) => player.cards.includes(trackId))),
  );
}
export const activePlayer = (match) => match.players[match.turn];
export const isWarmup = (match) => ['warmup', 'warmupReveal'].includes(match?.phase);
export const warmupEligible = (match, player) => match.tokens && !match.coop && player.mode === 'original';
export const activeSongId = (match) => isWarmup(match) ? activePlayer(match).cards[0] : match?.current;
// Seed cards are reserved at deal time, but only appear in the visible score
// after their team has completed the opening question.
export const visibleCardCount = (match, player, index) =>
  isWarmup(match) && index >= match.turn && warmupEligible(match, player) ? 0 : player.cards.length;
const oldestTurn = (players, deck) => players.reduce(
  (best, p, i) => byId(deck, p.cards[0]).year < byId(deck, players[best].cards[0]).year ? i : best, 0,
);
export const validSlot = (cards, slot, track, deck) => {
  if (!Number.isInteger(slot) || slot < 0 || slot > cards.length || !playable(track)) return false;
  const left = slot ? byId(deck, cards[slot - 1])?.year : -Infinity;
  const right = slot < cards.length ? byId(deck, cards[slot])?.year : Infinity;
  return left <= track.year && track.year <= right;
};
const ordered = (cards, track, deck) => {
  const i = cards.findIndex((id) => byId(deck, id).year > track.year);
  return i < 0 ? [...cards, track.id] : [...cards.slice(0, i), track.id, ...cards.slice(i)];
};
// Shared match history is distinct from deck consumption. Hidden reserves and
// technical skips must never be exported merely because they are unavailable.
function recordPlayed(m, id) {
  if (!m.sharedIds || m.sharedIds.includes(id)) return m;
  return { ...m, sharedIds: [...m.sharedIds, id] };
}
export function markUsed(state, id = activeSongId(state.match), share = true) {
  const deck = deckFor(state);
  const track = byId(deck, id);
  if (!track) return state;
  const globalHistory = rememberSong(historyForState(state), track);
  const usedHere = state.history[deck.id] || [];
  const match = share ? recordPlayed(state.match, id) : state.match;
  const replays = consumeReplay(state.replays, state.decks, globalHistory, track);
  if (replays === state.replays && match === state.match && usedHere.includes(id) && globalHistory === state.globalHistory) return state;
  return {
    ...state,
    globalHistory, match, replays,
    // Preserve provenance for legacy backup/recovery. The global list governs draws.
    history: usedHere.includes(id) ? state.history : { ...state.history, [deck.id]: [...usedHere, id] },
  };
}
const tokensFor = (mode, enabled) =>
  mode === 'coop' ? 5 : mode === 'expert' ? 3 : mode === 'pro' ? 5 : enabled ? 1 : 0;
export function startMatch(state, deck, config, random = Math.random) {
  const coop = config.coop === true;
  const input = coop ? [{ name: config.coopName, mode: 'coop', color: config.coopColor, members:config.coopMembers }] : config.players;
  if (!Array.isArray(input) || input.length < (coop ? 1 : 2) || input.length > 10)
    throw Error('Elige entre 2 y 10 equipos.');
  validatePeople(input);
  const goal = Number(config.goal || 10);
  if (!Number.isInteger(goal) || goal < 3 || goal > 15) throw Error('Objetivo no válido.');
  const ids = shuffle(
    pending(state, deck)
      .map((t) => t.id),
    random,
  );
  if (ids.length < input.length + goal - 1)
    throw Error('No quedan suficientes canciones con año y enlace directo para iniciar esta partida.');
  const names = resolveTeamNames(input.map((p) => p.name), random);
  const players = assignPlayerColors(input).map((p, i) => {
    const mode = coop
      ? 'coop'
      : ['original', 'pro', 'expert'].includes(p.mode)
        ? p.mode
        : 'original';
    return {
      id: 'p' + i,
      name: names[i],
      members:namesOf(p),
      mode,
      color: p.color,
      tokens: tokensFor(mode, config.tokens !== false),
      cards: [ids[i]],
    };
  });
  const firstWarmup = config.tokens !== false && !coop
    ? players.findIndex((p) => p.mode === 'original')
    : -1;
  const turn = firstWarmup >= 0 ? firstWarmup : oldestTurn(players, deck);
  const match = {
    archiveId:newId(), started:Date.now(), events:[],
    deckId: deck.id,
    players,
    turn,
    goal,
    coop,
    tokens: config.tokens !== false,
    pile: ids.slice(players.length + 1),
    current: ids[players.length],
    phase: firstWarmup >= 0 ? 'warmup' : 'place',
    slot: null,
    challenges: [],
    result: null,
    winner: null,
    reason: null,
    round: 1,
    sharedIds: firstWarmup >= 0 ? [] : players.map(p => p.cards[0]),
    resolved: [],
    undo: null,
  };
  let next = { ...state, selectedId: deck.id, match };
  for (const p of players) next = markUsed(next, p.cards[0], false);
  return next;
}
// Card zero is played only for Original teams using tokens. No timeline
// placement or challenge is possible until all eligible teams have answered.
export function revealWarmup(state) {
  const m = state.match;
  if (m?.phase !== 'warmup') return state;
  const used = markUsed(state);
  return { ...used, match: { ...used.match, phase: 'warmupReveal' } };
}
export function resolveWarmup(state, correct) {
  const m = state.match, deck = deckFor(state);
  if (m?.phase !== 'warmupReveal' || !deck || typeof correct !== 'boolean') return state;
  const players = m.players.map((p, i) => i === m.turn && correct
    ? { ...p, tokens: Math.min(5, p.tokens + 1) } : p);
  const next = players.findIndex((p, i) => i > m.turn && warmupEligible(m, p));
  const ready = next >= 0 ? m : players.reduce((acc,p) => recordPlayed(acc, p.cards[0]), m);
  return { ...state, match: { ...ready, players,
    events:log(m,{type:'opening',team:activePlayer(m).id,identity:correct,earned:correct}), turn: next >= 0 ? next : oldestTurn(players, deck),
    phase: next >= 0 ? 'warmup' : 'place' } };
}
export function replaceWarmupCard(state) {
  state = pruneMatchPile(state);
  const m = state.match;
  if (m?.phase !== 'warmup' || !m.pile.length) return state;
  const id = m.pile[0];
  const players = m.players.map((p, i) => i === m.turn ? { ...p, cards: [id] } : p);
  // A failed recording counts as used, just like technical skips in normal rounds.
  return markUsed({ ...state, match: { ...m, players, pile: m.pile.slice(1) } }, id, false);
}
export function lockSlot(state, slot) {
  const m = state.match;
  if (
    m?.phase !== 'place' ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot > activePlayer(m).cards.length
  )
    return state;
  return { ...state, match: { ...m, slot, phase: 'challenge' } };
}
export function undoSlot(state) {
  const m = state.match;
  if (m?.phase !== 'challenge' || m.challenges.length) return state;
  return { ...state, match: { ...m, slot: null, phase: 'place' } };
}
export function addChallenge(state, playerId, slot) {
  const m = state.match;
  if (
    m?.phase !== 'challenge' ||
    m.coop ||
    playerId === activePlayer(m).id ||
    slot === m.slot ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot > activePlayer(m).cards.length ||
    m.challenges.some((c) => c.playerId === playerId || c.slot === slot)
  )
    return state;
  const p = m.players.find((p) => p.id === playerId);
  if (!p || p.tokens < 1) return state;
  return {
    ...state,
    match: {
      ...m,
      players: m.players.map((x) => (x.id === playerId ? { ...x, tokens: x.tokens - 1 } : x)),
      challenges: [...m.challenges, { playerId, slot }],
    },
  };
}
export function revealCard(state) {
  const m = state.match;
  if (m?.phase !== 'challenge') return state;
  const used = markUsed(state);
  return { ...used, match: { ...used.match, phase: 'reveal' } };
}
const knowledgeOk = (mode, k) =>
  mode === 'original' ||
  mode === 'coop' ||
  (k?.identity === true && (mode !== 'expert' || k?.year === true));
const finish = (m, winner, reason) => ({ ...m, phase: 'finished', winner, reason });
const winnerOf = (m) => m.players.find((p) => p.cards.length >= m.goal);
export function resolveCard(state, knowledge = {}) {
  const m = state.match,
    deck = deckFor(state);
  if (m?.phase !== 'reveal' || !deck) return state;
  const track = byId(deck, m.current),
    player = activePlayer(m);
  const correctSlot = validSlot(player.cards, m.slot, track, deck);
  const playerWon = correctSlot && knowledgeOk(player.mode, knowledge[player.id]);
  const stealer = playerWon
    ? null
    : m.challenges.find(
        (c) =>
          validSlot(player.cards, c.slot, track, deck) &&
          knowledgeOk(m.players.find((p) => p.id === c.playerId).mode, knowledge[c.playerId]),
      );
  const wonBy = playerWon ? player.id : stealer?.playerId || null;
  let players = m.players.map((p) => {
    const token =
      p.id === player.id && p.mode === 'original' && m.tokens && knowledge[p.id]?.identity === true
        ? Math.min(5, p.tokens + 1)
        : p.tokens;
    return {
      ...p,
      tokens: m.coop && !wonBy ? Math.max(0, token - 1) : token,
      cards: p.id === wonBy ? ordered(p.cards, track, deck) : p.cards,
    };
  });
  let next = {
    ...m,
    players,
    phase: 'result',
    events:log(m, {type:'turn', team:player.id, song:track.id, year:track.year, correct:correctSlot, won:wonBy,
      rivals:m.challenges.map(c=>c.playerId), earned:players[m.turn].tokens > player.tokens,
      lost:m.coop && !wonBy, identity:!m.coop && (player.mode !== 'original' || m.tokens)
        ? knowledge[player.id]?.identity === true : null}),
    resolved: [...(m.resolved || []), track.id],
    // Challenges already cost one token. Rebuild the balances before placement.
    undo: {
      id: track.id, turn: m.turn, round: m.round,
      tokens: m.players.map((p) => p.tokens + Number(m.challenges.some((c) => c.playerId === p.id))),
    },
    result: { wonBy, correctSlot, playerWon, trackId: track.id },
  };
  const winner = winnerOf(next);
  if (winner) next = finish(next, winner.id, 'goal');
  else if (m.coop && !players[0].tokens) next = finish(next, null, 'tokens');
  return { ...state, match: next };
}
function drawNext(state, nextTurn) {
  state = pruneMatchPile(state);
  const m = state.match;
  if (!m.pile.length) return { ...state, match: finish(m, null, 'exhausted') };
  return {
    ...state,
    match: {
      ...m,
      turn: nextTurn,
      current: m.pile[0],
      pile: m.pile.slice(1),
      phase: 'place',
      slot: null,
      challenges: [],
      result: null,
      round: m.round + 1,
    },
  };
}
export function nextTurn(state) {
  const m = state.match;
  if (m?.phase !== 'result') return state;
  return drawNext(state, (m.turn + 1) % m.players.length);
}
// Skipping with a token replaces the card during the same turn. A technical
// failure can be reported separately and never charges a token.
export function skipCard(state, technical = false) {
  const m = state.match,
    p = m && activePlayer(m);
  if (m?.phase !== 'place' || (!technical && (m.coop || p.tokens < 1))) return state;
  let next = markUsed(state, m.current, !technical);
  if (!technical)
    next = {
      ...next,
      match: {
        ...next.match,
        players: m.players.map((x) => (x.id === p.id ? { ...x, tokens: x.tokens - 1 } : x)),
      },
    };
  return drawNext({ ...next, match: { ...next.match, events:technical ? m.events : log(m,{type:'skip',team:p.id}), undo: null } }, m.turn);
}
export function buyCard(state, playerId) {
  state = pruneMatchPile(state);
  const m = state.match,
    deck = deckFor(state),
    p = m?.players.find((x) => x.id === playerId);
  if (m?.phase !== 'place' || m.coop || !p || p.tokens < 3 || !m.pile.length) return state;
  const track = byId(deck, m.pile[0]);
  let next = markUsed(state, track.id);
  const players = m.players.map((x) =>
    x.id === p.id ? { ...x, tokens: x.tokens - 3, cards: ordered(x.cards, track, deck) } : x,
  );
  const updated = { ...next.match, players, events:log(m,{type:'buy',team:p.id}), pile: m.pile.slice(1),
    resolved: [...(m.resolved || []), track.id], undo: null };
  const winner = winnerOf(updated);
  return { ...next, match: winner ? finish(updated, winner.id, 'goal') : updated };
}
export function endMatch(state) {
  const m = state.match;
  return !m || m.phase === 'finished' ? state : { ...state, match: finish(m, null, 'ended') };
}
export function resetDeck(state, deckId) {
  const deck = state.decks.find(d => d.id === deckId);
  if (!deck || !usedForDeck(state, deck).size) return state;
  const globalHistory = historyForState(state);
  const history = { ...state.history };
  delete history[deckId];
  const ids = [...usedForDeck({ ...state, replays: {} }, deck)];
  return {
    ...state, history, globalHistory,
    replays: { ...state.replays, [deckId]: ids },
    match: state.match?.deckId === deckId ? null : state.match,
  };
}

export function clearHistory(state) {
  return { ...state, history: {}, globalHistory: [], replays: {}, match: null };
}

export function canCorrect(m) {
  return ['place', 'result'].includes(m?.phase) ||
    (m?.phase === 'finished' && ['goal', 'tokens', 'exhausted'].includes(m.reason));
}

// A correction can decide a match or reopen one. A manual end stays final.
function corrected(state, players, result = state.match.result) {
  const m = state.match;
  const winner = players.find((p) => p.cards.length >= m.goal);
  const reason = winner ? 'goal' : m.coop && !players[0].tokens ? 'tokens' :
    m.reason === 'exhausted' || m.wasExhausted ? 'exhausted' : null;
  return { ...state, match: {
    ...m, players, result, reason, events:log(m,{type:'correction'}), winner: winner?.id ?? null,
    phase: reason ? 'finished' : result ? 'result' : 'place',
    wasExhausted: Boolean(m.wasExhausted || m.reason === 'exhausted'),
    // Previously chosen slots may no longer exist after a transfer.
    challenges: [], slot: null,
  } };
}

export function correctCard(state, id, owner) {
  const m = state.match;
  if (!canCorrect(m) || !m.resolved?.includes(id) ||
      (owner !== null && !m.players.some((p) => p.id === owner))) return state;
  const previous = m.players.find((p) => p.cards.includes(id));
  if ((previous?.id ?? null) === owner || previous?.cards.length === 1) return state;
  const deck = deckFor(state);
  const track = byId(deck, id);
  if (!track || m.pile.includes(id) || (id === m.current && !m.result)) return state;
  const players = m.players.map((p) => {
    if (p === previous) return { ...p, cards: p.cards.filter((card) => card !== id) };
    if (p.id === owner) return { ...p, cards: ordered(p.cards, track, deck) };
    return p;
  });
  const result = m.result?.trackId === id
    ? { ...m.result, wonBy: owner, playerWon: owner === activePlayer(m).id }
    : m.result;
  const next = corrected(state, players, result);
  if (next.match.events) next.match.events = next.match.events.map(e =>
    e.type === 'turn' && e.song === id ? {...e,won:owner} : e);
  return next;
}

export const hasTokens = (m, p) => m.tokens || p.mode !== 'original';
export function correctTokens(state, balances) {
  const m = state.match;
  if (!canCorrect(m) || !Array.isArray(balances) || balances.length !== m.players.length ||
      m.players.some((p, i) => !Number.isInteger(balances[i]) || balances[i] < 0 ||
        balances[i] > 5 || (!hasTokens(m, p) && balances[i] !== p.tokens))) return state;
  return corrected(state, m.players.map((p, i) => ({ ...p, tokens: balances[i] })));
}

export function validUndo(m) {
  const u = m.undo;
  if (!u || !u.id || u.id !== m.resolved?.at(-1) || !Number.isInteger(u.turn) ||
      !m.players[u.turn] || !Number.isInteger(u.round) || u.round < 1 ||
      !Array.isArray(u.tokens) || u.tokens.length !== m.players.length ||
      u.tokens.some((n, i) => !Number.isInteger(n) || n < 0 || n > 5 ||
        (!hasTokens(m, m.players[i]) && n !== 0))) return false;
  return m.result
    ? u.id === m.current && u.turn === m.turn && u.round === m.round
    : u.id !== m.current && u.round + 1 === m.round && (u.turn + 1) % m.players.length === m.turn;
}

export function undoTurn(state) {
  const m = state.match;
  if (!canCorrect(m) || !validUndo(m)) return state;
  const u = m.undo;
  return { ...state, match: {
    ...m, events:m.events?.filter(e=>e.type !== 'turn' || e.song !== u.id),
    turn: u.turn, round: u.round, current: u.id,
    pile: m.result ? m.pile : [m.current, ...m.pile],
    players: m.players.map((p, i) => ({
      ...p, tokens: u.tokens[i], cards: p.cards.filter((id) => id !== u.id),
    })),
    phase: 'place', slot: null, challenges: [], result: null, winner: null, reason: null,
    undo: null, resolved: m.resolved.slice(0, -1), wasExhausted: false,
  } };
}
