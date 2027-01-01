// Keep the original deck ID in saves and shared records.
export const gizzverse = { id: 'king-gizzard', name: 'Gizzverse' };

export function updateDeckName(record) {
  return record.deckId === gizzverse.id && record.deckName !== gizzverse.name
    ? { ...record, deckName: gizzverse.name }
    : record;
}
