import { readFile, writeFile } from 'node:fs/promises';
const rows=(await readFile(new URL('../src/data/legacy.tsv',import.meta.url),'utf8')).trim().split(/\r?\n/).map(l=>l.split('\t'));
const references=JSON.parse(await readFile(new URL('../src/data/legacy-mbids.json',import.meta.url),'utf8'));
await writeFile(new URL('../src/data/legacy-records.js',import.meta.url),'// Generated from legacy.tsv and legacy-mbids.json. Metadata only.\nexport const legacyRows = '+JSON.stringify(rows)+';\nexport const references = '+JSON.stringify(references)+';\n');
