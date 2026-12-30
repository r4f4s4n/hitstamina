import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER_COLORS, assignPlayerColors, playerTheme } from '../src/playerColors.js';

test('all ten players receive distinct palette IDs, even with partial choices', () => {
  const players = Array.from({ length: 10 }, (_, i) => ({ name: 'Jugador ' + i }));
  players[9].color = 'gold';
  const assigned = assignPlayerColors(players);
  assert.equal(new Set(assigned.map((p) => p.color)).size, 10);
  assert.equal(assigned[9].color, 'gold');
  assert.deepEqual(assignPlayerColors(assigned), assigned);
});

const luminance = (hex) => {
  const [r, g, b] = hex.match(/\w\w/g).map((x) => parseInt(x, 16) / 255).map((v) =>
    v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) /
  (Math.min(luminance(a), luminance(b)) + .05);

test('every curated colour meets AA contrast on dark surfaces and as card backgrounds', () => {
  for (const c of PLAYER_COLORS) {
    assert.ok(contrast(c.color, '#30291f') >= 4.5, c.id);
    for (const swatch of [c.color, c.light, c.shade]) {
      assert.ok(contrast(swatch, '#18120e') >= 4.5, c.id);
    }
    assert.equal(playerTheme(c.id)['--player-color'], c.color);
  }
  assert.equal(playerTheme('url(evil)', 1)['--player-color'], PLAYER_COLORS[1].color);
});
