import { byId } from '../../timeline.js';

const yearOf = (deck, id) => byId(deck, id)?.year;
export const gapLabel = (deck, cards, i) =>
  i === 0
    ? `Antes de ${yearOf(deck, cards[0])}`
    : i === cards.length
      ? `Después de ${yearOf(deck, cards.at(-1))}`
      : `Entre ${yearOf(deck, cards[i - 1])} y ${yearOf(deck, cards[i])}`;
