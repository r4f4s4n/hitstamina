import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEAM_NAMES, availableTeamNames, randomTeamName, teamLabel, teamShortLabel, resolveTeamNames } from '../src/teamNames.js';
import { freshV3, snapshot, normalizeV3, exportV3, importV3 } from '../src/v3state.js';
import { startMatch } from '../src/timeline.js';

test('all 41 supplied names are distinct and available; draws use remaining names', () => {
  assert.equal(TEAM_NAMES.length, 41);
  assert.equal(new Set(TEAM_NAMES).size, 41);
  assert.equal(randomTeamName([], () => 0), 'Sin-fonía');
  assert.equal(randomTeamName([], () => 0.99999), 'Politonos');
  const used = [];
  for (let i = 0; i < 10; i++) used.push(randomTeamName(used, () => 0));
  assert.deepEqual(used, TEAM_NAMES.slice(0, 10));
  assert.equal(availableTeamNames(used).length, 31);
  assert.ok(!availableTeamNames([' EQUIPO   pata negra ']).includes('Pata Negra'));
});

test('team display prefix is applied once, including legacy names', () => {
  assert.equal(teamLabel('King Gizzard & The Quiz Wizard'), 'Equipo King Gizzard & The Quiz Wizard');
  assert.equal(teamLabel('Equipo Pata Negra'), 'Equipo Pata Negra');
  assert.equal(teamShortLabel('Equipo Pata Negra'), 'Pata Negra');
  assert.equal(teamShortLabel('Jugador 2'), '2');
  assert.equal(teamShortLabel('Las Yurenas del Espacio'), 'Las Yurenas del Espacio');
  assert.equal(teamLabel('Jugador 2'), 'Equipo 2');
  assert.equal(teamLabel('Equipo'), 'Equipo');
});

test('names reserve explicit choices before drawing names for blank entries', () => {
  assert.deepEqual(resolveTeamNames(['', ' EQUIPO Sin-fonía ', 'Mi grupo', ''], () => 0),
    ['Pata Negra', 'Sin-fonía', 'Mi grupo', 'Los Paco de Lujo']);
  assert.throws(() => resolveTeamNames(['Pata Negra', ' equipo PATA   NEGRA ']), /nombre distinto/);
});

test('competitive and cooperative names survive save, reload and backup', () => {
  const state = freshV3(), deck = state.decks[1];
  const s = startMatch(state, deck, { players: [
    { name: 'Equipo The Chemical Cuñados', color: 'violet' },
    { name: 'Mi equipo favorito', color: 'mint' },
    { name: '' },
  ], goal: 5 }, () => 0);
  assert.deepEqual(s.match.players.map(p => p.name), ['The Chemical Cuñados', 'Mi equipo favorito', 'Sin-fonía']);
  assert.deepEqual(normalizeV3(snapshot(s)), s);
  assert.deepEqual(importV3(exportV3(s)), s);
  const old = snapshot(s);
  old.match.players[0].name = 'Jugador 1';
  const restored = normalizeV3(old);
  assert.equal(restored.match.players[0].name, 'Jugador 1');
  assert.equal(teamLabel(restored.match.players[0].name), 'Equipo 1');
  const coop = startMatch(state, deck, { coop: true, coopName: 'Camela Sound System', coopColor: 'coral', goal: 5 }, () => 0);
  assert.equal(coop.match.players[0].name, 'Camela Sound System');
  assert.deepEqual(normalizeV3(snapshot(coop)), coop);
  assert.deepEqual(importV3(exportV3(coop)), coop);
});
