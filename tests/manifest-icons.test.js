import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { versionManifestIcons } from '../scripts/version-manifest.mjs';

test('manifest icons have deterministic content-based URLs; changed image gets a new URL', async () => {
  const root = await mkdtemp(join(tmpdir(), 'hitster-icons-'));
  const dir = pathToFileURL(root + '/');
  try {
    const source = JSON.stringify({ id: './', start_url: './', scope: './', icons: [
      { src: 'icon192.png', sizes: '192x192', purpose: 'any' },
      { src: 'maskable-icon512.png', sizes: '512x512', purpose: 'maskable' },
    ] });
    await writeFile(new URL('icon192.png', dir), 'icon-one');
    await writeFile(new URL('maskable-icon512.png', dir), 'maskable');
    const first = await versionManifestIcons(dir, source);
    const rerun = await versionManifestIcons(dir, source);
    assert.deepEqual(first, rerun);
    assert.equal(first.id, './');
    assert.equal(first.scope, './');
    assert.equal(first.start_url, './');
    assert.equal(first.icons[1].purpose, 'maskable');
    assert.equal(await readFile(new URL(first.icons[0].src, dir), 'utf8'), 'icon-one');
    await writeFile(new URL('icon192.png', dir), 'icon-two');
    const next = await versionManifestIcons(dir, source);
    assert.notEqual(next.icons[0].src, first.icons[0].src);
    assert.equal(next.icons[1].src, first.icons[1].src);
    assert.equal(await readFile(new URL(next.icons[0].src, dir), 'utf8'), 'icon-two');
    assert.deepEqual(JSON.parse(await readFile(new URL('manifest.webmanifest', dir), 'utf8')), next);
  } finally { await rm(root, { recursive: true, force: true }); }
});
