/**
 * Differential QA for rule-preserving refactors.
 * Run against an authorized, trusted checkout of an earlier v3 source.
 * No browser, network, storage device or music service is accessed.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as current from '../src/v3state.js';
import * as rules from '../src/timeline.js';

const previous = process.argv[2];
if (!previous) {
  console.error('Usage: node scripts/compare-state.mjs <trusted previous v3 source directory>');
  process.exit(2);
}

const previousModule = (file) =>
  import(pathToFileURL(path.resolve(previous, 'src', file)).href);
const old = await previousModule('v3state.js');
const oldRules = await previousModule('timeline.js');

const modes = [
  { players: [{ name: 'A', mode: 'original' }, { name: 'B', mode: 'original' }], goal: 5, tokens: true },
  { players: [{ name: 'A', mode: 'pro' }, { name: 'B', mode: 'expert' }], goal: 5, tokens: true },
  { players: [{ name: 'A', mode: 'original' }, { name: 'B', mode: 'original' }], goal: 5, tokens: false },
  { coop: true, coopName: 'A', goal: 5, tokens: true },
];
const decks = ['legacy', 'hits', 'generacion1966'];
const randomFrom = (seed) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

function playPair(config, deckId, seed) {
  let a = old.freshV3();
  let b = current.freshV3();
  assert.deepEqual(a, b, 'Initial catalog and defaults differ');
  a = oldRules.startMatch(a, a.decks.find((d) => d.id === deckId), config, randomFrom(seed));
  b = rules.startMatch(b, b.decks.find((d) => d.id === deckId), config, randomFrom(seed));
  const random = randomFrom(seed * 1009);
  let comparisons = 0, transitions = 0, backups = 0;

  function compare() {
    assert.deepEqual(a, b, 'Live state differs');
    const before = old.snapshot(a);
    const after = current.snapshot(b);
    assert.deepEqual(before, after, 'Serialized snapshot differs');
    assert.deepEqual(old.normalizeV3(structuredClone(before)),
      current.normalizeV3(structuredClone(after)), 'Recovered state differs');
    comparisons++;
  }

  function step(action, ...args) {
    a = oldRules[action](a, ...args);
    b = rules[action](b, ...args);
    transitions++;
    compare();
  }

  compare();
  for (let n = 0; n < 60 && a.match.phase !== 'finished'; n++) {
    const m = a.match;
    switch (m.phase) {
      case 'warmup':
        if (random() < .15) step('replaceWarmupCard');
        else step('revealWarmup');
        break;
      case 'warmupReveal':
        step('resolveWarmup', random() > .5);
        break;
      case 'place':
        if (random() < .15) step('skipCard', true);
        else if (random() < .1 && m.players[m.turn].tokens >= 3 && !m.coop)
          step('buyCard', m.players[m.turn].id);
        else step('lockSlot', Math.floor(random() * (m.players[m.turn].cards.length + 1)));
        break;
      case 'challenge': {
        const rival = m.players.find((p) => p.id !== m.players[m.turn].id && p.tokens > 0);
        if (rival && random() < .5) step('addChallenge', rival.id, m.slot === 0 ? 1 : 0);
        step('revealCard');
        break;
      }
      case 'reveal':
        step('resolveCard', Object.fromEntries(m.players.map((p) => [p.id, {
          identity: random() > .3, year: random() > .3,
        }])));
        break;
      case 'result':
        step('nextTurn');
        break;
      default:
        throw Error('Unexpected game phase: ' + m.phase);
    }
    if (n % 7 === 0) {
      assert.deepEqual(old.importV3(current.exportV3(b)),
        current.importV3(old.exportV3(a)), 'Cross-version backup differs');
      backups++;
    }
  }
  return { comparisons, transitions, backups };
}

const totals = { games: 0, transitions: 0, comparisons: 0, backups: 0 };
for (const [mode, config] of modes.entries()) {
  for (const deckId of decks) {
    for (let seed = 1; seed <= 5; seed++) {
      try {
        const counts = playPair(config, deckId, seed);
        totals.games++;
        for (const key of Object.keys(counts)) totals[key] += counts[key];
      } catch (error) {
        console.error('Differential regression:', { mode, deckId, seed });
        throw error;
      }
    }
  }
}
console.log('Equivalent game state and backup results:', JSON.stringify(totals));
