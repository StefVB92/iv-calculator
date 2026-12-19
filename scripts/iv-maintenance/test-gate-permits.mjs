import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {transitionGate,bindGate,stagingGateReader,GATE_REF,GATE_PATH} from './publication-gate.mjs';

const dbs=['iv','xp','rocket'], approved={approved:true};
const empty={schema:1,sequence:0,globalOpen:false,permitted:{iv:false,xp:false,rocket:false}};
let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const root=fs.mkdtempSync(path.join(os.tmpdir(),'b94-permits-'));
const git=(dir,...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','pipe']}).trim();
try{
 const bare=path.join(root,'bare'),writer=path.join(root,'writer'),reader=path.join(root,'reader');
 for(const d of [bare,writer,reader])fs.mkdirSync(d);
 git(bare,'init','--bare','-q');git(writer,'init','-q');git(reader,'init','-q');
 git(writer,'config','user.name','Local Gate Test');git(writer,'config','user.email','gate@example.invalid');
 const push=state=>{
  fs.writeFileSync(path.join(writer,GATE_PATH),JSON.stringify(state));
  git(writer,'add',GATE_PATH);git(writer,'commit','--allow-empty','-qm','Local gate fixture');
  git(writer,'push',bare,'HEAD:'+GATE_REF);return git(writer,'rev-parse','HEAD');
 };
 const read=stagingGateReader(reader,{url:bare,localTest:true});
 const change=(state,op,database)=>transitionGate(state,op,{...approved,database});
 let state=empty;push(state);
 for(const d of dbs)eq(bindGate(read,d)(),false);
 state=change(state,'open');push(state);
 for(const d of dbs)eq(bindGate(read,d)(),false);
 // Exercise all eight explicit allow masks against real authoritative Git reads.
 for(let mask=0;mask<8;mask++){
  for(let i=0;i<dbs.length;i++)state=change(state,mask&(1<<i)?'permit':'revoke',dbs[i]);
  const head=push(state);eq(read(),{commit:head,gate:state});
  for(let i=0;i<dbs.length;i++)eq(bindGate(read,dbs[i])(),Boolean(mask&(1<<i)));
 }
 // Every database: revoke one permit, preserve others, invalidate all prior runs.
 for(const d of dbs){
  for(const name of dbs)state=change(state,'permit',name);
  push(state);
  const old=Object.fromEntries(dbs.map(name=>[name,bindGate(read,name)]));
  for(const name of dbs)eq(old[name](),true);
  state=change(state,'revoke',d);push(state);
  for(const name of dbs){eq(old[name](),false);eq(bindGate(read,name)(),name!==d)}
  state=change(state,'permit',d);push(state);
  for(const name of dbs){eq(old[name](),false);eq(bindGate(read,name)(),true)}
 }
 // Same payload at a new commit is still stale, even without observing a stop.
 const pinned=dbs.map(d=>bindGate(read,d));for(const f of pinned)eq(f(),true);
 push(state);for(const f of pinned)eq(f(),false);
 const beforeStop=dbs.map(d=>bindGate(read,d));for(const f of beforeStop)eq(f(),true);
 state=change(state,'stop');push(state);
 for(const d of dbs)eq(bindGate(read,d)(),false);
 state=change(state,'open');push(state);
 for(const d of dbs)eq(bindGate(read,d)(),false);
 for(const d of dbs)state=change(state,'permit',d);push(state);
 for(const f of beforeStop)eq(f(),false);
 for(const d of dbs)eq(bindGate(read,d)(),true);
 // Actual missing ref: no fallback to previously fetched content, no recovery in old run.
 const beforeError=dbs.map(d=>bindGate(read,d));for(const f of beforeError)eq(f(),true);
 const head=git(writer,'rev-parse','HEAD');git(bare,'update-ref','-d',GATE_REF);
 for(const f of beforeError)eq(f(),false);
 git(bare,'update-ref',GATE_REF,head);
 for(const f of beforeError)eq(f(),false);
 for(const d of dbs)eq(bindGate(read,d)(),true);
 // Explicit owner operation remains necessary.
 for(const d of dbs){assert.throws(()=>transitionGate(state,'permit',{database:d}),/authorized/);checks++}
 console.log(JSON.stringify({checks,gateBindings:dbs,localGit:true,remoteWrites:0,production:false}));
}finally{fs.rmSync(root,{recursive:true,force:true})}
