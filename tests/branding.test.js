import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { V3_KEY, OLD_KEY, exportV3, importV3, freshV3 } from '../src/v3state.js';
import { DECK_PROMPT } from '../src/deckPrompt.js';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('Hitstamina branding is consistent without changing installed app identity', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.name, 'Hitstamina');
  assert.equal(manifest.short_name, 'Hitstamina');
  assert.deepEqual([manifest.id, manifest.scope, manifest.start_url], ['./', './', './']);
  assert.match(read('index.html'), /<title>Hitstamina<\/title>/);
  assert.equal(JSON.parse(read('package.json')).name, 'hitstamina');
  assert.match(DECK_PROMPT, /Hitstamina/);
  assert.doesNotMatch(DECK_PROMPT, /HitsterBrainz/);
});

test('rebranding keeps the historical persisted format and backwards-compatible backup', () => {
  assert.equal(V3_KEY, 'hitsterbrainz.v3');
  assert.equal(OLD_KEY, 'hitsterfy.v2');
  const state = freshV3();
  const encoded = exportV3(state);
  assert.equal(JSON.parse(encoded).format, 'hitsterbrainz-backup');
  assert.deepEqual(importV3(encoded), state);
});
