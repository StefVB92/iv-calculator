// Native headless browser smoke test on isolated local HTTP, no service worker.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const iv=fs.readFileSync(process.argv[2],'utf8'),root=process.cwd();
const server=http.createServer((req,res)=>{
 try{
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  const file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(root+path.sep))throw Error();
  const b=fs.readFileSync(file);
  res.setHeader('content-type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.json')?'application/json':file.endsWith('.js')?'application/javascript':file.endsWith('.png')?'image/png':'application/octet-stream');if(pathname.startsWith('/rocket-e2-fixtures/2/manifest.json'))setTimeout(()=>res.end(b),1000);else res.end(b);
 }catch{res.statusCode=404;res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-browser-'));
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{stdio:'ignore'});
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
 const until=async expression=>{for(let i=0;i<150;i++){try{if(await evalJS(expression))return}catch{}await sleep(100)}throw Error('Timeout: '+expression)};
 const html=fs.readFileSync('index.html','utf8');
 const xp=JSON.parse(html.match(/^const XP_BASE=(.*);$/m)[1]);
 const ivBase=JSON.parse(iv);
 const baseManifest=JSON.parse(fs.readFileSync('scripts/rocket/independent-baseline/manifest.json','utf8'));
 const basePackage=JSON.parse(fs.readFileSync('scripts/rocket/independent-baseline/'+baseManifest.file,'utf8'));
 // Each round supplies a newer synthetic revision of the validated datasets.
 const makeRound=(i,failed)=>{
  const ivData={...ivBase,version:4+i};
  const xpData={...xp,version:4+i};
  const rocketData={...basePackage,version:2+i};
  const payload=JSON.stringify(rocketData),sha256=createHash('sha256').update(payload).digest('hex');
  const manifest={...baseManifest,version:rocketData.version,sha256,size:Buffer.byteLength(payload),file:'revisions/'+rocketData.version+'-'+sha256+'.json'};
  return {failed,iv:JSON.stringify(ivData),xp:JSON.stringify(xpData),manifest:JSON.stringify(manifest),payload};
 };
 const round=makeRound(0,'none');
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:'window.dbRound='+JSON.stringify(round)+';window.dbRequests=[];const originalFetch=window.fetch.bind(window);window.fetch=(u,o)=>{const s=String(u),r=window.dbRound;let kind,body;if(s.includes("/pokemon-data/pokemon-database-v1.json")){kind="iv";body=r.iv}else if(s.includes("/xp-data/xp-database-v2.json")){kind="xp";body=r.xp}else if(s.includes("/test-v1.9.7-rocket-independent-data/")){kind="rocket";body=s.endsWith("/manifest.json")?r.manifest:r.payload}else return originalFetch(u,o);window.dbRequests.push(kind);return Promise.resolve(new Response(r.failed===kind?"unavailable":body,{status:r.failed===kind?503:200,headers:{"Content-Type":"application/json"}}));};'});
 const e=id=>"document.getElementById("+JSON.stringify(id)+")";
 const keys=['rocket-b1-iv-calculator-pokemon-db-v1-protected-cache','rocket-b1-iv-calculator-xp-db-v2-cache','rocket-b35-iv-calculator-rocket-remote-cache'];
 const state=()=>evalJS('['+keys.map((k,i)=>'JSON.parse(localStorage.getItem('+JSON.stringify(k)+')||"null")'+(i===2?'?.manifest?.version':'?.version')).join(',')+']');
 await cdp('Page.navigate',{url:origin+'/index.html'});await until("typeof document.getElementById('dbCheck')?.onclick==='function' && !document.getElementById('pvpSearch').disabled");
 // All auto-update switches off; manual combined control must still check all three.
 for(const id of ['autoIvUpdates','autoXpUpdates','autoRocketUpdates'])await evalJS('if('+e(id)+'.checked)'+e(id)+'.click()');
 await until("['autoIvUpdates','autoXpUpdates','autoRocketUpdates'].every(id=>!document.getElementById(id).checked)");
 await sleep(500);
 const statuses=['dbStatus','xpDbStatus','rocketDbStatus'];
 let expected=[1,3,1];
 for(const [i,failed] of ['none','iv','xp','rocket','none'].entries()){
  const data=makeRound(i,failed);
  await evalJS('window.dbRound='+JSON.stringify(data)+';window.dbRequests=[]');
  await evalJS('(async()=>{await document.getElementById("dbCheck").onclick();return true})()');
  eq(await evalJS(e('dbCheck')+'.disabled'),false);
  eq(await evalJS('[...new Set(window.dbRequests)].sort()'),['iv','rocket','xp']);
  const actual=await state();
  const want=[4+i,4+i,2+i];
  expected=expected.map((v,j)=>['iv','xp','rocket'][j]===failed?v:want[j]);
  console.log('Combined refresh',failed,JSON.stringify(actual),JSON.stringify(await evalJS('['+statuses.map(x=>e(x)+'.textContent').join(',')+']')));
  eq(actual,expected);
  const text=await evalJS('['+statuses.map(x=>e(x)+'.textContent').join(',')+']');
  for(const [j,name] of ['iv','xp','rocket'].entries())eq(text[j].includes('Last working data retained.'),name===failed);
 }
 eq(await evalJS("['autoIvUpdates','autoXpUpdates','autoRocketUpdates'].every(id=>!document.getElementById(id).checked)"),true);
 console.log(count+' native Build 36 combined database failure assertions passed');
}finally{ws?.close();chrome.kill();server.close();await sleep(200);fs.rmSync(temp,{recursive:true,force:true})}
