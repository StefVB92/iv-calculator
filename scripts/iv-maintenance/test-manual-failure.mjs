// B9.5: actual Rev4 staging fixture, real local Git persistence only.
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {stagingGitStore,STAGING_REF} from './staging-git-store.mjs';
import {plan,verify,seal,open,STATE,STATUS,LEGACY,MANIFEST,publicStatus,sha256,gitBlob,migrate,timelineEvent} from './core.mjs';
import {runCycle,SourceUnavailable} from './cycle.mjs';
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const ok=a=>{assert.ok(a);checks++};const throws=(f,p)=>{assert.throws(f,p);checks++};const rejects=async(f,p)=>{await assert.rejects(f,p);checks++};
eq(process.env.GITHUB_ACTIONS,'true');eq(process.env.GITHUB_REPOSITORY,'StefVB92/iv-calculator');eq(process.env.GITHUB_REF,'refs/heads/test-i19-iv-b9-core');eq(process.env.GITHUB_EVENT_NAME,'push');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'iv-manual-test-')),key=Buffer.alloc(32,23),now=Date.parse('2026-12-17T04:17:00Z');
function git(d,...args){return execFileSync('git',['-C',d,...args],{encoding:'utf8',timeout:90000,maxBuffer:40_000_000,stdio:['ignore','pipe','pipe']}).trim()}
try{
 const reader=path.join(root,'reader'),writer=path.join(root,'writer'),bare=path.join(root,'bare');
 for(const d of [reader,writer,bare])fs.mkdirSync(d);
 git(reader,'init','-q');git(writer,'init','-q');git(bare,'init','--bare','-q');
 const remote=stagingGitStore(reader,key),original=remote.read(),initial=verify(original,key);eq(initial.manifest.version,4);eq(initial.record.enabled,false);
 const legacy={...initial.record};delete legacy.manual;eq(open(seal(legacy,key),key).manual,undefined);
 const legacyFiles={...original,[STATE]:seal(legacy,key),[STATUS]:publicStatus(legacy)};
 const migration=migrate(initial.raw,key,{expectedBlob:gitBlob(initial.raw),now,activationApproved:true});eq(verify(migration,key).record.manual,{failures:0,episode:null});eq(migration[LEGACY],initial.raw);eq(timelineEvent(verify(migration,key).manifest),null);
 for(const invalid of [null,{}, {failures:5,episode:'a'.repeat(32)}, {failures:0,episode:'a'.repeat(32)}, {failures:1,episode:null},{failures:2,episode:'bad'}, {failures:1,episode:'a'.repeat(32),extra:true}])throws(()=>open(seal({...legacy,manual:invalid},key),key),/Invalid manual failure state/);
 git(writer,'config','user.name','IV manual test');git(writer,'config','user.email','iv-test@example.invalid');
 for(const [p,v] of Object.entries(legacyFiles)){const f=path.join(writer,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,v)}
 git(writer,'add','.');git(writer,'commit','-qm','Exact fixture');git(writer,'push',bare,'HEAD:'+STAGING_REF);
 const make=()=>stagingGitStore(reader,key,{url:bare,localTest:true});let store=make();
 const get=()=>verify(store.read(),key);const opt={activationApproved:true,gate:()=>true};
 const apply=(kind,extra={},sourceResult)=>{const head=store.head(),files=store.read(head),p=plan({files,key,request:{kind,...extra},now,activationApproved:true,globalStop:false,sourceResult});if(Object.keys(p.files).length)store.commit(head,p.files,opt);return p};
 const notices=()=>get().record.notices.filter(n=>n.id.startsWith('manual-failure:'));
 const fail=()=>runCycle({store,key,request:{kind:'manual'},now,clock:()=>now,activationApproved:true,readGate:()=>true,readSource:async()=>{throw new SourceUnavailable('synthetic temporary failure')}});
 eq((await fail()).status,'paused');eq(get().record.manual,undefined);apply('enable',{enableApproved:true});
 const dailyBefore=get().record.daily;let id;
 for(let i=1;i<=4;i++){eq((await fail()).status,'temporary-failure');store=make();const m=get().record.manual;eq(m.failures,i);if(i===1)id=m.episode;eq(m.episode,id);eq(notices().length,i===4?1:0);eq(get().record.daily,dailyBefore);eq(get().raw,initial.raw);eq(get().manifest,initial.manifest)}
 eq(notices()[0],{id:'manual-failure:'+id,kind:'source-failure',ack:false});const exhausted=store.head();eq((await fail()).status,'temporary-failure');eq(store.head(),exhausted);eq(notices().length,1);
 apply('ack',{id:'manual-failure:'+id});eq(notices()[0].ack,true);await fail();eq(notices().length,1);eq(notices()[0].ack,true);
 const publicData=JSON.parse(store.read()[STATUS]);eq(Object.hasOwn(publicData,'manual'),false);eq(publicData.notices.filter(n=>n.id==='manual-failure:'+id).length,1);
 // A blocked conflict is separately actionable; not a successful source check.
 const hash=sha256('manual policy synthetic conflict');apply('manual',{}, {status:'blocked',eventHash:hash});eq(get().record.manual.failures,4);eq(get().record.notices.filter(n=>n.id==='blocked:'+hash).length,1);
 apply('manual',{}, {status:'blocked',eventHash:hash});eq(get().record.notices.filter(n=>n.id==='blocked:'+hash).length,1);
 // Automatic control does not touch the manual episode.
 const res=apply('begin-daily');eq(res.status,'reserved');apply('daily',{attemptId:res.record.daily.pending},{status:'unchanged'});eq(get().record.manual.failures,4);
 const dailyAfter=get().record.daily;apply('manual',{}, {status:'unchanged'});eq(get().record.manual,{failures:0,episode:null});eq(get().record.daily,dailyAfter);eq(notices().length,1);eq(notices()[0].ack,true);
 const resetHead=store.head();apply('manual',{}, {status:'unchanged'});eq(store.head(),resetHead);
 for(let i=1;i<=4;i++)await fail();eq(notices().length,2);ok(get().record.manual.episode!==id);eq(notices()[1].ack,false);eq(get().record.daily,dailyAfter);
 // Invalid candidate does not clear persisted failure state.
 const invalidHead=store.head();throws(()=>apply('manual',{}, {status:'candidate',database:initial.database}),/Candidate validation/);eq(store.head(),invalidHead);
 apply('pause');eq((await fail()).status,'paused');eq(get().record.manual.failures,4);apply('enable',{enableApproved:true});
 const beforeStop=store.head();let reads=0;
 await rejects(runCycle({store,key,request:{kind:'manual'},now,clock:()=>now,activationApproved:true,readGate:()=>false,readSource:async()=>{reads++;throw new SourceUnavailable('unused')}}),/Publication stopped/);
 eq(reads,0);eq(store.head(),beforeStop);
 let gate=true;await rejects(runCycle({store,key,request:{kind:'manual'},now,clock:()=>now,activationApproved:true,readGate:()=>gate,readSource:async()=>{gate=false;return null}}),/stop rejected/);
 eq(store.head(),beforeStop);eq(get().raw,initial.raw);eq(get().manifest,initial.manifest);eq(timelineEvent(get().manifest),null);
 console.log(JSON.stringify({checks,revision:get().manifest.version,localGit:true,remoteWrites:0,production:false}));
}finally{fs.rmSync(root,{recursive:true,force:true})}
