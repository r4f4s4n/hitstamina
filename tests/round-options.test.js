import { test } from 'node:test';
import assert from 'node:assert/strict';
import { challengeOptions, knowledgePlayers } from '../src/components/game/roundOptions.js';

const players = [
  { id: 'active', mode: 'original', tokens: 1, cards: ['a', 'b', 'c'] },
  { id: 'claimed', mode: 'expert', tokens: 2 },
  { id: 'eligible', mode: 'pro', tokens: 1 },
  { id: 'empty', mode: 'original', tokens: 0 },
];

test('challenge choices exclude the active team, spent teams and occupied positions', () => {
  const match = { players, turn: 0, slot: 1, challenges: [{ playerId: 'claimed', slot: 3 }] };
  const choices = challengeOptions(match);
  assert.deepEqual(choices.rivals.map(p => p.id), ['eligible']);
  assert.deepEqual(choices.slots, [0, 2]);
  assert.deepEqual(challengeOptions({ ...match, challenges: [
    { playerId: 'claimed', slot: 3 }, { playerId: 'eligible', slot: 2 },
  ] }).rivals, []);
});

test('knowledge questions include Original only with tokens and Pro/Expert challengers', () => {
  const match = { players, turn: 0, tokens: true, challenges: [
    { playerId: 'claimed', slot: 3 }, { playerId: 'empty', slot: 2 },
    { playerId: 'eligible', slot: 0 },
  ] };
  assert.deepEqual(knowledgePlayers(match).map(p => p.id), ['active', 'claimed', 'eligible']);
  assert.deepEqual(knowledgePlayers({ ...match, tokens: false }).map(p => p.id), ['claimed', 'eligible']);
  assert.deepEqual(knowledgePlayers({ ...match, players: [{ id: 'coop', mode: 'coop' }], challenges: [] }), []);
});
