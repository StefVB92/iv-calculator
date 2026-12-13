// One-shot remote integration test; synthetic fixtures only. No production writer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {TYPES,canonical} from './rocket/core.mjs';
import {initialState,check,approve,recover} from './rocket/engine.mjs';
import {planPublication,verifyPackage,TARGET} from './rocket/publication.mjs';
import {readClientPackage,chooseClientPackage} from './rocket/client.mjs';
const REPO='StefVB92/iv-calculator',RUNNER='test-v1.9.7-rocket-e2-remote-run',TARGET_REF='refs/heads/test-v1.9.7-rocket-e2-remote-data',INITIAL='e8f58590f99caeffb5dbeecaa6be9196395deee9';
const MARKER="# TEST ONLY — synthetic Rocket database\nNot real line-ups. Not an app release or production database. No Pages deployment.\n";
if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REPOSITORY!==REPO||process.env.GITHUB_REF!=='refs/heads/'+RUNNER||process.env.GITHUB_EVENT_NAME!=='push')throw Error('Not the isolated one-shot runner');
const git=(args,{input,env={},fail=false}={})=>{
 const r=spawnSync('git',args,{input,env:{...process.env,...env},encoding:'utf8',timeout:30000,maxBuffer:4_000_000});
 if(fail)return r.status!==0;
 if(r.status!==0||r.error)throw Error('Git operation failed: '+args[0]);
 return r.stdout;
};
const g=(...a)=>git(a).trim();
if(g('remote','get-url','origin')!=='https://github.com/'+REPO)throw Error('Unexpected origin');
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const bad=f=>{assert.throws(f);n++};
const hash=t=>createHash('sha256').update(t).digest('hex');
const iv={schema:1,version:4,simulated:false,data:{groups:['Alpha','Beta','Gamma'].map((name,i)=>({name,dex:i+1,forms:[{id:name.toLowerCase(),name,types:['normal'],shadow:true}]}))}};
const labels=['Giovanni','Arlo','Cliff','Sierra',...TYPES.map(t=>t[0].toUpperCase()+t.slice(1)+'-type Male Grunt')];
const fixture=name=>Object.fromEntries(labels.map(label=>[label,[1,2,3].map(slot=>({slot,is_encounter:slot===1,pokemons:[{name,shiny_available:false}]}))]));
const at=d=>'2026-01-'+String(d).padStart(2,'0')+'T12:00:00Z';
const observed=async(s,name,now,changedAt=now,corrupt=false)=>{
 const text=JSON.stringify(fixture(name)),manifest=JSON.stringify({files:{'rocket_lineups.json':{size:Buffer.byteLength(text),sha256:hash(text),updated_at:changedAt}}});
 return check(s,iv,{now,read:async f=>{const t=f==='manifest.json'?manifest:text;return {text:t,size:Buffer.byteLength(t)}},digest:b=>corrupt?'0'.repeat(64):hash(b.text),verify:async()=>({verifiedAt:now,runId:1,jobId:2})});
};
const authorized=(s,now)=>approve(s,iv,{revision:s.pending.revision,sourceHash:s.pending.sourceHash,now});
function remoteHead(){
 git(['fetch','--no-tags','--depth=1','origin',TARGET_REF]);
 const head=g('rev-parse','FETCH_HEAD');
 if(!/^[a-f0-9]{40}$/.test(head))throw Error('Invalid remote head');
 return head;
}
function read(head){
 const entries=new Map();
 for(const row of git(['ls-tree','-rz','--full-tree',head]).split('\0').filter(Boolean)){
  const m=row.match(/^100644 blob ([a-f0-9]{40})\t([^\n]+)$/);
  if(!m||!(/^(TEST-ONLY\.md|manifest\.json|revisions\/[1-9]\d*-[0-9a-f]{64}\.json)$/.test(m[2])))throw Error('Unexpected target file');
  entries.set(m[2],m[1]);
 }
 if(git(['show',head+':TEST-ONLY.md'])!==MARKER)throw Error('Missing test marker');
 if(!entries.has('manifest.json')){
  if(entries.size!==1)throw Error('Invalid initial target');
  return {previous:null,entries};
 }
 const manifest=JSON.parse(git(['show',head+':manifest.json'])),payload=git(['show',head+':'+manifest.file]);
 verifyPackage(manifest,payload,iv);
 return {previous:{manifest,payload},entries};
}
function stage(head,state,now,options={}){
 const {previous,entries}=read(head);
 const plan=planPublication({state,iv,now,previous,expectedHead:head,actualHead:head,target:TARGET,activationApproved:true,revisionApproved:true,...options});
 if(plan.status==='unchanged')return head;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-remote-index-'));
 const env={GIT_INDEX_FILE:path.join(dir,'index'),GIT_AUTHOR_NAME:'Rocket test',GIT_AUTHOR_EMAIL:'rocket-test@example.invalid',GIT_COMMITTER_NAME:'Rocket test',GIT_COMMITTER_EMAIL:'rocket-test@example.invalid'};
 try{
  git(['read-tree',head],{env});
  for(const [name,value] of Object.entries(plan.files)){
   if(!/^(manifest\.json|revisions\/[1-9]\d*-[0-9a-f]{64}\.json)$/.test(name)||name!=='manifest.json'&&entries.has(name))throw Error('Unexpected write');
   const blob=git(['hash-object','-w','--stdin'],{input:value,env}).trim();
   git(['update-index','--add','--cacheinfo','100644,'+blob+','+name],{env});
  }
  const tree=git(['write-tree'],{env}).trim(),next=git(['commit-tree',tree,'-p',head,'-m','TEST ONLY Rocket revision'],{env}).trim();
  const after=read(next);
  for(const [p,oid] of entries)if(p!=='manifest.json'&&after.entries.get(p)!==oid)throw Error('History changed');
  return next;
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
function push(head,next,reject=false){
 if(next===head)throw Error('No update planned');
 if(g('rev-parse',next+'^')!==head)throw Error('Not a direct fast-forward');
 // Exact server-side lease; direct-parent check forbids a rewind even with force-with-lease.
 const args=['push','--porcelain','--force-with-lease='+TARGET_REF+':'+head,'origin',next+':'+TARGET_REF];
 if(reject){eq(git(args,{fail:true}),true);return}
 git(args);eq(remoteHead(),next);
}
async function httpPackage(head){
 const prefix='https://raw.githubusercontent.com/'+REPO+'/'+head+'/';
 const read=async(name,max)=>{
  if(!/^(manifest\.json|revisions\/[1-9]\d*-[0-9a-f]{64}\.json)$/.test(name))throw Error('Unexpected path');
  let r;
  for(let i=0;i<5;i++){r=await fetch(prefix+name,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});if(r.ok)break;await new Promise(r=>setTimeout(r,1000))}
  if(!r.ok||!r.body)throw Error('Remote HTTP read failed');
  const chunks=[];let size=0;
  for await(const b of r.body){size+=b.length;if(size>max)throw Error('Too large');chunks.push(b)}
  return new Uint8Array(Buffer.concat(chunks));
 };
 return readClientPackage(read,iv);
}
let head=remoteHead();eq(head,INITIAL);eq(read(head).previous,null);
let s=initialState();s.control.enabled=true;s=(await observed(s,'Alpha',at(1))).state;
bad(()=>stage(head,s,at(1)));s=authorized(s,at(1));
bad(()=>stage(head,s,at(1),{activationApproved:false}));
let next=stage(head,s,at(1));push(head,next);head=next;
const first=read(head),rev1=await httpPackage(head);
eq(rev1.manifest.version,1);eq(rev1.data.data.members[0].slots[0].options[0].id,'alpha');
eq(stage(head,s,at(1)),head);
s=(await observed(s,'Alpha',at(2),at(1))).state;
next=stage(head,s,at(2));push(head,next);head=next;
eq(read(head).entries.size,3);eq(read(head).entries.get(first.previous.manifest.file),first.entries.get(first.previous.manifest.file));
const rev1fresh=await httpPackage(head);eq(rev1fresh.manifest.version,1);eq(rev1fresh.manifest.source.verifiedAt,at(2));
const lease=head, pending=(await observed(s,'Beta',at(3))).state;
bad(()=>stage(head,pending,at(3)));s=authorized(pending,at(3));
const alternate=authorized((await observed({...s,current:s.history[0],history:[],lastReviewedSource:s.history[0].data,pending:null,control:{enabled:true,reviewedChanges:0},lastAttemptAt:at(2),lastApiCheck:at(2),sourceChangedAt:at(1)},'Gamma',at(3))).state,at(3));
const conflict=stage(lease,alternate,at(3));
next=stage(lease,s,at(3));push(lease,next);head=next;push(lease,conflict,true);eq(remoteHead(),head);
const second=read(head),rev2=await httpPackage(head);
eq(rev2.manifest.version,2);eq(rev2.data.data.members[0].slots[0].options[0].id,'beta');
eq(chooseClientPackage(rev1fresh,rev2,rev1.data,Date.parse(at(3))).manifest.version,2);
const failed=(await observed(s,'Gamma',at(4),at(4),true)).state;
bad(()=>stage(head,failed,at(4)));eq(remoteHead(),head);
failed.control.enabled=false;s=recover(failed,iv,{revision:1,now:at(4)});
bad(()=>stage(head,s,at(4)));next=stage(head,s,at(4),{recoveryApproved:true});push(head,next);head=next;
const third=read(head),rev3=await httpPackage(head);
eq(rev3.manifest.version,3);eq(rev3.manifest.recoveredFrom,1);eq(rev3.manifest.source.verifiedAt,null);
eq(rev3.data.data,rev1.data.data);eq(third.entries.size,5);
for(const [p,oid] of second.entries)if(p!=='manifest.json')eq(third.entries.get(p),oid);
eq(chooseClientPackage(rev2,rev3,rev1.data,Date.parse(at(4))).manifest.version,3);
bad(()=>chooseClientPackage(rev3,rev2,rev1.data,Date.parse(at(4))));
console.log(JSON.stringify({assertions:n,scope:'actual GitHub lease, immutable synthetic revisions, HTTP client readback, recovery',head,target:TARGET_REF}));
