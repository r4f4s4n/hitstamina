import { activePlayer } from '../../timeline.js';

// Presentation selectors only: timeline.js revalidates every action.
export function challengeOptions(match) {
  const rivals = match.players.filter(
    (p) =>
      p.id !== activePlayer(match).id &&
      p.tokens > 0 &&
      !match.challenges.some((c) => c.playerId === p.id),
  );
  const slots = Array.from({ length: activePlayer(match).cards.length + 1 }, (_, i) => i).filter(
    (i) => i !== match.slot && !match.challenges.some((c) => c.slot === i),
  );
  return { rivals, slots };
}

export function knowledgePlayers(match) {
  return [
    activePlayer(match),
    ...match.challenges.map((c) => match.players.find((p) => p.id === c.playerId)),
  ].filter(
    (p) =>
      p.mode === 'pro' ||
      p.mode === 'expert' ||
      (p.id === activePlayer(match).id && p.mode === 'original' && match.tokens),
  );
}
