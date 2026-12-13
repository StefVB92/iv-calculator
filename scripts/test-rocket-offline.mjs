// Focused actual worker/offline restart test on isolated loopback.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
// Actual service worker lifecycle, with isolated fresh Chromium profile and loopback origin.
// Prior public release served unmodified; candidate adapted ONLY in-memory for shared production-style keys and local SW.
const iv=fs.readFileSync(process.argv[2],'utf8'),root=process.cwd();
const original=fs.readFileSync('index.html','utf8');
const candidate=original.replaceAll("if(false&&'serviceWorker'","if(location.hostname==='127.0.0.1'&&'serviceWorker'");
assert.notEqual(candidate,original);
let offline=false,offlineRequests=0;
const server=http.createServer((req,res)=>{
 try{
  if(offline){offlineRequests++;res.statusCode=503;res.end();return}
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+path.sep))throw Error();
  const b=file.endsWith('/index.html')&&pathname==='/index.html'?Buffer.from(candidate):fs.readFileSync(file);
  res.setHeader('Cache-Control','no-store');res.setHeader('content-type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.json')||file.endsWith('.webmanifest')?'application/json':file.endsWith('.js')?'application/javascript':file.endsWith('.png')?'image/png':'application/octet-stream');res.end(b);
 }catch{res.statusCode=404;res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-browser-'));
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:'ignore'});
let ws;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let count=0;const eq=(a,b)=>{assert.deepEqual(a,b);count++};
try{
 let port;for(let i=0;i<300;i++){try{port=fs.readFileSync(path.join(temp,'DevToolsActivePort'),'utf8').split('\n')[0];break}catch{await sleep(100)}}
 if(!port)throw Error('Chromium did not start');
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(x=>x.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
 let id=0;const pending=new Map(),errors=[];
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)});
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const i=++id;pending.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}))});
 await cdp('Runtime.enable');await cdp('Page.enable');
 const evalJS=async expression=>{const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 const until=async expression=>{for(let i=0;i<150;i++){try{if(await evalJS(expression))return}catch{}await sleep(100)}console.log('PWA diagnostics',JSON.stringify(await evalJS(`(async()=>({url:location.href,title:document.title,ready:document.readyState,version:document.getElementById('buildInfo')?.textContent,controller:navigator.serviceWorker?.controller?.state,registrations:await navigator.serviceWorker?.getRegistrations().then(rs=>rs.map(r=>({scope:r.scope,active:r.active?.state,waiting:r.waiting?.state,installing:r.installing?.state}))),keys:Object.keys(localStorage),rocketOpen:{disabled:document.getElementById('rocketOpen')?.disabled,hidden:document.getElementById('rocketOpen')?.hidden,handler:typeof document.getElementById('rocketOpen')?.onclick},dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),body:document.body?.textContent.slice(0,200)}))()`)));console.log('Browser errors',JSON.stringify(errors.slice(0,10)));throw Error('Timeout: '+expression)};
 // Pin IV only when online; the offline launch must use the actual saved/embedded IV catalog.
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`const originalFetch=window.fetch.bind(window);window.fetch=(u,o)=>navigator.onLine&&String(u).includes('/pokemon-data/pokemon-database-v1.json')?Promise.resolve(new Response(${JSON.stringify(iv)},{status:200,headers:{'Content-Type':'application/json'}})):originalFetch(u,o);`});
 const e=id=>"document.getElementById("+JSON.stringify(id)+")";
 const key='rocket-b34-iv-calculator-rocket-remote-cache',userKey='rocket-b1-iv-calculator-user-data-v2';
 const saved=()=>evalJS("JSON.parse(localStorage.getItem("+JSON.stringify(key)+"))");
 const ready="document.getElementById('buildInfo')?.textContent.includes('v1.9.7 · Build 34') && typeof document.getElementById('rocketOpen').onclick==='function' && !document.getElementById('pvpSearch').disabled && !!navigator.serviceWorker.controller";
 await cdp('Page.navigate',{url:origin+'/index.html'});await until(ready);
 // Seed existing-user choices into the valid record already created by the fresh test app.
 await until("!!localStorage.getItem("+JSON.stringify(userKey)+")");
 eq(await evalJS(`(()=>{const k=${JSON.stringify(userKey)},d=JSON.parse(localStorage.getItem(k));d.settings={...d.settings,autoUpdates:false,autoIvUpdates:false,autoXpUpdates:false,autoRocketUpdates:false,featureChoices:{quickTour:'chosen',historyCapacity:'chosen',rank1Detection:'chosen',doNotPrompt:'chosen'}};d.lastRelease='1.9.7';d.history=[{id:'offline-test',value:'Offline retention test',time:Date.now(),count:1}];localStorage.setItem(k,JSON.stringify(d));return true})()`),true);
 await cdp('Page.reload');await until(ready);await sleep(3000);
 // Rocket packages require IV Rev4. With all automatic toggles off, explicitly refresh IV first.
 await evalJS('(async()=>{await document.getElementById("pvpDialogRefresh").onclick();return true})()');
 await until("JSON.parse(localStorage.getItem('rocket-b1-iv-calculator-pokemon-db-v1-protected-cache')||'null')?.version===4");
 eq(await evalJS("JSON.parse(localStorage.getItem('rocket-b1-iv-calculator-pokemon-db-v1-protected-cache')).version"),4);
 // Invoke the existing async handler directly; actual refresh and HTTPS package fetch are unchanged.
 await evalJS('(async()=>{await document.getElementById("rocketDialogRefresh").onclick();return true})()');
 console.log('Online Rocket refresh status:',await evalJS(e('rocketRefreshStatus')+'.textContent'));
 await until("!!localStorage.getItem("+JSON.stringify(key)+")");
 const record=await saved();eq(record.manifest.version,1);eq(record.manifest.source.runId,49078786249);
 const history=await evalJS("JSON.parse(localStorage.getItem("+JSON.stringify(userKey)+")).history");
 eq(history.length,1);
 // Confirm the service worker owns the exact cached app before cutting the network.
 eq(await evalJS("(async()=>{const r=await caches.match(new URL('index.html',location.href).href,{cacheName:'iv-calculator-release-1.9.7-build-34'});return !!r&&(await r.text()).includes('const BUILD=34;')})()"),true);
 offline=true;
 await cdp('Network.enable');await cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await cdp('Page.navigate',{url:'about:blank'});await cdp('Page.navigate',{url:origin+'/index.html'});
 await until(ready);await sleep(3000);
 eq(await evalJS("navigator.onLine"),false);
 eq(await evalJS(e('buildInfo')+'.textContent'),'v1.9.7 · Build 34');
 eq(await saved(),record);
 eq(await evalJS("JSON.parse(localStorage.getItem("+JSON.stringify(userKey)+")).history"),history);
 await evalJS("document.querySelectorAll('dialog[open]').forEach(d=>d.close())");
 await evalJS('(async()=>{await document.getElementById("rocketOpen").onclick();return true})()');
 eq(await evalJS(e('rocketDialog')+'.open'),true);
 eq(await evalJS(e('rocketDbVersion')+'.textContent.endsWith("1")'),true);
 await evalJS("document.querySelector('[data-rocket-tab=arlo]').onclick()");
 eq(await evalJS("document.querySelector('#rocketList .rocketSlot').textContent.includes('Grimer')"),true);
 await evalJS('(async()=>{await document.getElementById("rocketDialogRefresh").onclick();return true})()');
 eq(await evalJS(e('rocketRefreshStatus')+'.textContent.includes("offline")'),true);
 eq(await saved(),record);
 eq(await evalJS(e('rocketDbVersion')+'.textContent.endsWith("1")'),true);
 console.log(count+' focused native offline restart assertions passed; local requests during outage: '+offlineRequests);
}finally{ws?.close();chrome.kill();server.close();await sleep(200);fs.rmSync(temp,{recursive:true,force:true})}
