import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {verifyPackage} from './rocket/publication.mjs';
import {verifyClientPackage} from './rocket/client.mjs';
const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(!m[1]){new vm.Script(m[2]);n++}}new vm.Script(sw);n++;
eq(html.includes('const BUILD=32;'),true);eq(sw.includes('const BUILD=32;'),true);
eq(html.includes('// Build revision: 1.9.7-32'),true);
eq(html.includes("if(false&&'serviceWorker'"),true);
eq(html.includes('Data provided by <a href="https://leekduck.com/rocket-lineups/"'),true);
eq(html.includes('https://pokelitee.github.io/leak-duck/'),true);
eq([...html.matchAll(/id="rocketTestNotice"/g)].length,1);
eq(html.includes("$('rocketTestNoticeText').textContent=rocketFixture?"),true);
eq(html.includes("const ROCKET_CACHE_KEY='rocket-b32-"),true);
eq(html.includes("const rocketFixture=['1','2','3','bad'].includes(rocketScenario)"),true);
const iv=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const base=JSON.parse(fs.readFileSync('rocket-data-preview.json','utf8'));
for(const scenario of ['1','2','3']){
 const dir='rocket-e2-fixtures/'+scenario+'/',m=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8')),p=fs.readFileSync(dir+m.file,'utf8');
 const data=verifyPackage(m,p,iv);eq((await verifyClientPackage(m,new TextEncoder().encode(p),iv)).data,data);eq(data.version,Number(scenario));
 if(scenario==='1'||scenario==='3')eq(data.data,base.data);
 if(scenario==='2')eq(data.data.members.find(x=>x.id==='arlo').slots[0].options,base.data.members.find(x=>x.id==='cliff').slots[0].options);
}
const dir='rocket-e2-fixtures/bad/',m=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8')),p=fs.readFileSync(dir+m.file,'utf8');
assert.throws(()=>verifyPackage(m,p,iv));n++;await assert.rejects(()=>verifyClientPackage(m,new TextEncoder().encode(p),iv));n++;
console.log(n+' Build 32 source and fixture checks passed');
