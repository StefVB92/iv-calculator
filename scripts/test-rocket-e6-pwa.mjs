// E6: exact production candidate, native service-worker migration on isolated loopback.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
// Actual service worker lifecycle, with isolated fresh Chromium profile and loopback origin.
// Prior public release and production candidate both served byte-for-byte; production Rocket feed read-only.
const iv=fs.readFileSync(process.argv[2],'utf8'),oldDir=process.argv[3],root=process.cwd();
const original=fs.readFileSync('index.html','utf8');
const candidate=original;
assert.ok(candidate.includes("const BUILD=39;"));
let release='old',offline=false;
const server=http.createServer((req,res)=>{
 try{
  if(offline){res.statusCode=503;res.end();return}
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  const dir=release==='old'?oldDir:root;
  const file=path.resolve(dir,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(dir+path.sep))throw Error();
  const b=release==='new'&&pathname==='/index.html'?Buffer.from(candidate):fs.readFileSync(file);
  if(/(?:index\.html|sw\.js|manifest\.webmanifest|icon-192\.png|icon-512\.png)$/.test(pathname))console.log('HTTP',release,pathname,b.length);
  res.setHeader('Cache-Control','no-store');res.setHeader('content-type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.json')||file.endsWith('.webmanifest')?'application/json':file.endsWith('.js')?'application/javascript':file.endsWith('.png')?'image/png':'application/octet-stream');res.end(b);
 }catch{res.statusCode=404;res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-browser-'));
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:'ignore'});
let ws;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let count=0;const eq=(a,b)=>{assert.deepEqual(a,b);count++};
try{
 let port;for(let i=0;i<100;i++){try{port=fs.readFileSync(path.join(temp,'DevToolsActivePort'),'utf8').split('\n')[0];break}catch{await sleep(100)}}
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
 // Block external non-Rocket requests; pin IV to the validated source to avoid unrelated network changes.
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`const originalFetch=window.fetch.bind(window);window.fetch=(u,o)=>String(u).includes('/pokemon-data/pokemon-database-v1.json')?Promise.resolve(new Response(${JSON.stringify(iv)},{status:200,headers:{'Content-Type':'application/json'}})):originalFetch(u,o);`});
 const e=id=>"document.getElementById("+JSON.stringify(id)+")";
 const version=()=>evalJS("document.getElementById('buildInfo')?.textContent");
 const state=()=>evalJS("JSON.parse(localStorage.getItem('iv-calculator-user-data-v2'))");
 const key='iv-calculator-user-data-v2';
 await cdp('Page.navigate',{url:origin+'/index.html'});
 await until("document.getElementById('buildInfo')?.textContent.includes('v1.9.6 · Build 11') && navigator.serviceWorker.controller!==null && !!localStorage.getItem('iv-calculator-user-data-v2')");
 eq(await version(),'v1.9.6 · Build 11');
 // Seed valid history/settings/favorites into real existing schema using the prior app's own transactional writer.
 eq(await evalJS(`(()=>{const k='iv-calculator-user-data-v2',d=JSON.parse(localStorage.getItem(k));d.settings={...d.settings,autoUpdates:true,doNotPrompt:false,appearance:'dark',historyCapacity:50,keepHistory:true,featureChoices:{quickTour:'chosen',historyCapacity:'chosen',doNotPrompt:'chosen',rank1Detection:'chosen'}};d.lastRelease='1.9.6';d.history=[{id:'pwa-test',value:'PWA test history',time:Date.now(),count:2}];d.favorites={pvp:['bulbasaur'],raid:['bulbasaur'],leagues:[]};d.achievements.calculations=19;d.announcementReads={};localStorage.setItem(k,JSON.stringify(d));return true})()`),true);
 await cdp('Page.reload');await until("document.getElementById('buildInfo')?.textContent.includes('v1.9.6 · Build 11') && JSON.parse(localStorage.getItem('iv-calculator-user-data-v2')).settings.autoUpdates===true && navigator.serviceWorker.controller!==null");
 const before=await state();eq(before.schema,8);eq(before.history.length,1);eq(before.settings.historyCapacity,50);eq(before.settings.appearance,'dark');
 release='new';
 await evalJS("(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()})()");
 await until("(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting)()");
 eq(await version(),'v1.9.6 · Build 11');
 // Real update protocol, explicit approval message as used by the app.
 const reply=await evalJS(`(async()=>{const r=await navigator.serviceWorker.getRegistration();return new Promise((resolve,reject)=>{const c=new MessageChannel();c.port1.onmessage=e=>resolve(e.data);setTimeout(()=>reject(Error('timeout')),15000);r.waiting.postMessage({type:'APPROVE_RELEASE',version:'1.9.7',build:39,generation:1},[c.port2])})})()`);
 eq(reply.ok,true);
 await until("(async()=>{const w=navigator.serviceWorker.controller;if(!w)return false;return new Promise(resolve=>{const c=new MessageChannel();c.port1.onmessage=e=>resolve(e.data.version==='1.9.7');w.postMessage({type:'GET_VERSION'},[c.port2]);setTimeout(()=>resolve(false),1000)})})()");
 await cdp('Page.reload');
 await until("document.getElementById('buildInfo')?.textContent.includes('v1.9.7 · Build 39') && !document.getElementById('pvpSearch').disabled");
 eq(await version(),'v1.9.7 · Build 39');
 const after=await state();eq(after.schema,9);eq(after.history,before.history);eq(after.favorites,before.favorites);eq(after.achievements,before.achievements);eq(after.logoPreference,before.logoPreference);
 eq(after.settings.appearance,'dark');eq(after.settings.historyCapacity,50);eq(after.settings.autoUpdates,true);eq(after.settings.doNotPrompt,false);eq(after.settings.featureChoices,before.settings.featureChoices);eq(await evalJS("['autoIvUpdates','autoXpUpdates','autoRocketUpdates'].every(id=>document.getElementById(id).checked)"),true);
 // Wait for the real post-update dialog, then dismiss via its normal control.
 await until(e('whatsNewDialog')+'.open');eq(await evalJS(e('whatsNewIntro')+'.textContent.includes("v1.9.7")'),true);
 await evalJS(e('dismissWhatsNew')+'.click()');await until('!'+e('whatsNewDialog')+'.open');
 await sleep(600);
 for(let i=0;i<4;i++){if(!await evalJS(e('featureDialog')+'.open'))break;await evalJS(e('featureLater')+'.click()');await sleep(600)}
 await until('!'+e('featureDialog')+'.open');
 await until("typeof document.getElementById('rocketOpen').onclick==='function'");
 await until("typeof document.getElementById('rocketOpen').onclick==='function'");await evalJS('(async()=>{await document.getElementById("rocketOpen").onclick();return true})()');await until(e('rocketDialog')+'.open');
 await evalJS('(async()=>{await document.getElementById("rocketDialogRefresh").onclick();return true})()');
 await until(e('rocketRefreshStatus')+'.textContent.includes("saved") || '+e('rocketRefreshStatus')+'.textContent.includes("updated") || '+e('rocketRefreshStatus')+'.textContent.includes("up to date")');
 eq(await evalJS(e('rocketDbVersion')+'.textContent.endsWith("1")'),true);
 eq(await evalJS("!!localStorage.getItem('iv-calculator-rocket-db-cache')"),true);
 eq(await evalJS("JSON.parse(localStorage.getItem('iv-calculator-rocket-db-cache')).manifest.schema"),2);
 eq(await evalJS("JSON.parse(localStorage.getItem('iv-calculator-rocket-db-cache')).manifest.sha256"),'9b336421c8c255c6f03ee758994bfd897dd6953fdfc67529387de9bc6cced554');
 await evalJS(e('rocketDialog')+'.close()');
 // Network outage including local origin; actual SW must serve installed app and Rocket local cache.
 offline=true;
 await cdp('Network.enable');await cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await evalJS('window.__e6BeforeOfflineReload=true');
 await cdp('Page.reload');await until("!window.__e6BeforeOfflineReload && document.readyState==='complete' && document.getElementById('buildInfo')?.textContent.includes('v1.9.7 · Build 39') && !document.getElementById('pvpSearch').disabled && typeof document.getElementById('rocketOpen').onclick==='function' && typeof document.getElementById('rocketDialogRefresh').onclick==='function'");
 eq(await version(),'v1.9.7 · Build 39');eq((await state()).history,before.history);
 eq(await evalJS("!!localStorage.getItem('iv-calculator-rocket-db-cache')"),true);
 await evalJS("document.querySelectorAll('dialog[open]').forEach(d=>d.close())");
 await evalJS('(async()=>{await document.getElementById("rocketOpen").onclick();return true})()');await until(e('rocketDialog')+'.open');
 eq(await evalJS(e('rocketDbVersion')+'.textContent.endsWith("1")'),true);
 await evalJS("document.querySelector('[data-rocket-tab=arlo]').onclick()");
 eq(await evalJS("document.querySelector('#rocketList .rocketSlot').textContent.includes('Grimer')"),true);
 await evalJS('(async()=>{await document.getElementById("rocketDialogRefresh").onclick();return true})()');
 await until(e('rocketRefreshStatus')+'.textContent.includes("offline")');eq(await evalJS(e('rocketRefreshStatus')+'.textContent.includes("offline")'),true);
 eq(await evalJS(e('rocketDbVersion')+'.textContent.endsWith("1")'),true);
 console.log(count+' native service-worker migration and offline assertions passed');
}finally{ws?.close();chrome.kill();server.close();await sleep(200);fs.rmSync(temp,{recursive:true,force:true})}
