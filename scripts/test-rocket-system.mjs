// One-shot remote integration test; synthetic fixtures only. No production writer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {initialRecord,sealState,openState,planTransaction,STATE_FILE} from './rocket/system-transaction.mjs';
import {TYPES,canonical} from './rocket/core.mjs';
import {initialState,check,approve,recover} from './rocket/engine.mjs';
import {planPublication,verifyPackage,TARGET} from './rocket/publication.mjs';
import {readClientPackage,chooseClientPackage} from './rocket/client.mjs';
const REPO='StefVB92/iv-calculator',RUNNER='test-v1.9.7-rocket-e2-system',TARGET_REF='refs/heads/test-v1.9.7-rocket-e2-system-data',INITIAL='ad0dfc85905ec599b835434e7102a7e3bc8e628c';
const MARKER="# TEST ONLY — synthetic Rocket automation state\nNo production data or Pages deployment.\n";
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
const iv={schema:1,version:4,simulated:false,data:{groups:['Alpha','Beta','Gamma','Delta','Epsilon'].map((name,i)=>({name,dex:i+1,forms:[{id:name.toLowerCase(),name,types:['normal'],shadow:true}]}))}};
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
  if(!m||!(/^(TEST-ONLY\.md|control-state\.enc\.json|control-state\.enc\.json|manifest\.json|revisions\/[1-9]\d*-[0-9a-f]{64}\.json)$/.test(m[2])))throw Error('Unexpected target file');
  entries.set(m[2],m[1]);
 }
 if(git(['show',head+':TEST-ONLY.md'])!==MARKER)throw Error('Missing test marker');
 if(!entries.has('manifest.json')){
  if([...entries.keys()].some(p=>p!=='TEST-ONLY.md'&&p!==STATE_FILE))throw Error('Invalid initial target');
  return {previous:null,entries};
 }
 const manifest=JSON.parse(git(['show',head+':manifest.json'])),payload=git(['show',head+':'+manifest.file]);
 verifyPackage(manifest,payload,iv);
 return {previous:{manifest,payload},entries};
}
function stage(head,plan){
 const {entries}=read(head);
 if(!Object.keys(plan.files).length)return head;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-remote-index-'));
 const env={GIT_INDEX_FILE:path.join(dir,'index'),GIT_AUTHOR_NAME:'Rocket test',GIT_AUTHOR_EMAIL:'rocket-test@example.invalid',GIT_COMMITTER_NAME:'Rocket test',GIT_COMMITTER_EMAIL:'rocket-test@example.invalid'};
 try{
  git(['read-tree',head],{env});
  for(const [name,value] of Object.entries(plan.files)){
   if(!/^(control-state\.enc\.json|manifest\.json|revisions\/[1-9]\d*-[0-9a-f]{64}\.json)$/.test(name)||name!=='manifest.json'&&name!==STATE_FILE&&entries.has(name))throw Error('Unexpected write');
   const blob=git(['hash-object','-w','--stdin'],{input:value,env}).trim();
   git(['update-index','--add','--cacheinfo','100644,'+blob+','+name],{env});
  }
  const tree=git(['write-tree'],{env}).trim(),next=git(['commit-tree',tree,'-p',head,'-m','TEST ONLY Rocket revision'],{env}).trim();
  const after=read(next);
  for(const [p,oid] of entries)if(p!=='manifest.json'&&p!==STATE_FILE&&after.entries.get(p)!==oid)throw Error('History changed');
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

const key=randomBytes(32);
let head=remoteHead();eq(head,INITIAL);
function load(h=head){
 const snap=read(h);
 const record=snap.entries.has(STATE_FILE)?openState(git(['show',h+':'+STATE_FILE]),key,iv):initialRecord();
 return {record,previous:snap.previous};
}
let reads=0;
function effects(now,name='Alpha',changedAt=now,offline=false){
 const text=JSON.stringify(fixture(name)),manifest=JSON.stringify({files:{'rocket_lineups.json':{size:Buffer.byteLength(text),sha256:hash(text),updated_at:changedAt}}});
 return {now,read:async f=>{reads++;if(offline)throw Error('offline');const t=f==='manifest.json'?manifest:text;return {text:t,size:Buffer.byteLength(t)}},digest:b=>hash(b.text),verify:async()=>({verifiedAt:now,runId:1,jobId:2})};
}
const plan=(request,e,activated=true,h=head)=>planTransaction({...load(h),iv,head:h,key,request,effects:e,activationApproved:activated});
const reject=async f=>{await assert.rejects(f);n++};
async function apply(request,e){
 const p=await plan(request,e),next=stage(head,p);
 if(next!==head){push(head,next);head=next;eq(load().record,p.record)}
 return p;
}
await reject(()=>plan({kind:'enable'},effects(at(1)),false));
eq((await apply({kind:'daily'},effects(at(1)))).status,'paused');eq(reads,0);
await apply({kind:'enable'},effects(at(1)));
eq(read(head).previous,null);
bad(()=>openState(git(['show',head+':'+STATE_FILE]),randomBytes(32),iv));
const sealed=git(['show',head+':'+STATE_FILE]);eq(sealed.includes('pending'),false);
const p1=await apply({kind:'daily'},effects(at(1)));eq(p1.status,'baseline-review');eq(read(head).previous,null);eq(load().record.notices.length,1);
eq((await apply({kind:'daily'},effects(at(1)))).status,'not-due');
await reject(()=>plan({kind:'approve',revision:1,sourceHash:'0'.repeat(64)},effects(at(1))));
await apply({kind:'approve',revision:1,sourceHash:load().record.state.pending.sourceHash},effects(at(1)));
const baseline=await httpPackage(head);eq(baseline.manifest.version,1);eq(load().record.state.control.reviewedChanges,0);
const before=read(head).entries.get(baseline.manifest.file);
await apply({kind:'daily'},effects(at(2),'Alpha',at(1)));eq((await httpPackage(head)).manifest.version,1);eq(read(head).entries.get(baseline.manifest.file),before);
for(const [d,name,review] of [[3,'Beta',1],[4,'Gamma',2],[5,'Delta',3]]){
 const p=await apply({kind:'daily'},effects(at(d),name));
 eq(p.status,'change-review');eq(read(head).previous.manifest.version,review);
 const pending=load().record.state.pending;
 await apply({kind:'approve',revision:pending.revision,sourceHash:pending.sourceHash},effects(at(d),name));
 eq((await httpPackage(head)).manifest.version,review+1);eq(load().record.state.control.reviewedChanges,review);
}
const p=await apply({kind:'daily'},effects(at(6),'Epsilon'));eq(p.status,'candidate');eq(load().record.state.pending,null);eq((await httpPackage(head)).manifest.version,5);
const publicBefore=read(head).previous.manifest;
for(const d of [7,8,9,10]){eq((await apply({kind:'daily'},effects(at(d),'Epsilon',at(6),true))).status,'rejected');eq(read(head).previous.manifest,publicBefore)}
eq(load().record.notices.filter(n=>n.kind==='source-failure').length,1);
await apply({kind:'daily'},effects(at(11),'Epsilon',at(6)));eq(load().record.notices.filter(n=>n.kind==='source-recovered').length,1);
eq(read(head).previous.manifest.version,5);
const lease=head,first=await plan({kind:'pause'},effects(at(11))),second=await plan({kind:'daily'},effects(at(12),'Alpha'));
const a=stage(lease,first),b=stage(lease,second);push(lease,a);head=a;push(lease,b,true);eq(remoteHead(),head);
await reject(()=>plan({kind:'recover',revision:1},effects(at(12))));
await apply({kind:'recover',revision:1,recoveryApproved:true},effects(at(12)));
const recovery=await httpPackage(head);eq(recovery.manifest.version,6);eq(recovery.manifest.source.verifiedAt,null);eq(recovery.data.data,baseline.data.data);eq(load().record.state.control.enabled,false);eq(load().record.state.control.reviewedChanges,3);
eq(read(head).entries.get(baseline.manifest.file),before);
eq((await apply({kind:'daily'},effects(at(13)))).status,'paused');
console.log(JSON.stringify({assertions:n,head,scope:'actual GitHub atomic encrypted state and public revision, simulated daily approvals, failure and recovery'}));
