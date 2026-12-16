// Reconstructed exact archived inputs, isolated memory writes and synthetic failures.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {plan,verify,previewRecovery,migrate,sha256,gitBlob,LEGACY} from './core.mjs';
import {runCycle} from './cycle.mjs';
import {fixtureRocket as rocket} from './test-recovery-fixture.mjs';
let checks=0;
function eq(a,b){assert.deepEqual(a,b);checks++}
function throws(f,re){assert.throws(f,re);checks++}
const read=v=>fs.readFileSync(process.argv[2]+'/rev'+v+'.json','utf8');
const key=Buffer.alloc(32,23),now=Date.parse('2026-12-16T10:00:00Z');
const files=migrate(read(4),key,{now,activationApproved:true,expectedBlob:'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab'});
const path=(v,raw)=>'revisions/'+v+'-'+sha256(raw)+'.json';
for(const v of [1,2,3])files[path(v,read(v))]=read(v);
const original=structuredClone(files);
const args={files,key,rocket,revision:1};
const preview=previewRecovery(args);
eq(preview.possiblyUnavailableFavorites,{pvp:['pyukumuku','swalotm'],raid:['clefable_mega','pyukumuku','swalotm']});
eq(preview.delta.removals.sort(),['form:pyukumuku','form:swalotm','mega:clefable_mega']);
eq(preview.current,{revision:4,sha256:sha256(read(4))});
eq(preview.historical,{revision:1,sha256:sha256(read(1))});
eq(preview.approval.historicalHash,preview.historical.sha256);
eq(preview.proposed.revision,5);
eq(preview.rocket.sha256,rocket.manifest.sha256);
const request={kind:'recover',revision:1,recoveryApproved:true,approval:preview.approval};
const apply=(patch={},extra={})=>plan({files,key,rocket,now,activationApproved:true,globalStop:false,request:{...request,...patch},...extra});
throws(()=>apply({recoveryApproved:false}),/not authorized/);
throws(()=>apply({approval:undefined}),/stale recovery/);
throws(()=>apply({approval:{...request.approval,historicalHash:'0'.repeat(64)}}),/stale recovery/);
throws(()=>apply({approval:{...request.approval,previewHash:'0'.repeat(64)}}),/stale recovery/);
throws(()=>apply({revision:2}),/stale recovery/);
throws(()=>apply({},{globalStop:true}),/stopped/);
throws(()=>apply({},{rocket:null}),/Missing Rocket/);
throws(()=>apply({},{rocket:{...rocket,payload:rocket.payload+' '}}),/Rocket integrity/);
const other={...rocket,manifest:{...rocket.manifest,reviewedChanges:(rocket.manifest.reviewedChanges+1)%4}};
throws(()=>apply({},{rocket:other}),/stale recovery/);
const archive=path(1,read(1));
throws(()=>apply({},{files:{...files,[archive]:read(1)+' '}}),/integrity/);
throws(()=>apply({},{files:{...files,'revisions/1-other.json':read(1)}}),/ambiguous/);
function altered(edit){
 const db=JSON.parse(read(1));edit(db);
 const raw=JSON.stringify(db),alt={...files};delete alt[archive];alt[path(1,raw)]=raw;
 return {files:alt};
}
throws(()=>apply({},altered(d=>{d.data.groups[0].name+=' altered'})),/stale recovery/);
throws(()=>apply({},altered(d=>{d.data.groups.splice(0,100)})),/Incomplete/);
throws(()=>apply({},altered(d=>{
 const i=d.data.rank1[500],k=Object.keys(i)[0],id=i[k][0];
 const other=Object.keys(i).find(x=>!i[x].includes(id));i[other].push(id);
})),/Rank-1 mismatch/);
throws(()=>apply({},altered(d=>{
 const g=d.data.groups.find(g=>g.dex===19);g.forms[0].catchId=g.forms[1].id;
})),/Incompatible Raid/);
throws(()=>apply({},altered(d=>{
 const encounter=JSON.parse(rocket.payload).data.members.flatMap(m=>m.slots).find(s=>s.encounter).options[0].id;
 d.data.groups.flatMap(g=>g.forms).find(f=>f.id===encounter).shadow=false;
})),/Invalid normalized option/);
eq(files,original);
const result=apply(),updated={...files,...result.files};
eq(sha256(result.files[LEGACY]),preview.proposed.sha256);
eq(verify(updated,key).manifest.provenance.previewHash,request.approval.previewHash);
throws(()=>apply({},{files:updated}),/stale recovery/);
let writes=0,reads=0;
const store={head:()=>1,read:()=>files,commit(head,changes,{gate}){
 if(!gate())throw Error('gate rejected');writes++;
}};
const cycle={key,store,now,request,activationApproved:true,readGate:()=>true};
await assert.rejects(runCycle({...cycle,readRocket:()=>++reads===1?rocket:other}),/gate rejected/);checks++;
eq(writes,0);
eq(await runCycle({...cycle,readRocket:()=>rocket}),{status:'published',published:true});
eq(writes,1);
console.log(JSON.stringify({checks,production:false,remoteWrites:0}));
