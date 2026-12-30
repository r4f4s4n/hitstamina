import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {versionManifestIcons} from './version-manifest.mjs';
const dist=new URL('../dist/',import.meta.url);
async function files(dir,prefix=''){
  const entries=await readdir(dir,{withFileTypes:true});
  const out=[];
  for(const entry of entries){
    if(entry.name==='sw.js')continue;
    if(entry.isDirectory())out.push(...await files(new URL(entry.name+'/',dir),prefix+entry.name+'/'));
    else out.push(prefix+entry.name);
  }
  return out.sort();
}
await versionManifestIcons(dist, await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
const assets=await files(dist);
const runtime=await readFile(new URL('sw-runtime.js',import.meta.url),'utf8');
const hash=createHash('sha256').update(runtime);
for(const file of assets){hash.update(file);hash.update(await readFile(new URL(file,dist)));}
const version=hash.digest('hex').slice(0,16);
const indexHash=createHash('sha256').update(await readFile(new URL('index.html',dist))).digest('hex');
await writeFile(new URL('sw.js',dist),`const CACHE_VERSION=${JSON.stringify(version)};\nconst INDEX_HASH=${JSON.stringify(indexHash)};\nconst ASSETS=${JSON.stringify(assets)};\n${runtime}`);
