import {testApproval} from './test-recovery-fixture.mjs';
// B9.6: exact historical IV archives and current Rocket package; no remote writes.
import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {gitBlob,sha256,verify,plan,semantic,verifyRanks,LEGACY,MANIFEST,timelineEvent} from './core.mjs';
import {validateManifest,validatePayload} from '../rocket/contract.mjs';
import {validateNormalized} from '../rocket/core.mjs';
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const ok=a=>{assert.ok(a);checks++};const throws=(f,p)=>{assert.throws(f,p);checks++};
eq(process.env.GITHUB_ACTIONS,'true');eq(process.env.GITHUB_REPOSITORY,'StefVB92/iv-calculator');eq(process.env.GITHUB_REF,'refs/heads/test-i19-iv-b9-core');eq(process.env.GITHUB_EVENT_NAME,'push');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'iv-history-contract-')),key=Buffer.alloc(32,23),now=Date.parse('2026-12-17T04:17:00Z');
const remote='https://github.com/StefVB92/iv-calculator.git',stage='c1eb8a121d3ef7cca610a9f521bf703fdd387ea0',rocket='345544c0a5552f79c66be1484d9cfcca98864045',main='19c901f3b4aeaedaea421a8b572295be7d17e74c';
function git(...args){return execFileSync('git',['-C',root,...args],{encoding:'utf8',timeout:90000,maxBuffer:40_000_000,stdio:['ignore','pipe','pipe']})}
const read=(commit,p)=>git('show',commit+':'+p);
const blobs=['','077483772d7c9a4cdacb60bbae30d6c66a46df29','3af274029753575790b244faebf58447b80c660b','f58591765116c64f18ea06459b0eec1a575e62ff','5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab'];
const hashes=['','8fcc0dbf41cd149d77b5a1da643d8471e17852b474def5f02d282f2d7c44a047','444ed8afcfdb3c9cff2f0a0eb116ed1f46371fd78a42940644188d066b14d388','7fa69ea3b8392e7319ce28dc7db5ca862ae6265116215830a70cf9b347a42cfd','0e8ae463acbf8bb9370f06fc20f656563954b16e469a176282e3f98238848f61'];
const ids=groups=>new Map(groups.flatMap(g=>g.forms.map(f=>[f.id,{g,f}])));
try{
 git('init','-q');for(const c of [stage,rocket,main])git('fetch','--depth=1','--no-tags',remote,c);
 const files={};for(const p of [LEGACY,MANIFEST,'control-state.enc.json','status.json'])files[p]=read(stage,p);
 const historical=[];for(let v=1;v<=4;v++){const p='revisions/'+v+'-'+hashes[v]+'.json';files[p]=read(stage,p);eq(gitBlob(files[p]),blobs[v]);eq(sha256(files[p]),hashes[v]);historical[v]=JSON.parse(files[p]);eq(historical[v].version,v)}
 const current=verify(files,key);eq(current.raw,files['revisions/4-'+hashes[4]+'.json']);eq(current.manifest.version,4);
 const html=read(main,'index.html');eq(html,fs.readFileSync('index.html','utf8'));
 const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j)};
 const client=new Function(slice('const RAID_CATCH_EXCEPTIONS=','function raidFormLabel(')+slice('const DB_TYPES=','const DB_BASE=')+'\nreturn {validateDatabase,chooseDatabase,raidBuildGroups,raidCatchForm}')();
 const rm=JSON.parse(read(rocket,'manifest.json')),rp=read(rocket,rm.file);eq(rm.schema,2);eq(rm.version,1);eq(Buffer.byteLength(rp),rm.size);eq(sha256(rp),rm.sha256);const payload=validatePayload(validateManifest(rm,current.database),rp,current.database);
 const rocketSnapshot={manifest:rm,payload:rp};
 const needed=new Set(payload.data.members.flatMap(m=>m.slots.flatMap(s=>s.options.map(o=>o.id))));
 const currentForms=ids(current.database.data.groups),currentRaid=ids(client.raidBuildGroups(current.database.data.groups,current.database.megaForms));
 const mappings=['kyurem_black','kyurem_white','necrozma_dawn_wings','necrozma_dusk_mane','zacian_crowned_sword','zamazenta_crowned_shield'];
 const results=[];
 for(let v=1;v<=3;v++){
  const prior=historical[v];throws(()=>client.chooseDatabase(current.database,prior,current.database),/older revision/);
  const rec=plan({files,key,request:testApproval(files,key,v,rocketSnapshot),rocket:rocketSnapshot,now,activationApproved:true,globalStop:false});
  const merged={...files,...rec.files},restored=verify(merged,key);eq(restored.manifest.version,5);eq(restored.manifest.recoveredFrom,v);eq(semantic(restored.database),semantic(prior));eq(timelineEvent(restored.manifest).kind,'recovery');eq(client.chooseDatabase(current.database,restored.database,current.database),restored.database);
  for(let n=1;n<=4;n++){const p='revisions/'+n+'-'+hashes[n]+'.json';eq(merged[p],files[p])}
  // All retained rank indices are independently matched against exact current ranks
  // (stats/CPMs identical for retained forms in these specific revisions).
  eq(verifyRanks(current.database,restored.database),0);
  const forms=ids(restored.database.data.groups),raid=ids(client.raidBuildGroups(restored.database.data.groups,restored.database.megaForms));
  for(const id of mappings){const a=currentRaid.get(id),b=raid.get(id);eq(client.raidCatchForm(b.g,b.f).id,client.raidCatchForm(a.g,a.f).id)}
  const removed=[...currentForms.keys()].filter(id=>!forms.has(id)).sort(),raidRemoved=[...currentRaid.keys()].filter(id=>!raid.has(id)).sort();
  eq(removed,v===1?['pyukumuku','swalotm']:['swalotm']);
  eq(raidRemoved,v===1?['clefable_mega','pyukumuku','swalotm']:['swalotm']);
  eq([...needed].filter(id=>!forms.has(id)),[]);eq(validatePayload(validateManifest(rm,restored.database),rp,restored.database),payload);eq(validateNormalized(payload.data,restored.database),payload.data);
  // Current app has an explicit unavailable-favorite path; render with actual function and minimal DOM.
  const stored=[...removed];const unavailable=[];const node=()=>({children:[],append(...x){this.children.push(...x)},replaceChildren(){this.children=[]},get childElementCount(){return this.children.length}});
  const list=node(),selection={},query={value:''};
  const render=new Function('list','selection','query','groups','stored','unavailable',`let pvpGroup=null,pvpLastKey='',raidGroup=null;const pvpGroups=groups,raidGroups=groups,pvpSelect=()=>{},raidSelect=()=>{},favoriteLeagueFilter='all',favoriteIds=()=>stored,savedCaps=()=>[],pvpSearchText=s=>s.toLowerCase(),pvpFormSearchNames=()=>[],pvpCard=(g,f)=>({available:f.id}),favoriteStar=(kind,f)=>({favorite:f.id}),pvpEl=(tag,cls,t)=>({text:t,children:[],append(...x){this.children.push(...x)}}),$=id=>id.endsWith('List')?list:id.endsWith('Query')?query:selection;
  ${slice('function renderFavorites(kind){','function openFavoritePicker(')}
  renderFavorites('pvp');for(const card of list.children)if(card.children?.[0]?.children?.[0]?.text==='Unavailable Pokémon form')unavailable.push(card.children[0].children[1].text);`);
  render(list,selection,query,restored.database.data.groups,stored,unavailable);eq(unavailable.sort(),removed);eq(stored,removed);
  const found=[];list.replaceChildren();render(list,selection,query,current.database.data.groups,stored,found);eq(found,[]);eq(list.children.map(x=>x.available).sort(),removed);
  results.push({historical:v,forwardRevision:5,missingPvP:removed,missingRaid:raidRemoved,raidMappingsPreserved:mappings.length,rocketMissing:0,rocketIndependentCatalog:true,favoritesRetained:true,rankIndexCompatible:true});
 }
 // Deliberately test a schema-2 Rocket client with no installed IV catalog at all.
 eq(validatePayload(validateManifest(rm,null),rp,null),payload);
 console.log(JSON.stringify({checks,results,rocketMembers:payload.data.members.length,rocketUniqueForms:needed.size,production:false,remoteWrites:0}));
}finally{fs.rmSync(root,{recursive:true,force:true})}
