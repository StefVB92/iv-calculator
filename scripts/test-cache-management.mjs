import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const worker=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
async function run(worker,assert,URL,Response){
let count=0;
function check(condition,label){assert(condition,label);count++}
const base='https://test.example/iv-calculator/',other='https://test.example/another-app/';
const rootIndex=base+'index.html',files=['manifest.webmanifest','icon-192.png','icon-512.png'];
const tuple=(v,b=1,g=1)=>({v,b,g});
const current=tuple(worker.match(/^const VERSION='([^']+)';$/m)[1],Number(worker.match(/^const BUILD=(\d+);$/m)[1]),Number(worker.match(/^const RELEASE_GENERATION=(\d+);$/m)[1]));
const old1=current.b>2?tuple(current.v,current.b-1):tuple('0.99.2'),old2=current.b>2?tuple(current.v,current.b-2):tuple('0.99.1'),old3=tuple('1.8.9',1),old4=tuple('1.8.8',1);
const mkHTML=t=>'<!doctype html><html><body><script>const VERSION=\''+t.v+'\';const BUILD='+t.b+';const RELEASE_GENERATION='+t.g+';// Build revision: '+t.v+'-'+t.b+'\n</script></body></html>';
const maps=new Map(),deletions=[];
const caches={
 async keys(){return [...maps.keys()]},
 async open(name){if(!maps.has(name))maps.set(name,new Map());const m=maps.get(name);return {
   async match(req){const k=typeof req==='string'?req:req.url;return m.has(k)?new Response(m.get(k)):undefined},
   async put(req,r){m.set(typeof req==='string'?req:req.url,await r.text())},
   async keys(){return [...m.keys()].map(url=>({url}))},
   async delete(req){const k=typeof req==='string'?req:req.url;deletions.push([name,k]);return m.delete(k)}
 }}
};
const source={id:'one',url:base},foreign={id:'other',url:other},extra={id:'two',url:base+'index.html'};
let clients=[source],busy=false,held=false,failLocks=false,events={};
const locks={async request(name,opts,fn){if(failLocks)throw Error('lock failure');if(opts.ifAvailable&&busy)return fn(null);check(!held,'exclusive lock');held=true;try{return await fn({name})}finally{held=false}}};
const self={registration:{scope:base,active:{state:'activated'},waiting:null,installing:null},navigator:{locks},clients:{async matchAll(){return clients},async claim(){}},addEventListener(n,f){events[n]=f},async skipWaiting(){}};
const api=new Function('self','caches','URL','Response',worker+'\nreturn {retentionPlan,confirmRelease,readRetention,saveRetention,select,releaseCache,selectedTuple,serveSelectedNavigation,releaseLock,RETENTION_KEY,CACHE,META,INDEX};')(self,caches,URL,Response);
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
return {assertions:count};

}
console.log(JSON.stringify(await run(worker,assert,URL,Response)));
