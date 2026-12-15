import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {validateGate,transitionGate,bindGate,stagingGateReader,runGuardedIVCycle,GATE_REF,GATE_PATH} from './publication-gate.mjs';
import {stagingGitStore} from './staging-git-store.mjs';
import {verify,plan,STATE} from './core.mjs';
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const throws=(f,p)=>{assert.throws(f,p);checks++};const rejects=async(f,p)=>{await assert.rejects(f,p);checks++};
const empty={schema:1,sequence:0,globalOpen:false,permitted:{iv:false,xp:false,rocket:false}};
const opts={approved:true};const open=transitionGate(empty,'open',opts);const active=transitionGate(open,'permit',{...opts,database:'iv'});
const all=transitionGate(transitionGate(active,'permit',{...opts,database:'xp'}),'permit',{...opts,database:'rocket'});
const stop=transitionGate(all,'stop',opts);const resumed=transitionGate(stop,'open',opts);
eq(open.permitted,empty.permitted);eq(active.permitted,{iv:true,xp:false,rocket:false});eq(stop.permitted,empty.permitted);eq(stop.globalOpen,false);eq(resumed.permitted,empty.permitted);eq(resumed.sequence,6);
eq(transitionGate(all,'revoke',{...opts,database:'xp'}).permitted,{iv:true,xp:false,rocket:true});
throws(()=>transitionGate(empty,'permit',{...opts,database:'iv'}),/authorization/);throws(()=>transitionGate(empty,'open'),/authorized/);throws(()=>transitionGate(open,'open',opts),/already/);throws(()=>transitionGate(active,'permit',{...opts,database:'wrong'}),/authorization/);
for(const invalid of [null,{}, {...empty,globalOpen:'true'}, {...empty,sequence:-1}, {...empty,schema:2}, {...empty,permitted:{iv:true,xp:false,rocket:false}}, {...empty,permitted:{iv:false,xp:false}}, {...empty,extra:true}])throws(()=>validateGate(invalid),/Invalid/);
let snap={commit:'a'.repeat(40),gate:active};const read=()=>snap;
const iv=bindGate(read,'iv');eq(iv(),true);eq(iv(),true);eq(bindGate(read,'xp')(),false);eq(bindGate(read,'rocket')(),false);
snap={commit:'b'.repeat(40),gate:stop};eq(iv(),false);snap={commit:'c'.repeat(40),gate:all};eq(iv(),false);eq(bindGate(read,'iv')(),true);eq(bindGate(read,'xp')(),true);eq(bindGate(read,'rocket')(),true);
const changed=bindGate(read,'iv');eq(changed(),true);snap={commit:'d'.repeat(40),gate:all};eq(changed(),false);
let fail=false;const intermittent=bindGate(()=>{if(fail)throw Error('network');return snap},'iv');eq(intermittent(),true);fail=true;eq(intermittent(),false);fail=false;eq(intermittent(),false);
eq(bindGate(()=>({commit:'bad',gate:all}),'iv')(),false);eq(bindGate(()=>({commit:'a'.repeat(40),gate:{}}),'iv')(),false);throws(()=>bindGate(read,'wrong'),/Invalid/);
const root=fs.mkdtempSync(path.join(os.tmpdir(),'iv-gate-test-'));
function git(d,...args){return execFileSync('git',['-C',d,...args],{encoding:'utf8',timeout:90000,stdio:['ignore','pipe','pipe']}).trim()}
try{
 const bare=path.join(root,'bare'),writer=path.join(root,'writer'),reader=path.join(root,'reader');
 for(const d of [bare,writer,reader])fs.mkdirSync(d);
 git(bare,'init','--bare','-q');git(writer,'init','-q');git(reader,'init','-q');git(writer,'config','user.name','Gate Test');git(writer,'config','user.email','gate@example.invalid');
 const push=state=>{fs.writeFileSync(path.join(writer,GATE_PATH),JSON.stringify(state));git(writer,'add',GATE_PATH);git(writer,'commit','-qm','Gate test');git(writer,'push',bare,'HEAD:'+GATE_REF);return git(writer,'rev-parse','HEAD')};
 let h=push(empty);const actual=stagingGateReader(reader,{url:bare,localTest:true});eq(actual(),{commit:h,gate:empty});eq(bindGate(actual,'iv')(),false);
 h=push(active);eq(actual(),{commit:h,gate:active});const localLatch=bindGate(actual,'iv');eq(localLatch(),true);h=push(stop);eq(actual(),{commit:h,gate:stop});eq(localLatch(),false);
 h=push(resumed);eq(actual().gate.permitted,empty.permitted);eq(bindGate(actual,'iv')(),false);
 h=push(transitionGate(resumed,'permit',{...opts,database:'iv'}));eq(bindGate(actual,'iv')(),true);eq(localLatch(),false);
 fs.writeFileSync(path.join(writer,GATE_PATH),'invalid');git(writer,'add',GATE_PATH);git(writer,'commit','-qm','Invalid test gate');git(writer,'push',bare,'HEAD:'+GATE_REF);eq(bindGate(actual,'iv')(),false);
 git(bare,'update-ref','-d',GATE_REF);eq(bindGate(actual,'iv')(),false);
 throws(()=>stagingGateReader(reader,{url:bare}),/not allowed/);throws(()=>stagingGateReader(reader,{url:writer,localTest:true}),/bare/);
 if(process.env.GITHUB_ACTIONS==='true'){
  eq(process.env.GITHUB_REPOSITORY,'StefVB92/iv-calculator');eq(process.env.GITHUB_REF,'refs/heads/test-i19-iv-b9-core');eq(process.env.GITHUB_EVENT_NAME,'push');
  const remote=stagingGateReader(reader);const remoteState=remote();eq(remoteState.commit,'aae9c670ce65c1aacc417a087c14270ed8c566ed');eq(remoteState.gate,empty);eq(bindGate(remote,'iv')(),false);
  // Read only: use exact isolated database bytes as fixture for guarded cycle.
  const key=Buffer.alloc(32,23),store=stagingGitStore(reader,key),files=store.read(),now=Date.parse('2026-12-17T04:17:00Z');eq(verify(files,key).manifest.version,4);
  const enable=plan({files,key,request:{kind:'enable',enableApproved:true},now,activationApproved:true,globalStop:false});
  let state={...files,...enable.files},head='fixture',writes=0,reads=0;
  const mem={head:()=>head,read:()=>state,commit:(expected,patch,{gate})=>{assert.equal(expected,head);if(!gate())throw Error('Final gate blocked');state={...state,...patch};head+='x';writes++;return head}};
  const args={store:mem,key,request:{kind:'daily'},now,clock:()=>now,activationApproved:true,readSource:async()=>{reads++;throw Error('synthetic source rejection')},policy:{}};
  await rejects(runGuardedIVCycle(args,{readSnapshot:remote}),/stopp|blocked/i);eq(reads,0);eq(writes,0);
  let live={commit:'a'.repeat(40),gate:active};
  await rejects(runGuardedIVCycle({...args,readSource:async()=>{reads++;live={commit:'b'.repeat(40),gate:stop};throw Error('synthetic source rejection')}},{readSnapshot:()=>live}),/Final gate blocked/);
  eq(reads,1);eq(writes,1);eq(verify(state,key).record.daily.pending!==null,true);eq(verify(state,key).manifest.version,4);
  // New execution with closed gate cannot fetch or publish, even if prior reservation exists.
  await rejects(runGuardedIVCycle(args,{readSnapshot:()=>live}),/stopp|blocked/i);eq(reads,1);eq(writes,1);
 }
 console.log(JSON.stringify({checks,hosted:process.env.GITHUB_ACTIONS==='true',production:false,remoteWrites:0}));
}finally{fs.rmSync(root,{recursive:true,force:true})}
