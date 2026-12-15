// Run only on the dedicated B9 candidate branch, never from main or a production job.
import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {stagingGitStore} from './staging-git-store.mjs';import {verify,plan,sha256,semantic,STATE,STATUS} from './core.mjs';import {runCycle,SourceUnavailable} from './cycle.mjs';import {pinnedSource,verifyPinnedSnapshot} from './pinned-source.mjs';import {buildDatabase} from '../update-pokemon-data.mjs';
assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.GITHUB_REPOSITORY,'StefVB92/iv-calculator');assert.equal(process.env.GITHUB_REF,'refs/heads/test-i19-iv-b9-core');assert.equal(process.env.GITHUB_EVENT_NAME,'push');
const token=process.env.IV_STAGING_TEST_TOKEN;if(!token)throw Error('Missing isolated test job token');delete process.env.IV_STAGING_TEST_TOKEN;
const root=fs.mkdtempSync(path.join(os.tmpdir(),'iv-hosted-stage-')),dir=path.join(root,'stage'),up=path.join(root,'upstream');const key=Buffer.alloc(32,23);let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const ok=a=>{assert.ok(a);checks++};const throws=(f,p)=>{assert.throws(f,p);checks++};
function git(d,...args){return execFileSync('git',['-C',d,...args],{encoding:'utf8',timeout:90000,maxBuffer:40_000_000,stdio:['ignore','pipe','pipe']}).trim();}
try{fs.mkdirSync(dir);fs.mkdirSync(up);git(dir,'init','-q');git(up,'init','-q');
 // Read-only public primary-source transport, no production credentials or source publication.
 const sourceCommit='e19c05632673bfa9b5f4ea6e4516fb76e1c5297e';git(up,'fetch','--depth=1','--no-tags','https://github.com/pvpoke/pvpoke.git',sourceCommit);const snapshot=pinnedSource(up,sourceCommit,Date.now());ok(verifyPinnedSnapshot(snapshot));eq(snapshot.gameMasterBlob,'44ac91a859bf300cbabef8d23b71058adca07ffb');eq(snapshot.cpmsBlob,'2935ecf78fece4e088c1717d730afd2d66145b3c');
 // Job token is not used for source transport. Restrict its use to the hardcoded staging remote.
 process.env.GIT_CONFIG_COUNT='1';process.env.GIT_CONFIG_KEY_0='http.https://github.com/.extraheader';process.env.GIT_CONFIG_VALUE_0='AUTHORIZATION: basic '+Buffer.from('x-access-token:'+token).toString('base64');
 const store=stagingGitStore(dir,key),head=store.head(),files=store.read(head),initial=verify(files,key);eq(initial.manifest.version,4);eq(initial.record.enabled,false);eq(initial.record.stopped,false);
 const sourceCandidate=buildDatabase(initial.database,JSON.parse(snapshot.gm),snapshot.cpms.toString('utf8'),{commit:snapshot.commit,gameMasterBlob:snapshot.gameMasterBlob,cpmsBlob:snapshot.cpmsBlob});eq(semantic(sourceCandidate),semantic(initial.database));
 // This is a clearly identified synthetic status event, not a genuine database update.
 const now=Date.now(),eventHash=sha256('I19 B9 synthetic hosted notification test');const request=(f,kind,extra={})=>plan({files:f,key,now,activationApproved:true,globalStop:false,request:{kind,...extra}});
 const enabled=request(files,'enable',{enableApproved:true});const active={...files,...enabled.files};const blocked=plan({files:active,key,now,activationApproved:true,globalStop:false,request:{kind:'manual'},sourceResult:{status:'blocked',eventHash}});const paused=request({...active,...blocked.files},'pause');const after={...active,...blocked.files,...paused.files};eq(verify(after,key).record.enabled,false);const status=JSON.parse(after[STATUS]);eq(status.notices.filter(n=>n.id==='blocked:'+eventHash).length,1);
 const writes={[STATE]:after[STATE],[STATUS]:after[STATUS]};const opt={activationApproved:true,gate:()=>true};throws(()=>store.commit(head,writes,{...opt,gate:()=>false}),/stop rejected/);eq(store.head(),head);
 const next=store.commit(head,writes,opt);eq(store.head(),next);const readback=verify(store.read(next),key);eq(readback.record.enabled,false);eq(readback.manifest.version,4);eq(readback.record.notices.filter(n=>n.id==='blocked:'+eventHash).length,1);throws(()=>store.commit(head,writes,opt),/lease/);eq(store.head(),next);
 // Exercise durable attempt reservation and exhaustion on the actual hosted staging ref.
 const stageStart=store.head(),stageFiles=store.read(stageStart);const activate=request(stageFiles,'enable',{enableApproved:true});store.commit(stageStart,activate.files,opt);
 let simulated=Date.parse('2026-12-16T04:17:00Z'),reads=0;const dayStart=simulated;
 const cycleArgs={store,key,request:{kind:'daily'},activationApproved:true,readGate:()=>true,clock:()=>simulated,readSource:async()=>{reads++;ok(verify(store.read(),key).record.daily.pending);throw new SourceUnavailable('synthetic interruption follow-up')}};
 const cut={...store,commit(...args){store.commit(...args);throw Error('Synthetic termination after reservation')}};
 await assert.rejects(runCycle({...cycleArgs,store:cut,now:simulated}),/Synthetic termination/);checks++;
 eq(verify(store.read(),key).record.daily.attempts,1);ok(verify(store.read(),key).record.daily.pending);eq((await runCycle({...cycleArgs,now:simulated})).status,'not-due');eq(reads,0);
 for(let i=1;i<4;i++){simulated=dayStart+i*1800000;eq((await runCycle({...cycleArgs,now:simulated})).status,'temporary-failure');eq(verify(store.read(),key).record.daily.attempts,i+1)}
 eq(reads,3);const exhausted=verify(store.read(),key);eq(exhausted.record.daily.complete,true);eq(exhausted.record.notices.filter(n=>n.id==='failure:2026-12-16').length,1);eq(exhausted.manifest.version,4);eq(exhausted.raw,initial.raw);
 const last=store.head();const pausedAgain=request(store.read(last),'pause');const finalHead=store.commit(last,pausedAgain.files,opt);eq(verify(store.read(),key).record.enabled,false);
 console.log(JSON.stringify({checks,head:finalHead,sourceCommit,syntheticNoticeId:'blocked:'+eventHash,syntheticScheduleDay:'2026-12-16',actualScheduleTrigger:false,production:false}));
}finally{delete process.env.GIT_CONFIG_COUNT;delete process.env.GIT_CONFIG_KEY_0;delete process.env.GIT_CONFIG_VALUE_0;fs.rmSync(root,{recursive:true,force:true})}
