import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dist=new URL('../dist/',import.meta.url);
async function files(dir,prefix=''){
 const entries=await readdir(dir,{withFileTypes:true});
 const out=[];
 for(const e of entries){if(e.name==='sw.js')continue; if(e.isDirectory())out.push(...await files(new URL(e.name+'/',dir),prefix+e.name+'/'));else out.push(prefix+e.name);}
 return out.sort();
}
const assets=await files(dist);
const hash=createHash('sha256');for(const file of assets){hash.update(file);hash.update(await readFile(new URL(file,dist)));}
const name='hitsterbrainz-'+hash.digest('hex').slice(0,16);
await writeFile(new URL('sw.js',dist),`const CACHE=${JSON.stringify(name)};
const ASSETS=${JSON.stringify(assets.map(x=>'./'+x))};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hitsterbrainz-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const request=event.request,u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(request.mode==='navigate'){event.respondWith(fetch(request).catch(()=>caches.open(CACHE).then(cache=>cache.match('./index.html'))));return;}
 event.respondWith(caches.open(CACHE).then(cache=>cache.match(request)).then(cached=>cached||fetch(request)));
});
`);
