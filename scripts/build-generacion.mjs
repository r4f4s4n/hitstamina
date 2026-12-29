import {readFile,writeFile} from 'node:fs/promises';
const dir=new URL('../src/data/',import.meta.url);
const selection=(await readFile(new URL('generacion-selection.txt',dir),'utf8')).trim().split(/\r?\n/);
const extra=(await readFile(new URL('generacion-extra.tsv',dir),'utf8')).trim().split(/\r?\n/).map(x=>x.split('\t'));
await writeFile(new URL('generacion-records.js',dir),'// Curated cultural metadata, not audio. Generated from the introduction files.\nexport const selection='+JSON.stringify(selection)+';\nexport const extra='+JSON.stringify(extra)+';\n');
