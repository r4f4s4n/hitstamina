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
    for (const surface of ['#202940', '#232c47', '#242d49', '#202a43', '#252d49', '#232943']) {
      assert.ok(contrast(c.color, surface) >= 4.5, c.id + ' / ' + surface);
    }
    const blend = (a,b,factor) => '#' + a.match(/\w\w/g).map((v,i) =>
      Math.round(parseInt(v,16)*factor + parseInt(b.match(/\w\w/g)[i],16)*(1-factor))
        .toString(16).padStart(2,'0')).join('');
    for (const ratio of [.08,.10]) {
      assert.ok(contrast(c.color, blend(c.color, '#171e36', ratio)) >= 4.5, c.id);
    }
    for (const swatch of [c.color, c.light, c.shade]) {
      assert.ok(contrast(swatch, '#171c32') >= 4.5, c.id);
    }
    for (const paper of ['#f6f3eb','#fffdf7', blend(c.color,'#fffdf7',.1)]) {
      assert.ok(contrast(c.ink,paper)>=4.5,c.id+' on paper');
    }
    assert.ok(contrast(c.color,'#242328')>=4.5,c.id+' on card');
    for (const surface of ['#08191f','#142b34',blend(c.color,'#08191f',.08),blend(c.color,'#08191f',.10)]) {
      assert.ok(contrast(c.color,surface)>=4.5,c.id+' / night '+surface);
    }
    assert.ok(contrast(c.color,'#08191f')>=4.5,c.id+' on night card');
    assert.equal(playerTheme(c.id)['--player-ink'], c.ink);
    assert.equal(playerTheme(c.id)['--player-color'], c.color);
  }
  assert.equal(playerTheme('url(evil)', 1)['--player-color'], PLAYER_COLORS[1].color);
});

// Compare hue/lightness in CIELAB rather than RGB channels. This guards
// against accidentally reverting to adjacent pastel shades in future edits.
const lab = (hex) => {
  const [r, g, b] = hex.match(/\w\w/g).map((x) => parseInt(x, 16) / 255).map((v) =>
    v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const f = (v) => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047);
  const y = f(.2126 * r + .7152 * g + .0722 * b);
  const z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const delta = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

test('team colour accents are visually separated, including previous near-neighbours', () => {
  for (const [i, a] of PLAYER_COLORS.entries()) {
    for (const b of PLAYER_COLORS.slice(i + 1)) {
      assert.ok(delta(a.color, b.color) >= 25, `${a.label} / ${b.label}`);
    }
  }
  assert.deepEqual(PLAYER_COLORS.map((c) => c.id), [
    'gold', 'sky', 'coral', 'violet', 'mint', 'copper', 'rose', 'turquoise', 'silver', 'lime',
  ]);
});

test('night stage accents have readable controls and text against the shared background',()=>{
  for (const accent of ['#cdbaff','#7ce4d3','#efaaff','#ffc398','#a4c6ff']) {
    assert.ok(contrast(accent,'#08191f')>=4.5);
    assert.ok(contrast(accent,'#142b34')>=4.5);
    assert.ok(contrast(accent,'#1c3741')>=4.5);
  }
  assert.ok(contrast('#b0c6ce','#142b34')>=4.5);
});
