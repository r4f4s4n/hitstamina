import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Chrome 144+ treats manifest icon URLs as immutable. Name them by content
// so a real artwork change is detected, without changing the app's identity.
export async function versionManifestIcons(dist, source) {
  const manifest = JSON.parse(source);
  const icons = [];
  await mkdir(new URL('assets/', dist), { recursive: true });
  for (const icon of manifest.icons || []) {
    const match = /^([a-zA-Z0-9_-]+)\.(png|svg)$/.exec(icon.src);
    if (!match) throw Error('Expected a local PWA icon: ' + icon.src);
    const bytes = await readFile(new URL(icon.src, dist));
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
    const src = `assets/pwa-${match[1]}-${hash}.${match[2]}`;
    await writeFile(new URL(src, dist), bytes);
    icons.push({ ...icon, src });
  }
  const output = { ...manifest, icons };
  await writeFile(new URL('manifest.webmanifest', dist), JSON.stringify(output) + '\n');
  return output;
}
