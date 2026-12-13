import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {TYPES,normalizeLeakDuck} from './rocket/core.mjs';
import {initialState,check,approve,recover} from './rocket/engine.mjs';
import {initIsolatedTarget,isolatedHead,readIsolatedTarget,writeIsolatedTarget} from './rocket/isolated-writer.mjs';
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const bad=f=>{assert.throws(f);n++};
const hash=t=>createHash('sha256').update(t).digest('hex');
const iv={schema:1,version:4,simulated:false,data:{groups:['Alpha','Beta','Gamma'].map((name,i)=>({name,dex:i+1,forms:[{id:name.toLowerCase(),name,types:['normal'],shadow:true}]}))}};
const labels=['Giovanni','Arlo','Cliff','Sierra',...TYPES.map(t=>t[0].toUpperCase()+t.slice(1)+'-type Male Grunt')];
const fixture=name=>Object.fromEntries(labels.map(label=>[label,[1,2,3].map(slot=>({slot,is_encounter:slot===1,pokemons:[{name,shiny_available:false}]}))]));
const at=d=>'2026-01-'+String(d).padStart(2,'0')+'T12:00:00Z';
const observed=async(s,name,now,corrupt=false)=>{
 const text=JSON.stringify(fixture(name)),manifest=JSON.stringify({files:{'rocket_lineups.json':{size:Buffer.byteLength(text),sha256:hash(text),updated_at:now}}});
 return check(s,iv,{now,read:async f=>{const t=f==='manifest.json'?manifest:text;return {text:t,size:Buffer.byteLength(t)}},digest:b=>corrupt?'0'.repeat(64):hash(b.text),verify:async()=>({verifiedAt:now,runId:1,jobId:2})});
};
const authorize=(s,now)=>approve(s,iv,{revision:s.pending.revision,sourceHash:s.pending.sourceHash,now});
const root=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-writer-test-')),dir=path.join(root,'repo');
try{
 let head=initIsolatedTarget(dir);
 eq(isolatedHead(dir),head);eq(readIsolatedTarget(dir,iv).previous,null);
 bad(()=>initIsolatedTarget(dir));bad(()=>isolatedHead(root));bad(()=>isolatedHead(process.cwd()));
 let s=initialState();s.control.enabled=true;s=(await observed(s,'Alpha',at(1))).state;
 const args=(state,now,over={})=>({dir,expectedHead:head,state,iv,now,activationApproved:true,revisionApproved:true,...over});
 bad(()=>writeIsolatedTarget(args(s,at(1))));eq(isolatedHead(dir),head);
 s=authorize(s,at(1));
 bad(()=>writeIsolatedTarget(args(s,at(1),{activationApproved:false})));bad(()=>writeIsolatedTarget(args(s,at(1),{revisionApproved:false})));
 bad(()=>writeIsolatedTarget(args(s,at(1),{expectedHead:'a'.repeat(40)})));eq(isolatedHead(dir),head);
 let r=writeIsolatedTarget(args(s,at(1)));eq(r.status,'written');eq(r.version,1);head=r.head;
 let snapshot=readIsolatedTarget(dir,iv),firstPath=snapshot.previous.manifest.file,firstBlob=snapshot.paths.get(firstPath);
 eq(snapshot.head,head);eq(snapshot.paths.size,2);eq(JSON.parse(snapshot.previous.payload).data,normalizeLeakDuck(fixture('Alpha'),iv));
 eq(writeIsolatedTarget(args(s,at(1))),{status:'unchanged',head});
 // Same revision freshness only.
 // Keep original content timestamp unchanged for unchanged source.
 const sameText=JSON.stringify(fixture('Alpha'));
 const m=JSON.stringify({files:{'rocket_lineups.json':{size:Buffer.byteLength(sameText),sha256:hash(sameText),updated_at:at(1)}}});
 s=(await check(s,iv,{now:at(2),read:async f=>{const t=f==='manifest.json'?m:sameText;return {text:t,size:Buffer.byteLength(t)}},digest:b=>hash(b.text),verify:async()=>({verifiedAt:at(2),runId:3,jobId:4})})).state;
 r=writeIsolatedTarget(args(s,at(2)));eq(r.version,1);head=r.head;snapshot=readIsolatedTarget(dir,iv);eq(snapshot.paths.size,2);eq(snapshot.paths.get(firstPath),firstBlob);
 eq(snapshot.previous.manifest.source.verifiedAt,at(2));
 let candidate=(await observed(s,'Beta',at(3))).state;bad(()=>writeIsolatedTarget(args(candidate,at(3))));eq(isolatedHead(dir),head);
 s=authorize(candidate,at(3));
 const lease=head;r=writeIsolatedTarget(args(s,at(3)));head=r.head;eq(r.version,2);bad(()=>writeIsolatedTarget(args(s,at(3),{expectedHead:lease})));
 snapshot=readIsolatedTarget(dir,iv);eq(snapshot.paths.size,3);eq(snapshot.paths.get(firstPath),firstBlob);const secondPath=snapshot.previous.manifest.file,secondBlob=snapshot.paths.get(secondPath);
 const failed=(await observed(s,'Gamma',at(4),true)).state;bad(()=>writeIsolatedTarget(args(failed,at(4))));eq(isolatedHead(dir),head);
 failed.control.enabled=false;s=recover(failed,iv,{revision:1,now:at(4)});
 bad(()=>writeIsolatedTarget(args(s,at(4))));eq(isolatedHead(dir),head);
 r=writeIsolatedTarget(args(s,at(4),{recoveryApproved:true}));head=r.head;eq(r.version,3);
 snapshot=readIsolatedTarget(dir,iv);eq(snapshot.paths.size,4);eq(snapshot.paths.get(firstPath),firstBlob);eq(snapshot.paths.get(secondPath),secondBlob);eq(snapshot.previous.manifest.recoveredFrom,1);eq(snapshot.previous.manifest.source.verifiedAt,null);eq(JSON.parse(snapshot.previous.payload).data,normalizeLeakDuck(fixture('Alpha'),iv));
 eq(writeIsolatedTarget(args(s,at(4),{recoveryApproved:true})).status,'unchanged');
 // A real conflicting ref transaction must fail, not replace the target.
 const result=spawnSync('git',['-C',dir,'update-ref','refs/heads/rocket-data',lease,lease],{encoding:'utf8'});eq(result.status!==0,true);eq(isolatedHead(dir),head);
 // Repository with a remote or additional branch is rejected.
 const git=(...a)=>{const r=spawnSync('git',['-C',dir,...a],{encoding:'utf8'});assert.equal(r.status,0)};
 git('remote','add','origin','https://example.invalid/never');bad(()=>isolatedHead(dir));git('remote','remove','origin');
 git('branch','unexpected',head);bad(()=>isolatedHead(dir));git('branch','-D','unexpected');eq(isolatedHead(dir),head);
 console.log(n+' isolated actual Git writer assertions passed');
}finally{fs.rmSync(root,{recursive:true,force:true})}
