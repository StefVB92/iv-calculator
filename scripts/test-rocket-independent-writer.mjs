import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {remoteStore,MARKER,MARKER_FILE} from './rocket/remote-store.mjs';
import {runOnce,bootstrap} from './rocket/production-cycle.mjs';
import {planTransaction} from './rocket/system-transaction.mjs';
import {verifyPackage} from './rocket/publication.mjs';
import {verifyClientPackage} from './rocket/client.mjs';
const initialRef=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),key=randomBytes(32);
let iv=structuredClone(initialRef);
const dir='scripts/rocket/independent-baseline/',manifest=JSON.parse(fs.readFileSync(dir+'manifest.json','utf8')),payload=fs.readFileSync(dir+manifest.file,'utf8');
const baseline=JSON.parse(fs.readFileSync('rocket-data-preview.json','utf8')),approvedBaseline={manifest,payload,baseline};
const initialPackage=verifyPackage(manifest,payload);
const root=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-independent-runner-')),bare=path.join(root,'remote'),work=path.join(root,'work'),ref='refs/heads/test-v1.9.7-rocket-runner-local';
const git=(dir,...a)=>{const r=spawnSync('git',['-C',dir,...a],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim()};
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const bad=async f=>{await assert.rejects(async()=>f());n++};
const hash=t=>createHash('sha256').update(t).digest('hex');
const now=d=>'2026-12-'+String(d).padStart(2,'0')+'T10:00:00Z';
const label=m=>m.kind==='giovanni'||m.kind==='leader'?m.id[0].toUpperCase()+m.id.slice(1):(m.kind==='decoy'?'Decoy ':m.type?m.type[0].toUpperCase()+m.type.slice(1)+'-type ':'')+m.gender[0].toUpperCase()+m.gender.slice(1)+' Grunt';
const fixture=name=>Object.fromEntries(initialPackage.data.members.map(m=>[label(m),[1,2,3].map(slot=>({slot,is_encounter:slot===1,pokemons:[{name,shiny_available:false}]}))]));
let reads=0;
function effects(day,name='Rocket Test Alpha',changedDay=day,offline=false){
 const text=JSON.stringify(fixture(name)),meta=JSON.stringify({files:{'rocket_lineups.json':{size:Buffer.byteLength(text),sha256:hash(text),updated_at:now(changedDay)}}});
 return {now:now(day),read:async f=>{reads++;if(offline)throw Error('offline');const t=f==='manifest.json'?meta:text;return {text:t,size:Buffer.byteLength(t)}},digest:b=>hash(b.text),verify:async()=>({verifiedAt:now(day),runId:day,jobId:day+100})};
}
try{
 fs.mkdirSync(bare);fs.mkdirSync(work);git(bare,'init','--bare');git(work,'init');git(work,'config','user.name','Test');git(work,'config','user.email','test@example.invalid');
 fs.writeFileSync(path.join(work,MARKER_FILE),MARKER);git(work,'add',MARKER_FILE);git(work,'commit','-m','test target');git(work,'remote','add','origin',bare);git(work,'push','origin','HEAD:'+ref);
 const store=()=>remoteStore({dir:work,remote:bare,ref,iv,key});
 const snap=()=>{const s=store();return s.read(s.head())};
 const run=(request,e,active=true,independent=true)=>runOnce({store:store(),iv,key,request,effects:e,activationApproved:active,independent,approvedBaseline});
 await bad(()=>run({kind:'initialize'},effects(14),false));eq(reads,0);
 await bad(()=>run({kind:'daily'},effects(14)));eq(snap().record,null);
 const init=await run({kind:'initialize'},effects(14));eq(init.enabled,false);eq(init.revision,1);eq(init.reviewedChanges,0);
 eq(snap().previous,{manifest,payload});eq(snap().readRevision(1),initialPackage);
 eq((await verifyClientPackage(manifest,new TextEncoder().encode(payload))).data,initialPackage);
 await bad(()=>run({kind:'status'},effects(14),true,false));await bad(()=>run({kind:'initialize'},effects(14)));
 await bad(()=>bootstrap({manifest:{...manifest,source:{...manifest.source,runId:1}},payload,baseline,iv,key,independent:true}));
 const legacy=JSON.parse(fs.readFileSync('scripts/rocket/approved-baseline/manifest.json','utf8'));
 await bad(()=>bootstrap({manifest:legacy,payload:fs.readFileSync('scripts/rocket/approved-baseline/'+legacy.file,'utf8'),baseline,iv,key,independent:true}));
 // Separate Rocket reference can advance without an installed or moving IV database.
 iv.version=5;
 for(const [i,name] of ['Alpha','Beta','Gamma','Delta'].entries())iv.data.groups.push({dex:9991+i,name:'Rocket Test '+name,forms:[{id:'rocket_test_'+name.toLowerCase(),name:'Rocket Test '+name,types:['fairy'],stats:[100+i,110,120],shadow:true}]});
 eq(initialRef.data.groups.some(g=>g.forms.some(f=>f.id==='rocket_test_alpha')),false);
 eq((await run({kind:'enable'},effects(14))).enabled,true);
 eq((await run({kind:'daily'},effects(14,'Rocket Test Alpha',14,true))).status,'rejected');eq(snap().previous,{manifest,payload});
 const before=reads;eq((await run({kind:'daily'},effects(14))).status,'not-due');eq(reads,before);
 const review=await run({kind:'manual'},effects(14));eq(review.pendingRevision,2);eq(review.reviewedChanges,0);eq(snap().previous,{manifest,payload});
 await bad(()=>run({kind:'approve',revision:2,sourceHash:'0'.repeat(64)},effects(14)));
 eq((await run({kind:'approve',revision:2,sourceHash:review.pendingHash},effects(14))).reviewedChanges,1);
 const rev2=snap().previous,p2=verifyPackage(rev2.manifest,rev2.payload);eq(rev2.manifest.schema,2);eq(p2.catalog.version,5);
 eq(p2.catalog.data.groups[0].forms[0].stats,[100,110,120]);eq(snap().readRevision(1),initialPackage);
 eq((await verifyClientPackage(rev2.manifest,new TextEncoder().encode(rev2.payload))).data,p2);
 // A newer reference must never mutate an already approved revision's bytes.
 iv.version=6;iv.data.groups.find(g=>g.dex===9991).forms[0].stats=[999,110,120];
 eq((await run({kind:'daily'},effects(15,'Rocket Test Alpha',14))).status,'unchanged');
 const refreshed=snap().previous;eq(refreshed.payload,rev2.payload);eq(refreshed.manifest.sha256,rev2.manifest.sha256);eq(refreshed.manifest.minIvVersion,5);eq(refreshed.manifest.source.checkedAt,now(15));
 for(const [i,name] of ['Beta','Gamma'].entries()){
  const day=16+i,r=await run({kind:'daily'},effects(day,'Rocket Test '+name));eq(r.pendingRevision,i+3);eq(r.reviewedChanges,i+1);
  eq((await run({kind:'approve',revision:r.pendingRevision,sourceHash:r.pendingHash},effects(day))).reviewedChanges,i+2);
  eq(snap().previous.manifest.schema,2);eq(snap().previous.manifest.minIvVersion,6);
 }
 const auto=await run({kind:'daily'},effects(18,'Rocket Test Delta'));eq(auto.revision,5);eq(auto.reviewedChanges,3);eq(auto.pendingRevision,null);eq(snap().previous.manifest.schema,2);
 await bad(()=>run({kind:'recover',revision:1,recoveryApproved:true},effects(18)));
 eq((await run({kind:'pause'},effects(18))).enabled,false);
 await bad(()=>run({kind:'recover',revision:1},effects(18)));
 const s=store(),h=s.head(),old=s.read(h);
 await bad(()=>planTransaction({...old,iv,head:h,key,request:{kind:'recover',revision:1,recoveryApproved:true},effects:effects(18),activationApproved:true,readRevision:()=>p2}));
 const readCount=reads;
 eq((await run({kind:'recover',revision:1,recoveryApproved:true},effects(18,'Rocket Test Delta',18,true))).revision,6);eq(reads,readCount);
 const recovered=snap().previous,pr=verifyPackage(recovered.manifest,recovered.payload);eq(pr.catalog,initialPackage.catalog);eq(pr.data,initialPackage.data);eq(recovered.manifest.minIvVersion,4);eq(recovered.manifest.recoveredFrom,1);eq(recovered.manifest.reviewedChanges,3);
 eq([recovered.manifest.source.checkedAt,recovered.manifest.source.verifiedAt,recovered.manifest.source.runId,recovered.manifest.source.jobId],[null,null,null,null]);
 eq((await verifyClientPackage(recovered.manifest,new TextEncoder().encode(recovered.payload))).data,pr);
 eq((await run({kind:'recover',revision:2,recoveryApproved:true},effects(18))).revision,7);
 const last=snap();eq(verifyPackage(last.previous.manifest,last.previous.payload).catalog,p2.catalog);eq(last.readRevision(2),p2);eq(last.readRevision(1),initialPackage);
 await bad(()=>last.readRevision(99));
 eq((await run({kind:'daily'},effects(19))).status,'paused');
 const blocked=spawnSync(process.execPath,['scripts/rocket/production-entry.mjs'],{encoding:'utf8',env:{...process.env,ROCKET_ACTIVATED:'false'}});eq(blocked.status,1);eq(blocked.stdout,'');
 console.log(n+' independent production writer assertions passed');
}finally{fs.rmSync(root,{recursive:true,force:true})}
