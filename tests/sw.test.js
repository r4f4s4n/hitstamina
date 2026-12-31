import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';
import {runInNewContext} from 'node:vm';

const runtime=await readFile(new URL('../scripts/sw-runtime.js',import.meta.url),'utf8');
const scope='https://example.test/hitstamina/';
const index=scope+'index.html';
const prefix='hitsterbrainz-shell:'+scope+':';
const shell='<html>new version</html>';
function fixture({networkIndex=shell,manifestStatus=200,offline=false}={}){
  const handlers=new Map(),storage=new Map(),fetched=[];
  let skipped=0,claimed=0;
  const urlOf=req=>typeof req==='string'?req:req.url;
  const open=async key=>{
    if(!storage.has(key))storage.set(key,new Map());
    const entries=storage.get(key);
    return {
      async addAll(requests){
        for(const request of requests){
          assert.equal(request.cache,'reload');
          const url=urlOf(request);
          entries.set(url,new Response(url===index?networkIndex:'asset'));
        }
      },
      async match(request){return entries.get(urlOf(request))?.clone()}
    };
  };
  const self={registration:{scope},clients:{claim:async()=>{claimed++}},skipWaiting:async()=>{skipped++},addEventListener:(name,fn)=>handlers.set(name,fn)};
  const caches={open,keys:async()=>[...storage.keys()],delete:async key=>storage.delete(key)};
  runInNewContext(runtime,{CACHE_VERSION:'current',INDEX_HASH:createHash('sha256').update(shell).digest('hex'),ASSETS:['index.html','assets/new.js','manifest.webmanifest'],self,caches,URL,Request,crypto:webcrypto,Uint8Array,fetch:async request=>{fetched.push(urlOf(request));if(offline)throw Error('offline');return new Response('network',{status:manifestStatus})}});
  async function lifecycle(name,data){let promise;handlers.get(name)({data,waitUntil:p=>{promise=p}});await promise;}
  async function request(url,mode='cors',method='GET'){
    let response;
    handlers.get('fetch')({request:{url,mode,method},respondWith:p=>{response=p}});
    return response?await(await response).text():null;
  }
  return {storage,lifecycle,request,fetched,get skipped(){return skipped},get claimed(){return claimed}};
}

test('complete shell installation checks content and waits for deliberate activation',async()=>{
 const app=fixture();
 await app.lifecycle('install');
 assert.equal(app.skipped,0);
 assert.equal(await app.request(scope+'?host=track','navigate'),shell);
 assert.equal(await app.request(scope+'assets/new.js'),'asset');
 assert.deepEqual(app.fetched,[]);
 await app.lifecycle('message',{type:'other'});
 assert.equal(app.skipped,0);
 await app.lifecycle('message',{type:'SKIP_WAITING'});
 assert.equal(app.skipped,1);
});

test('mismatched deployment is rejected and its incomplete cache removed',async()=>{
 const app=fixture({networkIndex:'<html>different version</html>'});
 await assert.rejects(app.lifecycle('install'),/shell changed/);
 assert.equal(app.storage.has(prefix+'current'),false);
});

test('activation retains previous scoped cache and never deletes unrelated caches',async()=>{
 const app=fixture();
 app.storage.set('unrelated',new Map());
 app.storage.set('hitsterbrainz-0000000000000000',new Map([[index,new Response('old')]]));
 app.storage.set(prefix+'previous',new Map([[scope+'assets/old.js',new Response('old asset')]]));
 await app.lifecycle('install');
 await app.lifecycle('activate');
 assert.equal(app.claimed,1);
 assert.ok(app.storage.has('unrelated'));
 assert.ok(app.storage.has(prefix+'previous'));
 assert.ok(!app.storage.has('hitsterbrainz-0000000000000000'));
 assert.equal(await app.request(scope+'assets/old.js'),'old asset');
 assert.equal(await app.request('https://qobuz.com/track/1'),null);
 assert.equal(await app.request('https://example.test/other/'),null);
 assert.equal(await app.request(scope+'index.html','cors','POST'),null);
});

test('manifest prefers network metadata but retains the installed copy if offline or unavailable',async()=>{
 for(const config of [{},{offline:true},{manifestStatus:404}]){
  const app=fixture(config);
  await app.lifecycle('install');
  assert.equal(await app.request(scope+'manifest.webmanifest'),config.offline||config.manifestStatus?'asset':'network');
  assert.deepEqual(app.fetched,[scope+'manifest.webmanifest']);
 }
});
