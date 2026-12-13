// Native headless browser smoke test on isolated local HTTP, no service worker.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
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
 // Deliberately fail every IV download and leave the installed IV catalog at Rev1.
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`const originalFetch=window.fetch.bind(window);window.fetch=(u,o)=>String(u).includes('/pokemon-data/pokemon-database-v1.json')?Promise.reject(Error('Test IV source unavailable')):originalFetch(u,o);`});
 const go=async scenario=>{
  await cdp('Page.navigate',{url:origin+'/index.html'+(scenario?'?rocket-test='+scenario:'')});
  await sleep(350);await until("document.getElementById('rocketDbVersion')?.textContent.includes('Rev.') && !document.getElementById('pvpSearch').disabled");
 };
 const e=id=>"document.getElementById("+JSON.stringify(id)+")";
 const refresh=async()=>{await evalJS(e('rocketDialogRefresh')+'.click()');await until(e('rocketRefreshStatus')+'.textContent.includes("saved") || '+e('rocketRefreshStatus')+'.textContent.includes("updated") || '+e('rocketRefreshStatus')+'.textContent.includes("up to date") || '+e('rocketRefreshStatus')+'.textContent.includes("failed")');return evalJS(e('rocketRefreshStatus')+'.textContent')};
 const open=async()=>{await evalJS(e('rocketOpen')+'.click()');await until(e('rocketDialog')+'.open')};
 const close=async()=>{await evalJS(e('rocketDialog')+'.close()');await until('!'+e('rocketDialog')+'.open')};
 const rev=()=>evalJS(e('rocketDbVersion')+'.textContent');
 await go('1');
 // Set the actual UI toggle off (default initial preference can depend on test storage).
 await evalJS("if(document.getElementById('autoRocketUpdates').checked)document.getElementById('autoRocketUpdates').click()");
 await open();eq(await evalJS("document.querySelector('#rocketTestNotice a')?.getAttribute('href')"),'https://leekduck.com/rocket-lineups/');
 eq(await evalJS(e('rocketTestNoticeText')+'.textContent.includes("simulated")'),true);
 eq((await refresh()).includes('updated'),true);await close();
 await go('2');await open();eq((await rev()).endsWith('1'),true);
 await evalJS("document.querySelector('[data-rocket-tab=arlo]').click()");
 await evalJS("document.querySelector('#rocketList .rocketCoverageToggle').click()");
 eq(await evalJS("document.querySelector('#rocketList .rocketCoverageToggle').getAttribute('aria-expanded')"),'true');
 eq(await evalJS("document.querySelector('#rocketList .rocketSlot').textContent.includes('Grimer')"),true);
 eq((await refresh()).includes('updated'),true);eq((await rev()).endsWith('2'),true);
 eq(await evalJS(e('rocketDialog')+'.open'),true);
 eq(await evalJS("document.querySelector('[data-rocket-tab=arlo]').getAttribute('aria-pressed')"),'true');
 eq(await evalJS("document.querySelector('#rocketList .rocketCoverageToggle').getAttribute('aria-expanded')"),'true');
 eq(await evalJS("document.querySelector('#rocketList .rocketSlot').textContent.includes('Cubone')"),true);
 await close();await open();eq(await evalJS("document.querySelector('[data-rocket-tab=grunts]').getAttribute('aria-pressed')"),'true');
 await close();await go('bad');await open();eq((await refresh()).includes('failed'),true);eq((await rev()).endsWith('2'),true);
 await close();await go('1');await open();eq((await refresh()).includes('failed'),true);eq((await rev()).endsWith('2'),true);
 await close();await go('3');await open();await evalJS("document.querySelector('[data-rocket-tab=arlo]').click()");
 eq((await refresh()).includes('updated'),true);eq((await rev()).endsWith('3'),true);eq(await evalJS("document.querySelector('#rocketList .rocketSlot').textContent.includes('Grimer')"),true);
 eq(await evalJS(e('rocketSourceVerified')+'.textContent.includes("unavailable or outdated")'),true);
 await close();await go('');await open();eq((await rev()).endsWith('1'),true);eq(await evalJS("document.querySelector('#rocketTestNotice a')?.getAttribute('href')"),'https://leekduck.com/rocket-lineups/');
 eq(await evalJS(e('rocketTestNoticeText')+'.textContent.includes("real line-ups")'),true);
 eq((await refresh()).includes('updated'),true);eq((await rev()).endsWith('1'),true);
 eq(await evalJS("!!localStorage.getItem('rocket-b35-iv-calculator-rocket-remote-cache')"),true);
 eq(await evalJS("JSON.parse(localStorage.getItem('rocket-b35-iv-calculator-rocket-remote-cache')).manifest.source.runId"),49078786249);
 eq(await evalJS(e('pvpDialogDbRevision')+'.textContent.endsWith("1")'),true);
 eq(await evalJS("JSON.parse(localStorage.getItem('rocket-b35-iv-calculator-rocket-remote-cache')).manifest.schema"),2);
 await close();await go('new');await open();await evalJS("document.querySelector('[data-rocket-tab=arlo]').click()");
 eq((await refresh()).includes('updated'),true);eq((await rev()).endsWith('4'),true);
 eq(await evalJS("document.querySelector('#rocketList .rocketSlot').textContent.includes('Test Form')"),true);
 eq(await evalJS("document.querySelector('#rocketList .rocketEncounters').textContent.includes('CP')"),true);
 eq(await evalJS("!document.querySelector('#rocketList').textContent.includes('Coverage unavailable')"),true);
 eq(await evalJS(e('pvpDialogDbRevision')+'.textContent.endsWith("1")'),true);
 // New test-only session: start an automatic update while closed, open during delayed HTTP.
 await close();await evalJS("localStorage.removeItem('rocket-b35-iv-calculator-rocket-fixture-cache');localStorage.removeItem('rocket-b35-iv-calculator-rocket-fixture-checked')");
 await go('2');eq((await rev()).endsWith('1'),true);
 await evalJS("if(!document.getElementById('autoRocketUpdates').checked)document.getElementById('autoRocketUpdates').click()");
 await until(e('rocketRefreshStatus')+'.textContent.includes("Checking test database")');
 await open();await until(e('rocketRefreshStatus')+'.textContent.includes("Available after closing")');
 eq((await rev()).endsWith('1'),true);eq(await evalJS(e('rocketDialog')+'.open'),true);
 await close();await open();eq((await rev()).endsWith('2'),true);
 await evalJS("document.querySelector('[data-rocket-tab=arlo]').click()");eq(await evalJS("document.querySelector('#rocketList .rocketCoverageToggle').getAttribute('aria-expanded')"),'false');
 if(errors.length){console.log('Browser uncaught error count: '+errors.length);console.log(errors.map(x=>String(x).split('\n')[0]).slice(0,5));throw Error('Browser errors')}
 console.log(count+' Build 35 native Chromium integration assertions passed');
}finally{ws?.close();chrome.kill();server.close();await sleep(200);fs.rmSync(temp,{recursive:true,force:true})}
