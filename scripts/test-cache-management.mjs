import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const worker=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const actualHTML=readFileSync(new URL('../index.html',import.meta.url),'utf8');
async function run(worker,assert,URL,Response){
let count=0;
function check(condition,label){assert(condition,label);count++}
const base='https://test.example/iv-calculator/',other='https://test.example/another-app/';
const rootIndex=base+'index.html',files=['manifest.webmanifest','icon-192.png','icon-512.png'];
const tuple=(v,b=1,g=1)=>({v,b,g});
const current=tuple(worker.match(/^const VERSION='([^']+)';$/m)[1],Number(worker.match(/^const BUILD=(\d+);$/m)[1]),Number(worker.match(/^const RELEASE_GENERATION=(\d+);$/m)[1]));
const old1=current.b>2?tuple(current.v,current.b-1):tuple('0.99.2'),old2=current.b>2?tuple(current.v,current.b-2):tuple('0.99.1'),old3=tuple('1.8.9',1),old4=tuple('1.8.8',1);
const mkHTML=t=>'<!doctype html><html><body><div id="stats"></div><div id="out"></div><button id="calc"></button><script>\nconst VERSION=\''+t.v+'\';\nconst BUILD='+t.b+';\nconst RELEASE_GENERATION='+t.g+';\n// Build revision: '+t.v+'-'+t.b+'\n</script></body></html>';
const maps=new Map(),deletions=[],writes=[];
const caches={
 async keys(){return [...maps.keys()]},
 async match(req,{cacheName}={}){const m=maps.get(cacheName),k=typeof req==='string'?req:req.url;return m?.has(k)?new Response(m.get(k)):undefined},
 async open(name){if(!maps.has(name))maps.set(name,new Map());const m=maps.get(name);return {
   async match(req){const k=typeof req==='string'?req:req.url;return m.has(k)?new Response(m.get(k)):undefined},
   async put(req,r){const k=typeof req==='string'?req:req.url;writes.push([name,k]);m.set(k,await r.text())},
   async addAll(reqs){for(const req of reqs){writes.push([name,req.url]);m.set(req.url,'asset')}},
   async keys(){return [...m.keys()].map(url=>({url}))},
   async delete(req){const k=typeof req==='string'?req:req.url;deletions.push([name,k]);return m.delete(k)}
 }}
};
const source={id:'one',url:base},foreign={id:'other',url:other},extra={id:'two',url:base+'index.html'};
let clients=[source],busy=false,held=false,failLocks=false,events={},skipCalls=0,claimCalls=0,live=null;
const locks={async request(name,opts,fn){if(failLocks)throw Error('lock failure');if(opts.ifAvailable&&busy)return fn(null);check(!held,'exclusive lock');held=true;try{return await fn({name})}finally{held=false}}};
const self={registration:{scope:base,active:{state:'activated'},waiting:null,installing:null},navigator:{locks},clients:{async matchAll(){return clients},async claim(){check(!held,'claim outside lock');claimCalls++}},addEventListener(n,f){events[n]=f},async skipWaiting(){check(!held,'skipWaiting outside lock');skipCalls++;let pending;events.activate({waitUntil(p){pending=p}});await pending}};
const api=new Function('self','caches','URL','Response','fetch',worker+'\nreturn {retentionPlan,confirmRelease,readRetention,saveRetention,select,releaseCache,selectedTuple,serveSelectedNavigation,releaseLock,approveUpdate,approveRecovery,validBuildHTML,staged,RETENTION_KEY,CACHE,META,INDEX};')(self,caches,URL,Response,async()=>live===null?new Response('',{status:503}):new Response(live));
const msg={version:current.v,build:current.b,generation:current.g};
async function fill(t,alias=false,scope=base){const name=alias?'iv-calculator-release-'+t.v:api.releaseCache(t.v,t.b,t.g);const c=await caches.open(name);await c.put(scope+'index.html',new Response(mkHTML(t)));for(const f of files)await c.put(scope+f,new Response('asset'));return c}
const exists=async(t,alias=false,scope=base)=>!!await (await caches.open(alias?'iv-calculator-release-'+t.v:api.releaseCache(t.v,t.b,t.g))).match(scope+'index.html');
await api.select(current.v,current.b);
await fill(current);await fill(current,true);
for(const t of [old1,old2,old3,old4])await fill(t);
await fill(old3,true);await fill(old4,true);
await fill(old3,false,other);await fill(old3,true,other);
const unknown=tuple('1.8.7',5);await fill(unknown);
const staged=tuple('2.0.0',1);await fill(staged);
const otherApp=await caches.open('another-app-cache');await otherApp.put(other+'index.html',new Response('foreign'));
await api.saveRetention([old1,old2,old3,old4]);
check(api.retentionPlan([old1,old2,old3],current).keep.length===3,'keep three confirmed builds');
check(api.retentionPlan([old1,old2,old3],current).older.length===1,'one old candidate');
let rejected=false;try{api.retentionPlan([old1,old1],current)}catch{rejected=true}check(rejected,'duplicate ledger rejected');
clients=[source,extra];check(await api.confirmRelease(source,msg),'confirmation with multiple clients');check(await exists(old3),'multi-tab protection');
clients=[source];self.registration.waiting={};await api.confirmRelease(source,msg);check(await exists(old3),'waiting protection');
self.registration.waiting=null;self.registration.installing={};await api.confirmRelease(source,msg);check(await exists(old3),'installing protection');
self.registration.installing=null;busy=true;check(!await api.confirmRelease(source,msg),'busy lock skip');check(await exists(old3),'busy retains old');
busy=false;self.navigator.locks=null;check(!await api.confirmRelease(source,msg),'no locks skip');check(await exists(old3),'no lock retains old');
self.navigator.locks=locks;failLocks=true;check(!await api.confirmRelease(source,msg),'lock error skip');failLocks=false;
check(!await api.confirmRelease(source,{...msg,build:old1.v===current.v?old1.b:current.b+1}),'stale page rejected');
check(!await api.confirmRelease(foreign,msg),'foreign source rejected');
await api.select(old1.v,old1.b);check(!await api.confirmRelease(source,msg),'different pin rejected');await api.select(current.v,current.b);
const currentCache=await caches.open(api.CACHE);await currentCache.delete(base+'icon-192.png');check(!await api.confirmRelease(source,msg),'incomplete current rejected');await fill(current);
clients=[source,foreign];check(await api.confirmRelease(source,msg),'isolated cleanup');
check(await exists(current),'current retained');check(await exists(current,true),'current alias retained');
check(await exists(old1),'previous 1 retained');check(await exists(old2),'previous 2 retained');
check(!await exists(old3),'older managed primary removed');check(!await exists(old3,true),'older managed alias removed');
check(!await exists(old4),'second older primary removed');check(!await exists(old4,true),'second older alias removed');
check(await exists(old3,false,other),'other scope primary untouched');check(await exists(old3,true,other),'other scope alias untouched');
check(await exists(unknown),'legacy unknown retained');check(await exists(staged),'unconfirmed staged retained');
check(!!await otherApp.match(other+'index.html'),'other app untouched');
check((await api.readRetention()).length===3,'ledger pruned');
check((await api.selectedTuple()).b===current.b,'pin unchanged');
check((await api.serveSelectedNavigation()).ok,'selected navigation still works');
check(deletions.every(([n,k])=>k.startsWith(base)),'only owned scope entries deleted');
const stale=tuple('1.8.6',1,0);rejected=false;try{api.retentionPlan([stale],current)}catch{rejected=true}check(rejected,'legacy generation not a deletion candidate');
const bad=tuple('1.8.10',1);await fill(bad);await (await caches.open(api.releaseCache(bad.v,bad.b,bad.g))).put(rootIndex,new Response(mkHTML(old1)));await api.saveRetention([current,old1,old2,bad]);await api.confirmRelease(source,msg);check(await exists(bad),'mismatching HTML retained');check((await api.readRetention()).some(t=>t.v===bad.v),'uncertain record retained');
await api.saveRetention({bad:true});check(!await api.confirmRelease(source,msg),'corrupt ledger fails closed');
// N23: mock activation as a lock-taking lifecycle event. A held lock here fails the test.
await api.select(old1.v,old1.b);await fill(current);await fill(current,true);
let reply=await api.approveUpdate({version:current.v,build:current.b,generation:current.g});
check(reply.ok&&reply.version===current.v&&reply.build===current.b&&reply.generation===current.g,'approved full tuple acknowledged');
check(skipCalls===1&&claimCalls===1,'activation completes without nested lock');
check((await api.selectedTuple()).b===current.b,'approval selects target');
reply=await api.approveUpdate({version:current.v,build:current.b+1,generation:current.g});check(!reply.ok&&skipCalls===1,'mismatching build rejected');
reply=await api.approveUpdate({version:current.v,build:current.b,generation:0});check(!reply.ok&&skipCalls===1,'mismatching generation rejected');
await api.select('9.9.9',1);reply=await api.approveUpdate({version:current.v});check(!reply.ok&&(await api.selectedTuple()).v==='9.9.9','stale approval cannot roll back');
await api.select(old1.v,old1.b);reply=await api.approveUpdate({version:current.v});check(reply.ok,'legacy version-only request supported');
check((await api.approveUpdate({version:current.v,build:current.b},true)).ok===/^const FORCED=true;$/m.test(worker),'hotfix eligibility follows forced flag');
// N25: both navigation paths validate content/identity; read exact legacy format only.
const primary=await caches.open(api.CACHE),alias=await caches.open('iv-calculator-release-'+current.v);
const corrupt='<!doctype html><html><body>Incomplete</body></html>';
check(api.validBuildHTML(mkHTML(current),current.v,current.b,current.g),'full tuple valid');
check(!api.validBuildHTML(mkHTML(current),current.v,current.b+1,current.g),'wrong build invalid');
check(!api.validBuildHTML(mkHTML(current),current.v,current.b,0),'wrong generation invalid');
check(!api.validBuildHTML(corrupt,current.v,current.b,current.g),'incomplete HTML invalid');
const legacy=mkHTML(tuple('1.4.11',0,0)).replace('const BUILD=0;\n','').replace('const RELEASE_GENERATION=0;\n','');
check(api.validBuildHTML(legacy,'1.4.11',0,0,true)&&!api.validBuildHTML(legacy,'1.4.11',0,0),'legacy primary read allowed but not silently restored');
await primary.put(rootIndex,new Response(corrupt));let response=await api.serveSelectedNavigation();check(response.ok&&(await response.text())===mkHTML(current),'damaged primary restored from exact alias');
await primary.put(rootIndex,new Response(mkHTML(old1)));response=await api.serveSelectedNavigation();check(response.ok&&(await response.text())===mkHTML(current),'wrong identity restored from exact alias');
await primary.put(rootIndex,new Response(corrupt));await alias.put(rootIndex,new Response(corrupt));response=await api.serveSelectedNavigation();check(response.status===503&&(await response.text()).includes('App recovery'),'two corrupt copies offline recovery page');
live=mkHTML(old1);response=await api.serveSelectedNavigation();check(response.status===503,'wrong live release not silently selected');
live=mkHTML(current);response=await api.serveSelectedNavigation();check(response.ok&&(await response.text())===mkHTML(current),'reconnect restores exact release');live=null;
// N27: rejected lock uses read-only local fallback, never writes/cleans/selects.
await fill(current,true);await primary.delete(rootIndex);failLocks=true;let w=writes.length,d=deletions.length,n=maps.size;
response=await api.serveSelectedNavigation();check(response.ok&&(await response.text())===mkHTML(current),'rejected lock reads intact alias');check(writes.length===w&&deletions.length===d&&maps.size===n&&!await primary.match(rootIndex),'rejected lock no cache writes/deletes/creation');
await alias.put(rootIndex,new Response(corrupt));w=writes.length;d=deletions.length;n=maps.size;response=await api.serveSelectedNavigation();check(response.status===503&&(await response.text()).includes('App recovery'),'rejected lock with no valid copy recovery page');check(writes.length===w&&deletions.length===d&&maps.size===n,'recovery page does not mutate caches');
reply=await api.approveRecovery({selected:current,version:current.v,build:current.b});check(!reply.ok,'recovery approval fails safely on lock denial');
failLocks=false;self.navigator.locks=null;await fill(current,true);response=await api.serveSelectedNavigation();check(response.ok&&!!await primary.match(rootIndex),'absent locks API retains prior alias recovery');self.navigator.locks=locks;

 // N27: complete cache loss, including the actual fetch handler for all subrequests.
 const assetRequest=async f=>{let pending;events.fetch({request:{method:'GET',mode:'no-cors',url:base+f},respondWith(p){pending=p}});return await pending};
 await api.select(current.v,current.b);await fill(current,true);maps.delete(api.CACHE);failLocks=true;
 w=writes.length;d=deletions.length;n=maps.size;
 response=await api.serveSelectedNavigation();check(response.ok,'full loss navigation from alias');
 for(const f of files){response=await assetRequest(f);check(response.ok&&await response.text()==='asset','full loss alias '+f)}
 check(!maps.has(api.CACHE)&&writes.length===w&&deletions.length===d&&maps.size===n,'whole page requests read only');
 await alias.put(rootIndex,new Response(mkHTML(old1)));w=writes.length;response=await assetRequest('icon-192.png');check(response.status===503&&!maps.has(api.CACHE)&&writes.length===w,'wrong alias cannot serve assets');
 await fill(current,true);response=await assetRequest('not-an-app-asset.png');check(response.status===503&&!maps.has(api.CACHE),'unknown file network fallback');
 failLocks=false;response=await api.serveSelectedNavigation();check(response.ok,'normal lock restores HTML');
 w=writes.length;for(const f of files){response=await assetRequest(f);check(response.ok,'partial primary reads alias '+f)}
 check(writes.length===w,'partial asset reads do not write');
// Release gate: exercise the real shipped HTML through the install handler, not just fixtures.
check(api.validBuildHTML(actualHTML,current.v,current.b,current.g),'actual release HTML accepted');
const badRevision=actualHTML.replace(/^\/\/ Build revision: [^\r\n]+$/m,'// Build revision: invalid');
check(badRevision!==actualHTML&&!api.validBuildHTML(badRevision,current.v,current.b,current.g),'actual HTML with stale revision rejected');
const runInstall=()=>{let pending;events.install({waitUntil(p){pending=p}});return pending};
await api.select(old1.v,old1.b);await fill(old1);maps.delete(api.CACHE);
live=badRevision;w=writes.length;await assert.rejects(runInstall(),/Release files not synchronized/);count++;
check(writes.length===w&&!maps.has(api.CACHE),'invalid release never staged');
check((await api.selectedTuple()).b===old1.b,'invalid release leaves previous pin intact');
live=actualHTML;await runInstall();
check(await api.staged(),'actual release stages with assets');
check(await (await caches.match(rootIndex,{cacheName:api.CACHE})).text()===actualHTML,'staged HTML byte-for-byte identical');
if(/^const FORCED=true;$/m.test(worker)&&old1.v===current.v){
 for(const old of [old1,old2].filter(t=>t.v===current.v)){
  await api.select(old.v,old.b);await fill(old);
  reply=await api.approveUpdate(msg,true);
  check(reply.ok&&(await api.selectedTuple()).b===current.b,'forced upgrade from build '+old.b);
  response=await api.serveSelectedNavigation();check(response.ok&&await response.text()===actualHTML,'upgrade serves actual release from build '+old.b);
 }
 await api.select(old1.v,old1.b);const damaged=await fill(old1);await damaged.put(rootIndex,new Response(corrupt));
 await runInstall();response=await api.serveSelectedNavigation();
 check(response.status===503&&(await response.text()).includes('Restore app'),'damaged previous build offers verified recovery');
 reply=await api.approveRecovery({selected:old1,version:current.v,build:current.b});
 check(reply.ok&&(await api.selectedTuple()).b===current.b,'recovery selects correct build');
 response=await api.serveSelectedNavigation();check(response.ok&&await response.text()===actualHTML,'recovery serves actual release');
}
return {assertions:count};

}
console.log(JSON.stringify(await run(worker,assert,URL,Response)));
