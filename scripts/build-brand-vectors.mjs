// SVG source of the approved Hitstamina brand.
// The H, puffy sneeze and letters are vector outlines of the approved artwork;
// speaker, laser and droplets are authored vector shapes with a shared palette.
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const shapes = JSON.parse(await readFile(new URL('scripts/brand/letterforms.json', root), 'utf8'));
const warm = '#ffc398';
const teal = '#53e6dc';
const lilac = '#c9a6ff';

const outline = (name, fill) => {
  const { offset, paths } = shapes[name];
  return `<g transform="translate(${offset.join(' ')})" fill="${fill}" fill-rule="evenodd">
    ${paths.map(d => `<path d="${d}"/>`).join('\n    ')}
  </g>`;
};

// Same H is the first letter of the wordmark and the core of the launcher icon.
const symbol = `
  <!-- RGB stage lasers emanate from the top of the loudspeaker. -->
  <path fill="${lilac}" d="M176 226L240 132L190 227Z"/>
  <path fill="${teal}" d="M192 228L337 132L208 230Z"/>
  <path fill="${lilac}" d="M216 231L348 184L232 235Z"/>
  <!-- Tilted speaker cabinet, with lit tweeter and bass driver. -->
  <g transform="translate(137 229) rotate(8)">
    <rect x="-18" y="12" width="116" height="209" rx="20" fill="#064455"/>
    <rect x="0" y="0" width="117" height="218" rx="19" fill="url(#speaker)" stroke="${teal}" stroke-width="4.5"/>
    <circle cx="58" cy="33" r="20" fill="#062632" stroke="${teal}" stroke-width="6"/>
    <circle cx="58" cy="33" r="4.5" fill="${teal}"/>
    <circle cx="59" cy="135" r="57" fill="#051c28" stroke="${lilac}" stroke-width="8"/>
    <circle cx="59" cy="135" r="39" fill="#092a35" stroke="${warm}" stroke-width="8"/>
  </g>
  ${outline('h', 'url(#ivory)')}
  <!-- Air puff and droplets are the sneeze, visually distinct from laser rays. -->
  ${outline('sneeze', '#dcecf2')}
  <path fill="${teal}" d="M402 389q9-15 17-11 5 4-1 9-5 3-16 2Z"/>
  <path fill="${teal}" d="M387 450q14-3 16 6 1 7-6 7-5-1-10-13Z"/>
  <circle cx="417" cy="406" r="3.6" fill="#eaf7fa"/>
  <circle cx="411" cy="434" r="3" fill="#eaf7fa"/>`;

const defs = `<defs>
  <linearGradient id="speaker" x1="0" y1="0" x2="1" y2="1">
    <stop stop-color="#0d3a48"/><stop offset="1" stop-color="#042532"/>
  </linearGradient>
  <linearGradient id="ivory" x1="0" y1="0" x2=".3" y2="1">
    <stop stop-color="#ffffff"/><stop offset="1" stop-color="#eaf4f8"/>
  </linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2=".75" y2="1">
    <stop stop-color="#fff3ac"/><stop offset="1" stop-color="#ffcd55"/>
  </linearGradient>
  <radialGradient id="background" cx=".28" cy=".2" r=".95">
    <stop stop-color="#073b49"/><stop offset="1" stop-color="#081f2b"/>
  </radialGradient>
</defs>`;

const svg = (viewBox, title, content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">
<title>${title}</title>
${defs}
${content}
</svg>\n`.replace(/[ \t]+$/gm, '');

const wordmark = svg('75 120 1284 357', 'Hitstamina', `
  <g>${symbol}</g>
  ${outline('its', 'url(#ivory)')}
  ${outline('tamina', 'url(#gold)')}`);

// The square uses an opaque petrol background. The maskable safe area is the
// central circle of radius 40% of the square; keep the entire mark inside it.
function launcher(size, title) {
  const scale = size / 350;
  return svg('0 0 512 512', title, `
  <rect width="512" height="512" fill="url(#background)"/>
  <g transform="translate(${(512-size)/2} ${(512-size)/2}) scale(${scale}) translate(-75 -125)">
    ${symbol}
  </g>`);
}

await writeFile(new URL('public/wordmark.svg', root), wordmark);
await writeFile(new URL('public/favicon.svg', root), launcher(418, 'Hitstamina · icono'));
await writeFile(new URL('scripts/brand/maskable.svg', root), launcher(282, 'Hitstamina · icono adaptable'));
