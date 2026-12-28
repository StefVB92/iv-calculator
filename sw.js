// Release protocol: VERSION and BUILD match index.html. Only the explicit retired-test migration can change a selected version without approval.
const VERSION='1.10.0';
const BUILD=12;
const FORCED=false;
const RETIRED_TEST_RELEASES=new Set(['1.8.4','1.8.5','1.8.6','1.8.7']);
const RELEASE_GENERATION=1;
const PREFIX='iv-calculator-release-';
const CACHE=releaseCache(VERSION,BUILD,RELEASE_GENERATION);
const META='iv-calculator-release-control';
const ROOT=new URL('./',self.registration.scope);
const PIN=new URL('__iv_selected_release__',ROOT).href;
const INDEX=new URL('index.html',ROOT).href;
const FILES=['manifest.webmanifest','icon-192.png','icon-512.png'];
const buildKey=v=>new URL('__iv_build_'+v,ROOT).href;
const generationKey=v=>new URL('__iv_generation_'+v,ROOT).href;
async function selectedGeneration(v){const r=await caches.match(generationKey(v),{cacheName:META});return r?Number(await r.text()):0}
async function isRetiredTest(v){return RETIRED_TEST_RELEASES.has(v)&&await selectedGeneration(v)!==RELEASE_GENERATION}
function releaseCache(v,b,g){return PREFIX+v+(RETIRED_TEST_RELEASES.has(v)&&g===RELEASE_GENERATION?'-generation-1':'')+(b?'-build-'+b:'')}
async function selected(){const r=await caches.match(PIN,{cacheName:META});return r?await r.text():null}
async function selectedBuild(v){const r=await caches.match(buildKey(v),{cacheName:META});return r?Number(await r.text()):0}
async function select(v,b){const c=await caches.open(META);await c.put(buildKey(v),new Response(String(b)));await c.put(generationKey(v),new Response(String(RELEASE_GENERATION)));await c.put(PIN,new Response(v))}
async function stage(){const html=await fetch(new Request(INDEX,{cache:'reload'}));if(!html.ok)throw Error('Missing HTML');const t=await html.clone().text();if(!validBuildHTML(t,VERSION,BUILD,RELEASE_GENERATION))throw Error('Release files not synchronized');const c=await caches.open(CACHE);await c.addAll(FILES.map(f=>new Request(new URL(f,ROOT),{cache:'reload'})));await c.put(INDEX,html.clone());if(!FORCED&&!RETIRED_TEST_RELEASES.has(VERSION)){const legacy=await caches.open(PREFIX+VERSION);await legacy.addAll(FILES.map(f=>new Request(new URL(f,ROOT),{cache:'reload'})));await legacy.put(INDEX,html)}}
async function staged(){return !!await recoveryCandidate()}

/* N03: restore a pinned release without changing the release selection or user storage.
   Only a deliberate recovery action may select a different release. */
const sameOriginProduction=ROOT.origin==='https://stefvb92.github.io'&&ROOT.pathname==='/iv-calculator/';
const RECOVERY_ARCHIVES={
 '1.8.7/5/1':{commit:'85bbde317154e9ef3026281230bdac85a24c0659',blob:'629c6d33b5837cdda7262171f58537ce301b026b'}
};
async function selectedTuple(){const v=await selected()||VERSION;return {v,b:await selectedBuild(v),g:await selectedGeneration(v)}}
function tupleEqual(a,b){return a.v===b.v&&a.b===b.b&&a.g===b.g}
function validBuildHTML(t,v,b,g,legacyRead=false){
 if(typeof t!=='string'||!/^<!doctype html>/i.test(t)||!/<\/script>\s*<\/body>\s*<\/html>\s*$/i.test(t))return false;
 if(!/^\d+\.\d+\.\d+$/.test(v)||!Number.isSafeInteger(b)||b<0||!Number.isSafeInteger(g)||g<0)return false;
 const versions=[...t.matchAll(/^const VERSION='([^']+)';\r?$/gm)],builds=[...t.matchAll(/^const BUILD=(\d+);\r?$/gm)],generations=[...t.matchAll(/^const RELEASE_GENERATION=(\d+);\r?$/gm)];
 const revisions=[...t.matchAll(/^\/\/ Build revision: ([^\r\n]+)\r?$/gm)];
 if(versions.length!==1||versions[0][1]!==v||generations.length>1||(generations.length?Number(generations[0][1])!==g:g!==0))return false;
 if(b===0){if(!legacyRead||g!==0||builds.length)return false}
 else if(builds.length!==1||Number(builds[0][1])!==b||revisions.length!==1||revisions[0][1]!==v+'-'+b)return false;
 return ['stats','out','calc'].every(id=>t.includes('id="'+id+'"'));
}
async function validatedHTML(response,tuple,legacyRead=false){
 if(!response?.ok)return null;
 try{const t=await response.clone().text();return validBuildHTML(t,tuple.v,tuple.b,tuple.g,legacyRead)?t:null}catch{return null}
}
async function existingHTML(name,tuple,legacyRead=false){
 const response=await caches.match(INDEX,{cacheName:name});
 return await validatedHTML(response,tuple,legacyRead)===null?null:response;
}
function htmlResponse(t){return new Response(t,{headers:{'Content-Type':'text/html; charset=utf-8'}})}
async function fetchForRecovery(url,timeout=5000){
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);
 try{return await fetch(url,{cache:'no-store',credentials:'omit',signal:controller.signal})}catch{return null}finally{clearTimeout(timer)}
}
async function gitBlobMatches(t,expected){
 try{const body=new TextEncoder().encode(t),header=new TextEncoder().encode('blob '+body.byteLength+'\0');
 const bytes=new Uint8Array(header.length+body.length);bytes.set(header);bytes.set(body,header.length);
 const hash=await crypto.subtle.digest('SHA-1',bytes);return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')===expected}catch{return false}
}
async function restoreSelectedHTML(tuple,cache){
 // A legacy alias is staged for regular releases. Accept it only if the exact build matches.
 for(const name of new Set([PREFIX+tuple.v,CACHE])){
   if(name===releaseCache(tuple.v,tuple.b,tuple.g))continue;
   if(!(await caches.keys()).includes(name))continue;
   const source=await caches.open(name),response=await source.match(INDEX),text=await validatedHTML(response,tuple);
   if(text!==null){await cache.put(INDEX,htmlResponse(text));return await cache.match(INDEX)}
 }
 // Same-origin current file may be the exact selected build; never serve a different build silently.
 const response=await fetchForRecovery(INDEX),live=await validatedHTML(response,tuple);
 if(live!==null){await cache.put(INDEX,htmlResponse(live));return await cache.match(INDEX)}
 // An immutable, digest-checked historical file can restore the audited production release.
 const archive=sameOriginProduction&&RECOVERY_ARCHIVES[tuple.v+'/'+tuple.b+'/'+tuple.g];
 if(archive){const raw=await fetchForRecovery('https://raw.githubusercontent.com/StefVB92/iv-calculator/'+archive.commit+'/index.html');const text=await validatedHTML(raw,tuple);
   if(text!==null&&await gitBlobMatches(text,archive.blob)){await cache.put(INDEX,htmlResponse(text));return await cache.match(INDEX)}
 }
 return null;
}
async function recoveryCandidate(){
 const t={v:VERSION,b:BUILD,g:RELEASE_GENERATION};
 if(!await existingHTML(CACHE,t))return null;
 for(const f of FILES)if(!await caches.match(new URL(f,ROOT).href,{cacheName:CACHE}))return null;
 return t;
}
async function pinnedHTMLMissing(){
 const v=await selected();if(!v)return false;
 const b=await selectedBuild(v),g=await selectedGeneration(v);
 return !await existingHTML(releaseCache(v,b,g),{v,b,g},true);
}
const escapeRecovery=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function recoveryResponse(tuple){
 const candidate=await recoveryCandidate().catch(()=>null);
 const other=candidate&&!tupleEqual(tuple,candidate)?candidate:null;
 const display=t=>'v'+escapeRecovery(t.v)+(t.b?' · Build '+escapeRecovery(t.b):'');
 const payload=other?JSON.stringify({type:'RECOVER_RELEASE',selected:tuple,version:other.v,build:other.b}).replace(/</g,'\\u003c'):'null';
 const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="light dark"><title>IV Calculator — App recovery</title><style>:root{color-scheme:light dark;--bg:#fff;--fg:#16181c;--muted:#555b65;--border:#d9dce1;--panel:#f4f5f7}@media(prefers-color-scheme:dark){:root{--bg:#16181c;--fg:#f4f5f7;--muted:#aeb3be;--border:#3a3e45;--panel:#22252a}}:root[data-theme=dark]{color-scheme:dark;--bg:#16181c;--fg:#f4f5f7;--muted:#aeb3be;--border:#3a3e45;--panel:#22252a}:root[data-theme=light]{color-scheme:light;--bg:#fff;--fg:#16181c;--muted:#555b65;--border:#d9dce1;--panel:#f4f5f7}*{box-sizing:border-box}body{font-family:system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--fg);margin:0;padding:max(20px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(20px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));min-height:100vh;display:grid;place-items:center}main{max-width:440px;width:100%;text-align:center}h1{font-size:25px;margin:0}header small{color:var(--muted)}h2{font-size:21px;margin:22px 0 8px}p{line-height:1.45;color:var(--muted)}section{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:12px;margin:18px 0;text-align:left}section p{display:flex;justify-content:space-between;gap:12px;margin:6px 0;font-size:14px}strong{color:var(--fg)}button{display:block;width:100%;min-height:44px;font:inherit;font-weight:600;border-radius:9px;border:1px solid var(--border);padding:10px;background:var(--panel);color:var(--fg);margin-top:10px}button.primary{background:#2469d7;color:#fff;border-color:#2469d7}button:disabled{opacity:.55}#status{min-height:1.3em;font-size:14px}</style></head><body><main><header><h1>IV Calculator</h1><small>by StefVB</small></header><h2>App recovery</h2><p>The saved app version could not be restored.</p><p><strong>Recovery does not delete your calculation history or settings.</strong></p><section><p>Selected version <strong>'+display(tuple)+'</strong></p>'+(other?'<p>Available version <strong>'+display(other)+'</strong></p>':'')+'</section>'+(other?'<p>Restore the available release, or try the original version again. Your update preferences will stay unchanged.</p><button class="primary" id="restore">Restore app</button>':'<p>No verified replacement is available. If you are offline, reconnect to the internet and try again.</p>')+'<button id="retry">Try again</button><p id="status" role="status" aria-live="polite"></p></main><script>(function(){try{var raw=localStorage.getItem("iv-calculator-user-data-v2"),p=raw!==null?JSON.parse(raw)?.settings?.appearance:JSON.parse(localStorage.getItem("iv-calculator-settings")||"null")?.appearance;if(p==="light"||p==="dark")document.documentElement.dataset.theme=p}catch{}var message='+payload+';var retry=document.getElementById("retry"),button=document.getElementById("restore"),status=document.getElementById("status");retry.onclick=function(){location.reload()};if(button&&message)button.onclick=async function(){button.disabled=retry.disabled=true;status.textContent="Restoring app…";try{var worker=navigator.serviceWorker.controller;if(!worker)throw Error();var result=await new Promise(function(resolve,reject){var channel=new MessageChannel(),timer=setTimeout(function(){channel.port1.close();reject(Error())},15000);channel.port1.onmessage=function(e){clearTimeout(timer);channel.port1.close();resolve(e.data)};worker.postMessage(message,[channel.port2])});if(!result?.ok)throw Error();location.reload()}catch{status.textContent="Could not restore the app. Try again when online.";button.disabled=retry.disabled=false}}})();<\/script></body></html>';
 return new Response(page,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
let recoveryTail=Promise.resolve();
function serializeRecovery(task){const next=recoveryTail.then(task,task);recoveryTail=next.catch(()=>{});return next}
async function readOnlyNavigation(){
 // A rejected lock permits reads only. Never change selection, repair or clean up here.
 let tuple={v:VERSION,b:0,g:0};
 try{
   tuple=await selectedTuple();
   const name=releaseCache(tuple.v,tuple.b,tuple.g);
   for(const source of new Set([name,PREFIX+tuple.v,CACHE])){
     const response=await existingHTML(source,tuple,source===name);
     if(response&&tupleEqual(tuple,await selectedTuple()))return response;
   }
   tuple=await selectedTuple();
 }catch{}
 return recoveryResponse(tuple);
}
async function serveSelectedNavigation(){
 return serializeRecovery(async()=>{
   try{
   const v=await selected();
   if(v&&!await isRetiredTest(v)){
     const tuple=await selectedTuple(),stored=await existingHTML(releaseCache(tuple.v,tuple.b,tuple.g),tuple,true);
     if(stored&&tupleEqual(tuple,await selectedTuple()))return stored;
   }
   return await releaseLock(async()=>{
     await restoreTestRelease();
     const tuple=await selectedTuple(),name=releaseCache(tuple.v,tuple.b,tuple.g);
     const stored=await existingHTML(name,tuple,true);if(stored&&tupleEqual(tuple,await selectedTuple()))return stored;
     const c=await caches.open(name);
     try{const restored=await restoreSelectedHTML(tuple,c);if(restored&&tupleEqual(tuple,await selectedTuple()))return restored}catch{}
     const latest=await selectedTuple();
     if(!tupleEqual(tuple,latest)){const html=await existingHTML(releaseCache(latest.v,latest.b,latest.g),latest,true);if(html&&tupleEqual(latest,await selectedTuple()))return html;return recoveryResponse(await selectedTuple())}
     return recoveryResponse(tuple);
   })}catch{return readOnlyNavigation()}
 });
}
async function approveRecovery(data){
 return serializeRecovery(()=>releaseLock(async()=>{
   try{const pinned=await selectedTuple();
     if(!data.selected||!tupleEqual(pinned,data.selected)||data.version!==VERSION||data.build!==BUILD)throw Error('Recovery selection changed');
     const c=await caches.open(releaseCache(pinned.v,pinned.b,pinned.g));
     if(await validatedHTML(await c.match(INDEX),pinned,true)!==null)return {ok:true}; // Original release has already been repaired.
     const candidate=await recoveryCandidate();if(!candidate||tupleEqual(candidate,pinned))throw Error('Missing replacement');
     if(!tupleEqual(pinned,await selectedTuple()))throw Error('Recovery selection changed');
     await select(VERSION,BUILD);
     return {ok:true,version:VERSION,build:BUILD,generation:RELEASE_GENERATION};
   }catch{return {ok:false}}
 })).catch(()=>({ok:false}));
}

/* N18: conservative, scope-local retention of successfully opened releases.
   Never delete a cache container: cache names are shared across an origin.
   Unknown historical caches and unconfirmed staged releases are not candidates. */
const RETENTION_KEY=new URL('__iv_confirmed_releases_v1__',ROOT).href;
const RELEASE_LOCK='iv-calculator-release-lock:'+ROOT.href;
const RETAIN_CONFIRMED=3;
function releaseLock(task){
 const locks=self.navigator?.locks;
 return locks?.request?locks.request(RELEASE_LOCK,{mode:'exclusive'},task):task();
}
function managedTuple(t){
 return !!t&&typeof t.v==='string'&&/^\d+\.\d+\.\d+$/.test(t.v)&&Number.isSafeInteger(t.b)&&t.b>0&&t.g===1&&!RETIRED_TEST_RELEASES.has(t.v);
}
function retentionPlan(history,current){
 if(!managedTuple(current)||!Array.isArray(history)||history.length>1000||history.some(t=>!managedTuple(t)))throw Error('Uncertain release history');
 if(new Set(history.map(t=>t.v+'/'+t.b+'/'+t.g)).size!==history.length)throw Error('Duplicate release history');
 const ordered=[current,...history.filter(t=>!tupleEqual(t,current))];
 return {ordered,keep:ordered.slice(0,RETAIN_CONFIRMED),older:ordered.slice(RETAIN_CONFIRMED)};
}
async function readRetention(){
 const c=await caches.open(META),r=await c.match(RETENTION_KEY);
 return r?JSON.parse(await r.text()):[];
}
async function saveRetention(history){
 const c=await caches.open(META);
 await c.put(RETENTION_KEY,new Response(JSON.stringify(history)));
}
function scopedClient(client){
 try{const u=new URL(client.url);return u.origin===ROOT.origin&&u.pathname.startsWith(ROOT.pathname)}catch{return false}
}
function appClient(client){
 if(!client?.id||!scopedClient(client))return false;
 const u=new URL(client.url);
 return u.pathname===ROOT.pathname||u.pathname===new URL(INDEX).pathname;
}
async function safeCleanup(source,current){
 if(!appClient(source)||self.registration.active?.state!=='activated'||self.registration.installing||self.registration.waiting)return false;
 if(!tupleEqual(current,await selectedTuple()))return false;
 const clients=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(scopedClient);
 return clients.length===1&&clients[0].id===source.id&&appClient(clients[0])&&
   !self.registration.installing&&!self.registration.waiting&&self.registration.active?.state==='activated'&&tupleEqual(current,await selectedTuple());
}
const scopedAssets=new Set([INDEX,...FILES.map(f=>new URL(f,ROOT).href)]);
async function removeOwnedEntries(name,tuple,source,current){
 if(!(await caches.keys()).includes(name))return true;
 const c=await caches.open(name),entries=(await c.keys()).filter(r=>scopedAssets.has(r.url));
 if(!entries.length)return true;
 const html=await validatedHTML(await c.match(INDEX),tuple);
 // Without matching HTML we cannot establish ownership of these entries.
 if(html===null||!html.includes('const RELEASE_GENERATION='+tuple.g+';'))return false;
 if(!await safeCleanup(source,current))return false;
 // Delete HTML last, so an interrupted cleanup can verify ownership on retry.
 entries.sort((a,b)=>Number(a.url===INDEX)-Number(b.url===INDEX));
 for(const entry of entries){
   if(!await safeCleanup(source,current))return false;
   if(!await c.delete(entry))return false;
 }
 return !(await c.keys()).some(r=>scopedAssets.has(r.url));
}
async function confirmRelease(source,data){
 // No cleanup without a cross-worker lock. Never block app startup or updates for cleanup.
 const locks=self.navigator?.locks;
 if(!locks?.request||!appClient(source))return false;
 const current={v:VERSION,b:BUILD,g:RELEASE_GENERATION};
 if(!managedTuple(current)||!tupleEqual(current,{v:data.version,b:data.build,g:data.generation}))return false;
 try{return await locks.request(RELEASE_LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
   if(!lock||!tupleEqual(current,await selectedTuple()))return false;
   const candidate=await recoveryCandidate();
   if(!candidate||!tupleEqual(current,candidate))return false;
   const plan=retentionPlan(await readRetention(),current);
   await saveRetention(plan.ordered);
   if(!plan.older.length||!await safeCleanup(source,current))return true;
   let retained=plan.ordered;
   for(const old of plan.older){
     if(!await safeCleanup(source,current))break;
     const name=releaseCache(old.v,old.b,old.g);
     if(name===CACHE||name===META)continue;
     // Alias is shared across builds of a version. Never touch one used by a kept release.
     if(!plan.keep.some(t=>t.v===old.v)){
       const alias=PREFIX+old.v;
       if(alias!==name)await removeOwnedEntries(alias,old,source,current);
     }
     if(await removeOwnedEntries(name,old,source,current)){
       retained=retained.filter(t=>!tupleEqual(t,old));
       await saveRetention(retained);
     }
   }
   return true;
 })}catch{return false}
}

// Stage completely before allowing a silent migration of the metadata-only test releases.
async function restoreTestRelease(){const current=await selected();if(!await isRetiredTest(current)||!await staged())return false;await select(VERSION,BUILD);return true}
// N23: lock only the selection/staging transaction, never the lifecycle calls.
const workerTuple={v:VERSION,b:BUILD,g:RELEASE_GENERATION};
function releaseOrder(a,b){
 const av=a.v.split('.').map(Number),bv=b.v.split('.').map(Number);
 for(let i=0;i<3;i++)if(av[i]!==bv[i])return av[i]-bv[i];
 return a.g-b.g||a.b-b.b;
}
async function approveUpdate(data,hotfix=false){
 try{
   await releaseLock(async()=>{
     if(data.version!==VERSION||(data.build!==undefined&&data.build!==BUILD)||(data.generation!==undefined&&data.generation!==RELEASE_GENERATION)||!await staged())throw Error('Release not eligible');
     const pinned=await selectedTuple();
     if(hotfix&&(!FORCED||data.build!==BUILD||pinned.v!==VERSION))throw Error('Hotfix not eligible');
     if(await selected()&&releaseOrder(workerTuple,pinned)<0)throw Error('Stale release');
     if(!tupleEqual(workerTuple,pinned))await select(VERSION,BUILD);
   });
   await self.skipWaiting();
   return await releaseLock(async()=>{
     if(!tupleEqual(workerTuple,await selectedTuple())||!await staged())throw Error('Release selection changed');
     return {ok:true,version:VERSION,build:BUILD,generation:RELEASE_GENERATION};
   });
 }catch{return {ok:false}}
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const activate=await releaseLock(async()=>{await stage();return await isRetiredTest(await selected())||await pinnedHTMLMissing()});
 if(activate)await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await releaseLock(async()=>{if(!await selected()){if(!await staged())throw Error('Missing release');await select(VERSION,BUILD)}else await restoreTestRelease()});
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{
 const reply=data=>e.ports[0]?.postMessage(data);
 if(e.data?.type==='CONFIRM_RELEASE'){e.waitUntil(confirmRelease(e.source,e.data));return}
 if(e.data?.type==='RECOVER_RELEASE'){e.waitUntil(approveRecovery(e.data).then(reply));return}
 if(e.data?.type==='GET_VERSION'){reply({version:VERSION,build:BUILD,forced:FORCED,generation:RELEASE_GENERATION});return}
 if(e.data?.type==='SKIP_WAITING'){e.waitUntil((async()=>{
   const activate=await releaseLock(async()=>{if(!await selected()&&await staged()){await select(VERSION,BUILD);return true}return false});
   if(activate)await self.skipWaiting();
 })().catch(()=>{}));return}
 if(e.data?.type==='APPROVE_RELEASE'){e.waitUntil(approveUpdate(e.data).then(reply));return}
 if(e.data?.type==='APPLY_HOTFIX'){e.waitUntil(approveUpdate(e.data,true).then(reply));return}
});
// N27: read existing caches only, using an exact-release alias for known scoped assets.
async function serveSelectedAsset(request){
 for(let attempt=0;attempt<2;attempt++){
  const tuple=await selectedTuple(),name=releaseCache(tuple.v,tuple.b,tuple.g);
  const primary=await caches.match(request,{cacheName:name});
  if(primary){if(tupleEqual(tuple,await selectedTuple()))return primary;continue}
  if(FILES.some(f=>new URL(f,ROOT).href===request.url)){
   for(const source of new Set([PREFIX+tuple.v,CACHE])){
    if(source===name||!await existingHTML(source,tuple))continue;
    const response=await caches.match(request,{cacheName:source});
    if(response?.ok&&tupleEqual(tuple,await selectedTuple()))return response;
   }
  }
  if(tupleEqual(tuple,await selectedTuple()))break;
 }
 return fetch(request);
}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 // I13: the timeline is independently updated online content, never a pinned app asset.
 const timelinePath=new URL('timeline/',ROOT).pathname;
 if(u.pathname===timelinePath.slice(0,-1)||u.pathname.startsWith(timelinePath)){
   e.respondWith(fetch(e.request,{cache:'no-store'}).catch(()=>new Response('The development timeline requires an internet connection.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})));return
 }
 // Historical release notes are fetched only on demand; never serve from an app cache.
 if(u.pathname===new URL('release-notes-archive.json',ROOT).pathname){e.respondWith(fetch(e.request,{cache:'no-store'}));return}
 if(u.pathname===new URL('service-announcements.json',ROOT).pathname){e.respondWith(fetch(e.request,{cache:'no-store'}));return}
 const navigation=e.request.mode==='navigate'||u.pathname===ROOT.pathname||u.pathname===INDEX.pathname;
 if(navigation){e.respondWith(serveSelectedNavigation());return}
 e.respondWith(serveSelectedAsset(e.request));
});
