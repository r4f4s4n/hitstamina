import { readFile,writeFile } from 'node:fs/promises';
const dir=new URL('../src/data/',import.meta.url);
const selection=(await readFile(new URL('hits-selection.txt',dir),'utf8')).trim().split(/\r?\n/);
const extra=(await readFile(new URL('hits-extra.tsv',dir),'utf8')).trim().split(/\r?\n/).map(x=>x.split('\t'));
await writeFile(new URL('hits-records.js',dir),'// Generated from the curated Hits selections. Metadata only.\nexport const selection='+JSON.stringify(selection)+';\nexport const extra='+JSON.stringify(extra)+';\n');
