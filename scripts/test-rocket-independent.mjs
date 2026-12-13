import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {buildRocketCatalog,rocketFormMap,validateRocketCatalog} from './rocket/catalog.mjs';
import {independentPackage} from './rocket/independent-package.mjs';
import {verifyPackage} from './rocket/publication.mjs';
import {verifyClientPackage,readClientPackage,readCachedPackage,installClientPackage,chooseClientPackage} from './rocket/client.mjs';
const iv=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const legacy=JSON.parse(fs.readFileSync('scripts/rocket/approved-baseline/manifest.json','utf8')),raw=fs.readFileSync('scripts/rocket/approved-baseline/'+legacy.file,'utf8');
const baseline=JSON.parse(fs.readFileSync('rocket-data-preview.json','utf8')),clock=Date.parse('2026-12-14T12:00:00Z');
const enc=new TextEncoder(),hash=t=>createHash('sha256').update(t).digest('hex');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const bad=async f=>{await assert.rejects(async()=>f());n++};
const independent=independentPackage(legacy,raw,iv),m=independent.manifest,p=JSON.parse(independent.payload),cat=p.catalog;
eq(m.schema,2);eq(p.data,baseline.data);eq(m.minIvVersion,4);
const needed=new Set(p.data.members.flatMap(m=>m.slots.flatMap(s=>s.options.map(o=>o.id))));
eq(rocketFormMap(cat).size,needed.size);eq(cat.data.cpms,iv.data.cpms.slice(0,25));
for(const [id,{group,form}] of rocketFormMap(cat)){
 const g=iv.data.groups.find(g=>g.forms.some(f=>f.id===id)),f=g.forms.find(f=>f.id===id);
 eq([group.name,group.dex,form.name,form.types,form.stats,form.shadow],[g.name,g.dex,f.name,f.types,f.stats,f.shadow]);
}
const absent=undefined,old={schema:1,version:1,simulated:false,data:{groups:[]}};
eq(verifyPackage(m,independent.payload),p);
const checked=await verifyClientPackage(m,enc.encode(independent.payload));eq(checked.data,p);
eq(await verifyClientPackage(m,enc.encode(independent.payload),old),checked);
eq(await readClientPackage(async name=>enc.encode(name==='manifest.json'?JSON.stringify(m):independent.payload)),checked);
await bad(()=>verifyClientPackage(legacy,enc.encode(raw),old));
await bad(()=>verifyClientPackage(m,enc.encode(independent.payload+' ')));
await bad(()=>independentPackage(legacy,raw,{...iv,version:5}));
const rebuild=x=>{const text=JSON.stringify(x),sha256=hash(text);return {...m,file:'revisions/'+m.version+'-'+sha256+'.json',sha256,size:enc.encode(text).length}};
for(const mutate of [
 x=>x.catalog.data.groups.pop(),
 x=>x.catalog.data.groups[0].forms[0].stats=[0,1,1],
 x=>x.catalog.data.groups[0].forms[0].types=['unknown'],
 x=>x.catalog.data.groups[0].forms[0].name='',
 x=>x.catalog.data.groups[0].forms.push({...x.catalog.data.groups[0].forms[0]}),
 x=>x.catalog.data.cpms[14]=null,
 x=>x.catalog.version=5,
 x=>x.catalog.data.groups.push({dex:9999,name:'Unused',forms:[{id:'unused',name:'Unused',stats:[1,1,1],types:['normal'],shadow:true}]}),
 x=>x.data.members[0].slots[0].options[0].id='missing_form'
]){
 const x=structuredClone(p);mutate(x);await bad(()=>verifyClientPackage(rebuild(x),enc.encode(JSON.stringify(x))));
}
let current=null,rawCache=null,open=false,ivReads=0;
const storage={getItem:()=>rawCache,setItem:(k,v)=>{rawCache=v}};
const args={lock:async(k,f)=>f(),storage,key:'rocket',getCurrent:()=>current,getIv:()=>{ivReads++;throw Error('IV unavailable')},baseline,candidate:checked,allowed:()=>true,isOpen:()=>open,activate:x=>{current=x},now:()=>clock};
eq(await installClientPackage(args),'updated');eq(ivReads,0);eq(current,checked);eq(await readCachedPackage(rawCache),checked);
eq(await installClientPackage(args),'unchanged');eq(ivReads,0);
const fakeLegacy={manifest:{...legacy,version:2},data:{...baseline,version:2}};
await bad(()=>chooseClientPackage(checked,fakeLegacy,baseline,clock));
// New valid form in the independent publisher reference, absent from installed IV, is accepted and rendered from its own metadata.
const changed=structuredClone(p.data),ref=structuredClone(iv);
ref.version=5;ref.data.groups.push({dex:9999,name:'Test Form',forms:[{id:'test_new_form',name:'Test Form',stats:[120,130,140],types:['fairy'],shadow:true}]});
changed.members[0].slots[0].options[0].id='test_new_form';
const c2=buildRocketCatalog(changed,ref);
eq(rocketFormMap(c2).get('test_new_form').form.stats,[120,130,140]);
const p2={schema:2,version:2,fictional:false,data:changed,catalog:c2},text2=JSON.stringify(p2),sha2=hash(text2);
const m2={...m,version:2,sha256:sha2,size:enc.encode(text2).length,file:'revisions/2-'+sha2+'.json',minIvVersion:5};
const v2=await verifyClientPackage(m2,enc.encode(text2),old);
open=true;eq(await installClientPackage({...args,candidate:v2}),'deferred');eq(current,checked);eq(ivReads,0);
open=false;eq(await installClientPackage({...args,candidate:v2}),'unchanged');eq(current,v2);
eq(rocketFormMap(current.data.catalog).get('test_new_form').form.types,['fairy']);eq(ivReads,0);
await bad(()=>installClientPackage(args));
console.log(JSON.stringify({assertions:n,forms:needed.size,legacyBytes:Buffer.byteLength(raw),independentBytes:Buffer.byteLength(independent.payload),scope:'self-contained Rocket reference; no installed IV required'}));
