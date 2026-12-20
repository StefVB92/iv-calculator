import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import os from 'node:os';import path from 'node:path';import vm from 'node:vm';
import {BASE_RAW,LEGACY1_RAW,BASE_BLOB,LEGACY1_BLOB,gitBlob,sha256,baseline,values,semantic,diff,validateStrict} from './contract.mjs';
import {conditions,reviewedPolicy,candidate} from './evidence.mjs';
import {migrate,verify,plan,previewRecovery,timelineEvent,localClock,dailyDue,LEGACY,LEGACY1,MANIFEST,STATE,STATUS} from './core.mjs';
import {bindGate,transitionGate} from './publication-gate.mjs';
import {stagingGitStore,STAGING_REF} from './staging-git-store.mjs';
import {runReviewedXPCycle,SourceUnavailable} from './cycle.mjs';
import {noticesFor,reportFor,deliverNotice} from './report-notices.mjs';
import {localNoticeLedger} from './local-notice-ledger.mjs';
import {privateWatchProjection,evaluateWatch} from './watchdog.mjs';
let tests=0;function check(v,m){assert.ok(v,m);tests++}function eq(a,b,m){assert.deepEqual(a,b,m);tests++}function rejects(fn,m){assert.throws(fn,m);tests++}async function rejectAsync(fn,m){await assert.rejects(fn,m);tests++}
const key=Buffer.alloc(32,42),now=Date.parse('2026-12-20T10:37:00Z'),old=baseline();
const id='action:Primal raid',id2='action:Elite raid',id3='action:Super Mega raid';
const official='https://pokemongo.com/news/synthetic-c9-test',other='https://www.serebii.net/pokemongo/synthetic-c9-test',third='https://leekduck.com/references/synthetic-c9-test';
const source=(id,value,over={})=>({id,value,conditions:conditions(id),source:official,lineage:'official-test',note:'Synthetic test evidence only, not a real source claim.',rights:'reviewed',reviewedAt:new Date(now).toISOString(),effectiveAt:new Date(now-60000).toISOString(),...over});
const make=(observations,checkedAt=now)=>Buffer.from(JSON.stringify({schema:1,synthetic:true,checkedAt:new Date(checkedAt).toISOString(),observations}));
const policy=(obs,t=now)=>{const bytes=make(obs,t);return reviewedPolicy(bytes,{trustedSha256:sha256(bytes),clock:()=>now})};
const confirmed=(id,xp=values(old)[id].xp)=>({...values(old)[id],xp,unconfirmed:false});
const c1=()=>candidate(old,policy([source(id,confirmed(id))]));
eq(gitBlob(BASE_RAW),BASE_BLOB);eq(gitBlob(LEGACY1_RAW),LEGACY1_BLOB);eq(Object.keys(old.actions).length,73);eq(old.levels.length,80);eq(Object.values(old.actions).filter(a=>a.unconfirmed).length,7);
const bytes=make([]);rejects(()=>reviewedPolicy(bytes,{trustedSha256:'0'.repeat(64),clock:()=>now}));rejects(()=>reviewedPolicy(make([],now-900001),{trustedSha256:sha256(make([],now-900001)),clock:()=>now}));
rejects(()=>candidate(old,{read:()=>JSON.parse(bytes),digest:sha256(bytes),now:()=>now}));
eq(candidate(old,policy([source(id,confirmed(id),{rights:'unverified'})])).status,'blocked');
eq(candidate(old,policy([source(id,confirmed(id),{source:other,lineage:'a'})])).status,'blocked');
eq(candidate(old,policy([source(id,confirmed(id),{source:other,lineage:'a'}),source(id,confirmed(id),{source:third,lineage:'a'})])).status,'blocked');
eq(candidate(old,policy([source(id,confirmed(id),{source:other,lineage:'a'}),source(id,confirmed(id),{source:third,lineage:'b'})])).status,'candidate');
eq(candidate(old,policy([source(id,confirmed(id),{conditions:{...conditions(id),scope:'remote-only'}})])).status,'blocked');
for(const k of ['luckyEggApplied','eventBonus','ticketBonus','optionalDoubling'])eq(candidate(old,policy([source(id,confirmed(id),{conditions:{...conditions(id),[k]:true}})])).status,'blocked');
eq(candidate(old,policy([source(id,confirmed(id),{conditions:{...conditions(id),permanent:false}})])).status,'blocked');
eq(candidate(old,policy([source(id,confirmed(id),{effectiveAt:new Date(now+10000).toISOString()})])).status,'blocked');
eq(candidate(old,policy([source(id,confirmed(id)),source(id,confirmed(id,12345),{source:other,lineage:'a'})])).status,'blocked');
const partial=candidate(old,policy([source(id,confirmed(id)),source(id2,confirmed(id2),{source:other,lineage:'a'})]));
eq(partial.status,'candidate');eq(partial.rows.length,1);eq(partial.blocked.length,1);eq(partial.rows[0].old.unconfirmed,true);eq(partial.rows[0].new.unconfirmed,false);
eq(partial.rows[0].old.xp,partial.rows[0].new.xp);eq(partial.rows[0].evidence[0].source,official);eq(partial.rows[0].evidence[0].observedValue,confirmed(id));check(/^[a-f0-9]{64}$/.test(partial.rows[0].evidence[0].observationSha256));
rejects(()=>candidate(old,policy([source('action:New mechanic',{xp:9,egg:true,unconfirmed:false})])));
eq(candidate(old,policy([source('action:Regular catch',{xp:101,egg:true,unconfirmed:false})])).status,'blocked');
eq(candidate(old,policy([])).status,'unchanged');
eq(candidate(old,policy([source('tasks:71',[...old.tasks['71']].reverse())])).status,'unchanged');
const changedTasks=[...old.tasks['71']];changedTasks[2]='Synthetic new task';const sameTasks=[...changedTasks].reverse();const taskCandidate=candidate(old,policy([source('tasks:71',changedTasks,{source:other,lineage:'a'}),source('tasks:71',sameTasks,{source:third,lineage:'b'})]));eq(taskCandidate.status,'candidate');eq(taskCandidate.rows.length,1);eq(taskCandidate.rows[0].slot,3);
const catchKeys=Object.keys(old.actions).filter(k=>/catch$|catch \/ GO Plus catch$/.test(k));
rejects(()=>candidate(old,policy(catchKeys.map(k=>source('action:'+k,{...old.actions[k],xp:old.actions[k].xp+(k==='Regular catch'?1:0)})))));
const level1=old.levels.map((n,i)=>n+i*10);
const level2=old.levels.map((n,i)=>n+i*10+(i===70?100:0));
const excluded=sha256(JSON.stringify({id:'levels',slot:1,value:level1[1]}));
// An unrelated change cannot smuggle a quarantined slot back in.
const withQuarantine=candidate(old,policy([source('levels',level2)]),{quarantine:[excluded]});
eq(withQuarantine.status,'blocked');

let files=migrate(BASE_RAW,LEGACY1_RAW,key,{activationApproved:true});
eq(files[LEGACY],BASE_RAW);eq(files[LEGACY1],LEGACY1_RAW);eq(verify(files,key).record.enabled,false);eq(timelineEvent(JSON.parse(files[MANIFEST])),null);
rejects(()=>migrate(BASE_RAW+' ',LEGACY1_RAW,key,{activationApproved:true}));rejects(()=>migrate(BASE_RAW,LEGACY1_RAW,key));rejects(()=>verify(files,Buffer.alloc(32,43)));
rejects(()=>verify({...files,[LEGACY1]:LEGACY1_RAW+' '},key));
rejects(()=>verify({...files,[MANIFEST]:files[MANIFEST].replace('"migration"','"content"')},key));
const run=(kind,extra={},sourceResult,at=now)=>{const p=plan({files,key,request:{kind,...extra},now:at,activationApproved:true,globalStop:false,sourceResult});files={...files,...p.files};verify(files,key);return p};
eq(run('event').status,'event-disabled');eq(run('manual',{},c1()).status,'paused');run('enable',{enableApproved:true});
const bad=c1();bad.database.actions['Primal raid'].xp=12345;rejects(()=>run('manual',{},bad));rejects(()=>run('manual',{},structuredClone(c1())));
eq(run('manual',{},partial).status,'published');let v=verify(files,key);eq(v.database.version,4);eq(v.record.genuineChanges,1);eq(v.database.actions['Elite raid'].unconfirmed,true);eq(v.record.notices.map(n=>n.kind),['blocked','published','review']);
const report=JSON.parse(reportFor(files,key,4).raw);eq(report.rows,partial.rows);eq(report.before.sha256,sha256(BASE_RAW));eq(report.after.sha256,sha256(files[LEGACY]));eq(report.inloop,true);
eq(timelineEvent(v.manifest).id,'xp-revision-4');eq(timelineEvent(v.manifest),timelineEvent(v.manifest));
const path4=v.manifest.report;rejects(()=>verify({...files,[path4]:files[path4]+' '},key));rejects(()=>verify({...files,['reports/4-'+ '0'.repeat(64)+'.json']:'{}'},key));
const notice=noticesFor(files,key).find(n=>n.eventId==='xp:published:4');eq(notice.report.sha256,sha256(files[path4]));eq(noticesFor(files,key,{deliveredIds:[notice.eventId]}).some(n=>n.eventId===notice.eventId),false);
const ledgerData=new Map(),ledger={async read(id){return ledgerData.get(id)??null},async reserve(id){if(ledgerData.has(id))return false;ledgerData.set(id,'pending');return true},async confirm(id,r){ledgerData.set(id,r)}};
let sends=0;const receipts=new Map(),sink={async find(e){return receipts.get(e.eventId)??null},async send(e){sends++;const r={eventId:e.eventId,receipt:'test-'+sends,reportSha256:e.report?.sha256};receipts.set(e.eventId,r);return r}};
eq(await deliverNotice(notice,{ledger,sink}),'delivered');eq(await deliverNotice(notice,{ledger,sink}),'reconciled');eq(sends,1);
const lost={...notice,eventId:'xp:published:99'},lostSink={async find(){return null},async send(){sends++;throw Error('response lost')}};
eq(await deliverNotice(lost,{ledger,sink:lostSink}),'uncertain');eq(await deliverNotice(lost,{ledger,sink:lostSink}),'uncertain');eq(sends,2);
const ldir=mkdtempSync(path.join(os.tmpdir(),'xp-ledger-'));
try{
 const l1=localNoticeLedger(ldir),l2=localNoticeLedger(ldir);
 const claim='xp:published:55';eq(await l1.reserve(claim),true);eq(await l2.reserve(claim),false);eq(await l2.read(claim),{state:'pending'});
 await l2.confirm(claim,'receipt-55');eq(await localNoticeLedger(ldir).read(claim),{state:'confirmed',receipt:'receipt-55'});
 await rejectAsync(()=>l1.confirm(claim,'other'));await rejectAsync(()=>l1.reserve('iv:published:55'));
 const newNotice={...notice,eventId:'xp:published:56'};
 eq(await deliverNotice(newNotice,{ledger:l1,sink}),'delivered');eq(await deliverNotice(newNotice,{ledger:localNoticeLedger(ldir),sink}),'reconciled');
 const interrupted={...notice,eventId:'xp:published:57'};
 eq(await deliverNotice(interrupted,{ledger:l1,sink:lostSink}),'uncertain');eq(await deliverNotice(interrupted,{ledger:localNoticeLedger(ldir),sink:lostSink}),'uncertain');
}finally{rmSync(ldir,{recursive:true,force:true})}

rejects(()=>previewRecovery({files,key,revision:2,now}));
const preview=previewRecovery({files,key,revision:3,now});eq(preview.rows[0].old,confirmed(id));eq(preview.rows[0].new,values(old)[id]);rejects(()=>run('recover',{recoveryApproved:true,revision:3,approval:{...preview.approval,previewHash:'0'.repeat(64)}}));
eq(run('recover',{recoveryApproved:true,revision:3,approval:preview.approval}).status,'published');v=verify(files,key);eq(v.database.version,5);eq(v.record.genuineChanges,1);eq(semantic(v.database),semantic(old));eq(v.manifest.recoveredFrom,3);eq(JSON.parse(reportFor(files,key,5).raw).inloop,false);rejects(()=>run('recover',{recoveryApproved:true,revision:3,approval:preview.approval}));
eq(candidate(v.database,policy([source(id,confirmed(id))]),{quarantine:v.record.quarantine}).status,'blocked');
for(const [i,action] of [id2,id3,'action:2-star Max Battle'].entries()){const current=verify(files,key);eq(run('manual',{},candidate(current.database,policy([source(action,confirmed(action))]),{quarantine:current.record.quarantine})).status,'published');const r=verify(files,key);eq(r.record.genuineChanges,i+2);eq(JSON.parse(reportFor(files,key,r.database.version).raw).inloop,i<2)}
// Long report preserves all changed totals, increments and task slots.
const current=verify(files,key),levels=old.levels.map((n,i)=>n+i*10),tasks=old.tasks['71'].map(x=>x+' (synthetic)');
const large=candidate(current.database,policy([source('levels',levels),source('tasks:71',tasks)]));eq(large.rows.length,83);eq(large.rows[0].level,2);eq(large.rows.at(-1).slot,4);eq(run('manual',{},large).status,'published');eq(JSON.parse(reportFor(files,key,verify(files,key).database.version).raw).rows.length,83);
const html=readFileSync(process.env.XP_CLIENT_PATH??new URL('../../index.html',import.meta.url),'utf8');
const embedded=html.match(/const XP_BASE=(\{[^\n]+\});/)[1];
const validator=html.slice(html.indexOf('function validXpEvidence('),html.indexOf('function xpRenderStatus('));
const choose=html.slice(html.indexOf('function xpChoose('),html.indexOf('function xpAssistantOpen('));
const client=vm.runInNewContext('const XP_BASE='+embedded+';'+validator+choose+';({XP_BASE,xpChoose})');
eq(semantic(client.XP_BASE),semantic(old));let installed=client.XP_BASE;
for(const h of verify(files,key).record.history.slice(1)){const db=JSON.parse(files['revisions/'+h.revision+'-'+h.hash+'.json']);installed=client.xpChoose(installed,db);eq(installed.version,h.revision);eq(client.xpChoose(client.XP_BASE,db).version,h.revision)}
rejects(()=>client.xpChoose(installed,old));eq(files[LEGACY1],LEGACY1_RAW);
eq(localClock(now).minute,697);eq(localClock(Date.parse('2026-07-01T09:37:00Z')).minute,697);eq(localClock(Date.parse('2026-07-01T09:36:00Z')).minute,696);
eq(dailyDue(verify(files,key).record,now-60000),false);
for(let i=0;i<4;i++){const t=now+i*1800000;const a=run('begin-daily',{},undefined,t);eq(a.status,'reserved');eq(a.record.daily.attempts,i+1);eq(run('daily',{attemptId:a.record.daily.pending},{status:'temporary-failure'},t).status,'temporary-failure');if(i<3)eq(run('begin-daily',{},undefined,t+1799999).status,'not-due')}
eq(run('begin-daily',{},undefined,now+4*1800000).status,'not-due');
eq(verify(files,key).record.notices.filter(n=>n.id==='failure:2026-12-20').length,1);
const tomorrow=now+86400000;
const reservation=run('begin-daily',{},undefined,tomorrow);eq(reservation.status,'reserved');eq(run('begin-daily',{},undefined,tomorrow).status,'not-due');
const replacement=run('begin-daily',{},undefined,tomorrow+1800000);eq(replacement.record.daily.attempts,2);rejects(()=>run('daily',{attemptId:reservation.record.daily.pending},{status:'temporary-failure'},tomorrow+1800000));
eq(run('daily',{attemptId:replacement.record.daily.pending},{status:'unchanged'},tomorrow+1800000).status,'unchanged');eq(run('begin-daily',{},undefined,tomorrow+3600000).status,'not-due');
for(let i=0;i<5;i++)run('manual',{}, {status:'temporary-failure'});eq(verify(files,key).record.notices.filter(n=>n.id.startsWith('manual-failure:')).length,1);
let gate={schema:1,sequence:0,globalOpen:true,permitted:{iv:false,xp:true,rocket:false}},snap={commit:'a'.repeat(40),gate};const latch=bindGate(()=>snap,'xp');check(latch());check(!bindGate(()=>snap,'iv')());check(!bindGate(()=>snap,'rocket')());snap={commit:'b'.repeat(40),gate:transitionGate(gate,'stop',{approved:true})};check(!latch());snap={commit:'c'.repeat(40),gate};check(!latch());
const head='a'.repeat(40),projection=privateWatchProjection({files,key,stateCommit:head});
eq(evaluateWatch({projection,currentHead:head,gate:'open',now:tomorrow+1800000,deadlineMinute:697}).state,'cycle-completed');
eq(evaluateWatch({projection,currentHead:'b'.repeat(40),gate:'open',now:tomorrow+1800000,deadlineMinute:697}).state,'monitor-unavailable');
eq(evaluateWatch({projection,currentHead:head,gate:'closed',now:tomorrow+1800000,deadlineMinute:697}).state,'intentionally-stopped');
run('stop');rejects(()=>run('manual',{},c1()));rejects(()=>plan({files,key,request:{kind:'enable',enableApproved:true},now,activationApproved:true,globalStop:true}));
console.log('C9 contract/evidence/state/notification assertions:',tests);
const tmp=mkdtempSync(path.join(os.tmpdir(),'xp-c9-'));
function git(d,...args){const r=spawnSync('git',['-C',d,...args],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout.trim()}
try{
 const work=path.join(tmp,'work'),bare=path.join(tmp,'bare'),reader=path.join(tmp,'reader');
 for(const d of [work,bare,reader]){const r=spawnSync('git',['init',...(d===bare?['--bare']:[]),d],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);}
 for(const [p,b] of [[LEGACY,BASE_RAW],[LEGACY1,LEGACY1_RAW],['unrelated.txt','untouched']])writeFileSync(path.join(work,p),b);
 git(work,'add','.');git(work,'-c','user.name=XP Test','-c','user.email=xp@example.invalid','commit','-m','Baseline');git(work,'push',bare,'HEAD:'+STAGING_REF);
 const store=stagingGitStore(reader,key,{url:bare,localTest:true});let h=store.head();
 rejects(()=>stagingGitStore(reader,key,{url:'https://github.com/StefVB92/iv-calculator.git',localTest:true}));
 rejects(()=>store.commit(h,migrate(BASE_RAW,LEGACY1_RAW,key,{activationApproved:true}),{activationApproved:true,gate:()=>false}));eq(store.head(),h);
 const migrated=store.commit(h,migrate(BASE_RAW,LEGACY1_RAW,key,{activationApproved:true}),{activationApproved:true,gate:()=>true});eq(verify(store.read(migrated),key).database.version,3);rejects(()=>store.commit(h,{[LEGACY1]:'x'},{activationApproved:true,gate:()=>true}));
 const opts={store,key,now,clock:()=>now,activationApproved:true},gateArgs={readSnapshot:()=>({commit:'a'.repeat(40),gate})};const registry=make([source(id,confirmed(id))]);
 await runReviewedXPCycle({...opts,request:{kind:'enable',enableApproved:true}},gateArgs);
 h=store.head();const res=await runReviewedXPCycle({...opts,request:{kind:'daily'},readRegistry:async()=>registry,trustedSha256:sha256(registry)},gateArgs);eq(res.published,true);const next=store.head();check(next!==h);eq(verify(store.read(next),key).database.version,4);
 eq(git(bare,'show',next+':unrelated.txt'),'untouched');eq(git(bare,'show',next+':'+LEGACY1),LEGACY1_RAW.trim());eq(store.read(next)[LEGACY1],LEGACY1_RAW);
 eq((await runReviewedXPCycle({...opts,request:{kind:'daily'}},gateArgs)).status,'not-due');
 const after=store.head();let reads=0;
 await rejectAsync(()=>runReviewedXPCycle({...opts,request:{kind:'manual'},readRegistry:async()=>make([source(id2,confirmed(id2))]),trustedSha256:sha256(make([source(id2,confirmed(id2))]))},{readSnapshot:()=>++reads===1?{commit:'a'.repeat(40),gate}:{commit:'b'.repeat(40),gate:transitionGate(gate,'revoke',{approved:true,database:'xp'})}}));eq(store.head(),after);
 rejects(()=>store.commit(after,{[LEGACY1]:'x'},{activationApproved:true,gate:()=>true}));rejects(()=>store.commit(after,{'unrelated.txt':'changed'},{activationApproved:true,gate:()=>true}));
 eq((await runReviewedXPCycle({...opts,request:{kind:'manual'},readRegistry:async()=>{throw new SourceUnavailable()}},gateArgs)).status,'temporary-failure');
 eq(verify(store.read(),key).database.version,4);
}finally{rmSync(tmp,{recursive:true,force:true})}
console.log('C9 focused total:',tests+'/'+tests);
