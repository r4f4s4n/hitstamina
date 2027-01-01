import { playable, validUndo } from './timeline.js';
import { assignPlayerColors } from './playerColors.js';
import { record, text } from './stateShape.js';

/** Validate a saved match and reconcile used cards without mutating its inputs. */
export function recoverMatch(m, decks, history) {
  if (!record(m)) return null;
  const d = decks.find((d) => d.id === m.deckId);
  if (
    !d ||
    !Array.isArray(m.players) ||
    m.players.length < 1 ||
    m.players.length > 10 ||
    !Array.isArray(m.pile) ||
    !['warmup', 'warmupReveal', 'place', 'challenge', 'reveal', 'result', 'finished'].includes(m.phase) ||
    !Number.isInteger(m.turn) ||
    !m.players[m.turn] ||
    !Number.isInteger(m.goal) ||
    m.goal < 3 ||
    m.goal > 15
  )
    return null;
  const ids = new Map(d.tracks.filter(playable).map((t) => [t.id, t]));
  if (
    typeof m.coop !== 'boolean' ||
    (m.coop ? m.players.length !== 1 : m.players.length < 2) ||
    typeof m.tokens !== 'boolean' ||
    !Number.isInteger(m.round) ||
    m.round < 1
  )
    return null;
  const playerIds = new Set(),
    cardIds = new Set();
  for (const p of m.players) {
    if (
      !record(p) ||
      !text(p.id) ||
      playerIds.has(p.id) ||
      !text(p.name) ||
      !['original', 'pro', 'expert', 'coop'].includes(p.mode) ||
      m.coop !== (p.mode === 'coop') ||
      !Number.isInteger(p.tokens) ||
      p.tokens < 0 ||
      p.tokens > 5 ||
      !Array.isArray(p.cards) ||
      !p.cards.length ||
      p.cards.length > m.goal
    )
      return null;
    playerIds.add(p.id);
    let prev = -Infinity;
    for (const id of p.cards) {
      if (!ids.has(id) || cardIds.has(id) || ids.get(id).year < prev) return null;
      prev = ids.get(id).year;
      cardIds.add(id);
    }
  }
  if (
    !ids.has(m.current) ||
    m.pile.some((id) => !ids.has(id) || cardIds.has(id) || id === m.current) ||
    new Set(m.pile).size !== m.pile.length
  )
    return null;
  if (!['result', 'finished'].includes(m.phase) && cardIds.has(m.current)) return null;
  if (['warmup', 'warmupReveal'].includes(m.phase) && (
    m.coop || !m.tokens || m.round !== 1 || m.players[m.turn].mode !== 'original' ||
    m.slot !== null || m.result !== null || m.winner !== null || m.reason !== null ||
    !Array.isArray(m.challenges) || m.challenges.length ||
    m.players.some((p, i) => p.cards.length !== 1 ||
      (p.mode === 'original' && (i >= m.turn ? p.tokens !== 1 : ![1, 2].includes(p.tokens))))
  )) return null;
  if (
    ['challenge', 'reveal'].includes(m.phase) &&
    (!Number.isInteger(m.slot) || m.slot < 0 || m.slot > m.players[m.turn].cards.length)
  )
    return null;
  if (
    !Array.isArray(m.challenges) ||
    m.challenges.some(
      (c) =>
        !record(c) ||
        !playerIds.has(c.playerId) ||
        c.playerId === m.players[m.turn].id ||
        !Number.isInteger(c.slot) ||
        c.slot < 0 ||
        c.slot > m.players[m.turn].cards.length,
    ) ||
    new Set(m.challenges.map((c) => c.playerId)).size !== m.challenges.length ||
    new Set(m.challenges.map((c) => c.slot)).size !== m.challenges.length
  )
    return null;
  if (m.winner !== null && !playerIds.has(m.winner)) return null;
  if (
    m.result !== null &&
    (!record(m.result) ||
      m.result.trackId !== m.current ||
      (m.result.wonBy !== null && !playerIds.has(m.result.wonBy)))
  )
    return null;
  // Reconcile visible cards and revealed songs after partial persistence.
  const used = new Set(history[d.id] || []);
  for (const id of cardIds) used.add(id);
  if (['reveal', 'result'].includes(m.phase) || m.result?.trackId === m.current)
    used.add(m.current);
  // Ignore corrupt correction data without losing an otherwise playable save.
  const hidden = new Set(m.pile);
  if (!m.result) hidden.add(m.current);
  const resolved = Array.isArray(m.resolved)
    ? [...new Set(m.resolved.filter((id) => ids.has(id) && used.has(id) && !hidden.has(id)))]
    : m.result ? [m.result.trackId] : [];
  const match = { ...m, resolved, players: assignPlayerColors(m.players) };
  if (!Array.isArray(m.events) || !m.events.every(e => typeof e?.type === 'string' && (!e.rivals || Array.isArray(e.rivals))))
    delete match.events;
  if (typeof m.archiveId !== 'string' || !Number.isFinite(m.started)) delete match.archiveId;
  if (Array.isArray(m.sharedIds))
    match.sharedIds = [...new Set(m.sharedIds.filter((id) => ids.has(id) && used.has(id) && !m.pile.includes(id)))];
  else delete match.sharedIds;
  if (!validUndo(match) || match.players.some((p) => p.cards.length === 1 && p.cards[0] === m.undo.id))
    match.undo = null;
  return {
    match,
    usedIds: [...used],
  };
}
