import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {maintenanceGitStore} from './git-store.mjs';
import {decodeFile} from './private-files.mjs';
import {ownerEvents,ownerWatch} from './owner-reports.mjs';
import {runMaintenanceCycle,SourceUnavailable,XPUnavailable,dispatchTimeline} from './run-cycle.mjs';
import {localClock,PLANNING} from './schedule-policy.mjs';
import {runOwnerCheck} from './owner-check.mjs';
import {sha256,LEGACY as IV_LEGACY} from '../iv-maintenance/core.mjs';
import {rev5ReviewFixture} from '../i19-source/announced-availability.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {PIN} from '../i19-source/rev5-reconciliation.mjs';
import {preparePausedRev5,verifyPausedPackage,prepareMetadataUpdate} from '../i19-source/rev5-paused-package.mjs';
import {BASE_RAW,LEGACY1_RAW,baseline,values} from '../xp-maintenance/contract.mjs';
import {conditions,reviewedPolicy,candidate as xpCandidate} from '../xp-maintenance/evidence.mjs';
import * as xp from '../xp-maintenance/core.mjs';
const root=mkdtempSync(join(tmpdir(),'i19-native-test-'));after(()=>rmSync(root,{recursive:true,force:true}));
const repo=join(root,'local.git'),dir=join(root,'work');mkdirSync(repo);mkdirSync(dir);
// All game-data source fixtures are pinned historical inputs, not downloads during tests.
const git=(cwd,...args)=>execFileSync('git',['-C',cwd,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
git(repo,'init','--bare','-q');git(dir,'init','-q');git(dir,'config','user.name','Local I19 Test');git(dir,'config','user.email','i19@example.invalid');git(dir,'remote','add','origin',repo);
const paths=process.env.IV_MIGRATION_PATHS?JSON.parse(process.env.IV_MIGRATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/old-gm.json','rev5-review/new-gm.json','rev5-review/old-pokemon.js','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const bytes=paths.map(p=>readFileSync(p)),[old,live]=bytes,key=Buffer.alloc(32,13),now=Date.parse('2026-12-23T08:00:00Z');
const registryBytes=Buffer.from(JSON.stringify(rev5ReviewFixture(old,live)));
const ivPlan=preparePausedRev5({bytes,registryBytes,trustedSha256:sha256(registryBytes),key,clock:()=>now,isolated:true});
// All refs exist ONLY in the temporary local bare repository, never GitHub.
writeFileSync(join(dir,'keep.txt'),'unrelated');writeFileSync(join(dir,IV_LEGACY),live);writeFileSync(join(dir,xp.LEGACY),BASE_RAW);writeFileSync(join(dir,xp.LEGACY1),LEGACY1_RAW);
git(dir,'add','.');git(dir,'commit','-qm','Local legacy snapshot');
for(const branch of ['main','pokemon-data','xp-data','rocket-data'])git(dir,'push','origin',`HEAD:refs/heads/${branch}`);
const head=b=>git(repo,'rev-parse',`refs/heads/${b}`),start=head('main');
let ivNow=now;
const iv=maintenanceGitStore(dir,'iv',key,{clock:()=>ivNow}),xs=maintenanceGitStore(dir,'xp',key,{clock:()=>now});
const opts={activationApproved:true,gate:()=>true};
let i,x;
test('IV migration: exact live Rev5 retained; only IV ref advanced',()=>{
 i=iv.commit(iv.head(),ivPlan,opts);assert.equal(head('pokemon-data'),i);assert.equal(head('xp-data'),start);assert.equal(git(repo,'rev-parse',i+'^'),start);assert.equal(iv.read()[IV_LEGACY],live.toString());assert.equal(verifyPausedPackage(iv.read(),key,{now}).manifest.version,5);
});
test('IV metadata-only update advances metadata but not legacy Rev5',()=>{
 const sourceDir=join(root,'source');mkdirSync(sourceDir);git(sourceDir,'init','-q');git(sourceDir,'config','user.name','Local I19 Test');git(sourceDir,'config','user.email','i19@example.invalid');mkdirSync(join(sourceDir,'src/data'),{recursive:true});mkdirSync(join(sourceDir,'src/js/pokemon'),{recursive:true});writeFileSync(join(sourceDir,'src/data/gamemaster.min.json'),bytes[3]);writeFileSync(join(sourceDir,'src/js/pokemon/Pokemon.js'),bytes[5]);writeFileSync(join(sourceDir,'LICENSE'),bytes[6]);git(sourceDir,'add','.');git(sourceDir,'commit','-qm','Synthetic source identity, test only');
 ivNow=Date.parse('2027-01-10T09:00:00Z');const snapshot=pinnedSource(sourceDir,git(sourceDir,'rev-parse','HEAD'),ivNow),binding={commit:snapshot.commit,gameMasterBlob:snapshot.gameMasterBlob,cpmsBlob:snapshot.cpmsBlob};const record=rev5ReviewFixture(old,live);record.source=binding;record.priorBlob=PIN.newDBBlob;record.records[0].status='available';record.records[0].reviewedAt=new Date(ivNow).toISOString();record.records[0].actualRelease={source:'https://pokemongo.com/news/i19-synthetic-test',observedAt:'2027-01-09T14:00:00.000Z'};
 const registryBytes=Buffer.from(JSON.stringify(record)),evidenceBytes=Buffer.from(JSON.stringify({schema:1,primary:{repository:'https://github.com/pvpoke/pvpoke.git',rights:'reviewed',reviewedAt:new Date(ivNow).toISOString()},releases:[{...binding,id:'mega:froslass_mega',region:'BE',source:record.records[0].actualRelease.source,effectiveAt:record.records[0].actualRelease.observedAt,reviewedAt:new Date(ivNow).toISOString(),status:'released'}],cpms:[]}));
 const current=iv.read(),prior=verifyPausedPackage(current,key,{now:ivNow}),proposal=prepareMetadataUpdate({files:current,key,expectedReceipt:prior.receipt,reviewArgs:{snapshot,registryBytes,trustedSha256:sha256(registryBytes),evidenceBytes,trustedEvidenceSha256:sha256(evidenceBytes)},clock:()=>ivNow,isolated:true});const previous=i;i=iv.commit(previous,proposal.files,opts);const result=verifyPausedPackage(iv.read(),key,{now:ivNow});assert.equal(git(repo,'rev-parse',i+'^'),previous);assert.equal(result.manifest.version,5);assert.equal(result.availabilityRevision,2);assert.equal(iv.read()[IV_LEGACY],live.toString());assert.equal(head('xp-data'),start);
});
test('XP migration: exact live schema 1 and Rev3 schema 2 retained; target isolated',()=>{
 x=xs.commit(xs.head(),xp.migrate(BASE_RAW,LEGACY1_RAW,key,{activationApproved:true}),opts);assert.equal(head('xp-data'),x);assert.equal(head('pokemon-data'),i);assert.equal(xs.read()[xp.LEGACY],BASE_RAW);assert.equal(xs.read()[xp.LEGACY1],LEGACY1_RAW);assert.equal(xp.verify(xs.read(),key).manifest.version,3);
});
test('ordinary pause, no-op and stale run do not advance refs',()=>{
 assert.throws(()=>xs.commit(x,{},{}));assert.throws(()=>xs.commit(x,{}, {...opts,gate:()=>false}));assert.throws(()=>xs.commit(start,{},opts));assert.equal(xs.commit(x,{},opts),x);assert.equal(head('xp-data'),x);
});
test('invalid package / unrelated file / changed historical bytes refused',()=>{
 const files=xs.read();assert.throws(()=>xs.commit(x,{[xp.LEGACY]:'{}'},opts));assert.throws(()=>xs.commit(x,{'keep.txt':'changed'},opts));assert.throws(()=>xs.commit(x,{[JSON.parse(files[xp.MANIFEST]).file]:'{}'},opts));assert.equal(head('xp-data'),x);
});
test('XP reviewed synthetic candidate advances one revision in one ordinary commit',()=>{
 let files=xs.read();const enabled=xp.plan({files,key,request:{kind:'enable',enableApproved:true},now,activationApproved:true,globalStop:false});x=xs.commit(x,enabled.files,opts);
 files=xs.read();const id='action:Primal raid';const observed={id,value:{...values(baseline())[id],unconfirmed:false},conditions:conditions(id),source:'https://pokemongo.com/news/synthetic-test',lineage:'official-test',note:'Synthetic test only, not a real observation.',rights:'reviewed',reviewedAt:new Date(now).toISOString(),effectiveAt:new Date(now-60000).toISOString()};const raw=Buffer.from(JSON.stringify({schema:1,synthetic:true,checkedAt:new Date(now).toISOString(),observations:[observed]}));const reviewed=xpCandidate(baseline(),reviewedPolicy(raw,{trustedSha256:sha256(raw),clock:()=>now}));
 const update=xp.plan({files,key,request:{kind:'manual'},now,activationApproved:true,globalStop:false,sourceResult:reviewed});assert.equal(update.published,true);const previous=x;x=xs.commit(previous,update.files,opts);assert.equal(git(repo,'rev-parse',x+'^'),previous);assert.equal(xp.verify(xs.read(),key).manifest.version,4);assert.equal(head('pokemon-data'),i);
});
test('D9.3 public IV/XP manifests, diagnostics and XP report contain only public summaries or ciphertext',()=>{
 for(const [db,branch,store] of [['iv','pokemon-data',iv],['xp','xp-data',xs]]){
  const raw=git(repo,'show',branch+':manifest.json'),manifest=JSON.parse(raw),status=JSON.parse(git(repo,'show',branch+':status.json'));
  assert.ok(manifest.private&&status.private);assert.equal(manifest.contentHistory,undefined);assert.equal(manifest.provenance,undefined);assert.equal(status.notices,undefined);assert.equal(manifest.version,db==='iv'?5:4);
  assert.equal(decodeFile(db,'manifest.json',raw,key),store.read()['manifest.json']);assert.throws(()=>decodeFile(db,'manifest.json',raw,Buffer.alloc(32,99)));assert.throws(()=>decodeFile(db,'manifest.json',JSON.stringify({...manifest,version:99}),key));
 }
 const path=JSON.parse(xs.read()[xp.MANIFEST]).report,raw=git(repo,'show','xp-data:'+path);assert.ok(JSON.parse(raw).private);assert.equal(JSON.parse(raw).rows,undefined);assert.equal(decodeFile('xp',path,raw,key),xs.read()[path]);assert.throws(()=>decodeFile('xp',path+'-altered',raw,key));
});
test('D9.3 private events use complete verified reports and exclude migrations',()=>{
 const [availability]=ownerEvents('iv',iv.read(),key,{now:ivNow});assert.equal(availability.eventId,'iv:availability:2');assert.equal(JSON.parse(availability.report.raw).details.changes[0].after.status,'available');
 const events=ownerEvents('xp',xs.read(),key,{now});const publication=events.find(e=>e.eventId==='xp:published:4');assert.ok(publication);assert.equal(events.filter(e=>e.eventId==='xp:published:4').length,1);const report=JSON.parse(publication.report.raw);assert.equal(report.before.revision,3);assert.equal(report.after.revision,4);assert.equal(report.inloop,true);assert.ok(report.rows[0].evidence.length>0);assert.equal(sha256(publication.report.raw),publication.report.sha256);assert.ok(!events.some(e=>e.eventId==='xp:published:3'));
});
test('D9.3 watchdog differentiates missed, unavailable, intentionally stopped and not due',()=>{
 const settings={files:xs.read(),key,now:Date.parse('2026-12-23T14:00:00Z'),due:true,deadlineMinute:870};assert.equal(ownerWatch('xp',settings).kind,'incomplete');assert.equal(ownerWatch('xp',{...settings,files:null}).kind,'monitor-unavailable');assert.equal(ownerWatch('xp',{...settings,stopped:true}),null);assert.equal(ownerWatch('xp',{...settings,due:false}),null);assert.equal(ownerWatch('iv',{...settings,files:iv.read(),now:ivNow,deadlineMinute:0}),null);
});
test('D9.3 independent owner-check runner delivers report and watchdog, isolates failed sends',async()=>{
 const calls=[];const delivery={deliver:async(event,commit)=>{calls.push({event,commit});if(event.report)throw Error('Synthetic send unavailable');return {status:'created'};}};const settings={database:'xp',store:xs,key,delivery,now:Date.parse('2026-12-23T14:00:00Z'),due:true,deadlineMinute:870};const results=await runOwnerCheck(settings);assert.ok(results.some(r=>r.eventId==='xp:published:4'&&r.status==='pending'));assert.ok(results.some(r=>r.eventId.includes(':incomplete:')&&r.status==='created'));assert.ok(calls.every(c=>c.commit===x));assert.ok(!JSON.stringify(results).includes('synthetic-test'));
 const unavailable=await runOwnerCheck({...settings,store:{head:()=>{throw Error('offline')}}});assert.equal(unavailable[0].eventId,'xp:monitor-unavailable:2026-12-23');assert.equal(unavailable[0].status,'created');
});
test('stop at final gate preserves latest valid XP package',()=>{
 const files=xs.read();const paused=xp.plan({files,key,request:{kind:'pause'},now,activationApproved:true,globalStop:false});let calls=0;assert.throws(()=>xs.commit(x,paused.files,{...opts,gate:()=>++calls===1}));assert.equal(head('xp-data'),x);assert.equal(xp.verify(xs.read(),key).manifest.version,4);
});
test('competing valid successor is not overwritten',()=>{
 const paused=xp.plan({files:xs.read(),key,request:{kind:'pause'},now,activationApproved:true,globalStop:false});let calls=0,other;assert.throws(()=>xs.commit(x,paused.files,{...opts,gate:()=>{if(++calls===2){other=git(dir,'commit-tree',git(dir,'rev-parse',x+'^{tree}'),'-p',x,'-m','Concurrent valid successor');git(dir,'push','origin',`${other}:refs/heads/xp-data`);}return true;}}));assert.equal(head('xp-data'),other);
});
test('main, Rocket and unrelated files entirely unchanged',()=>{
 assert.equal(head('main'),start);assert.equal(head('rocket-data'),start);assert.equal(head('pokemon-data'),i);for(const b of ['pokemon-data','xp-data'])assert.equal(git(repo,'show',`${b}:keep.txt`),'unrelated');assert.equal(git(repo,'show','xp-data:'+IV_LEGACY),live.toString().trim());assert.equal(git(repo,'show','pokemon-data:'+xp.LEGACY),BASE_RAW.trim());
});

test('D9.4 Brussels local slots work in winter and summer',()=>{
 assert.equal(localClock(Date.parse('2026-12-24T04:17:00Z')).minute,PLANNING.iv.minute);assert.equal(localClock(Date.parse('2027-07-24T03:17:00Z')).minute,PLANNING.iv.minute);assert.equal(localClock(Date.parse('2026-12-24T10:37:00Z')).minute,PLANNING.xp.minute);assert.equal(localClock(Date.parse('2027-07-24T09:37:00Z')).minute,PLANNING.xp.minute);
});
test('D9.4 IV reserve, retry, missed trigger, fourth failure notice and no fifth source call',async()=>{
 const at=Date.parse('2027-01-11T04:17:00Z');let reads=0;const run=async(kind,t,extra={})=>{ivNow=t;return runMaintenanceCycle('iv',{store:iv,key,request:{kind,...extra},now:t,clock:()=>ivNow,activationApproved:true,readReviewArgs:async()=>{reads++;throw new SourceUnavailable('synthetic unavailable');}},{readGate:()=>true});};
 await run('enable',at-60000,{enableApproved:true});assert.equal((await run('daily',at-60000)).status,'not-due');assert.equal(reads,0);
 for(const minutes of [0,30,90,120]){assert.equal((await run('daily',at+minutes*60000)).status,'temporary-failure');if(minutes===0)assert.equal((await run('daily',at+60000)).status,'not-due');}
 assert.equal(reads,4);assert.equal((await run('daily',at+180*60000)).status,'not-due');assert.equal(reads,4);const v=verifyPausedPackage(iv.read(),key,{now:ivNow});assert.equal(v.record.daily.attempts,4);assert.equal(v.record.daily.complete,true);assert.equal(v.record.revision,5);assert.equal(ownerEvents('iv',iv.read(),key,{now:ivNow}).filter(e=>e.eventId==='iv:failure:2027-01-11').length,1);
});
test('D9.4 IV interruption counts, evidence conflict is terminal, manual pause suppresses later checks',async()=>{
 let t=Date.parse('2027-01-12T04:17:00Z');ivNow=t;const {prepareIVRuntime}=await import('../i19-source/rev5-paused-package.mjs');const current=iv.head(),reserved=prepareIVRuntime({files:iv.read(current),key,request:{kind:'begin-daily'},now:t,activationApproved:true});iv.commit(current,reserved.files,opts);let reads=0;
 const run=async(kind,t)=>{ivNow=t;return runMaintenanceCycle('iv',{store:iv,key,request:{kind},now:t,clock:()=>ivNow,activationApproved:true,readReviewArgs:async()=>{reads++;throw Error('synthetic source conflict');}},{readGate:()=>true});};
 assert.equal((await run('daily',t+60000)).status,'not-due');assert.equal((await run('daily',t+30*60000)).status,'blocked');assert.equal((await run('daily',t+60*60000)).status,'not-due');assert.equal(reads,1);const v=verifyPausedPackage(iv.read(),key,{now:ivNow});assert.equal(v.record.daily.attempts,2);assert.equal(v.record.daily.complete,true);assert.ok(ownerEvents('iv',iv.read(),key,{now:ivNow}).some(e=>e.kind==='blocked'));await run('pause',t+61*60000);assert.equal((await run('daily',t+90*60000)).status,'paused');assert.equal(reads,1);
});
test('D9.4 XP native gate and verified publication dispatch independently; failed dispatch leaves data committed',async()=>{
 const t=Date.parse('2026-12-24T10:37:00Z'),files=xs.read(),current=xp.verify(files,key).database,id='action:Elite raid';const observed={id,value:{...values(current)[id],unconfirmed:false},conditions:conditions(id),source:'https://pokemongo.com/news/synthetic-test',lineage:'official-test',note:'Synthetic test only, not a real observation.',rights:'reviewed',reviewedAt:new Date(t).toISOString(),effectiveAt:new Date(t-60000).toISOString()};const raw=Buffer.from(JSON.stringify({schema:1,synthetic:true,checkedAt:new Date(t).toISOString(),observations:[observed]}));let reads=0,signals=0;
 const run=(time)=>runMaintenanceCycle('xp',{store:xs,key,request:{kind:'daily'},now:time,clock:()=>time,activationApproved:true,readRegistry:async()=>{reads++;return raw;},trustedSha256:sha256(raw)},{readGate:()=>true,notifyTimeline:async(db)=>{assert.equal(db,'xp');signals++;throw Error('synthetic dispatch outage');}});
 assert.equal((await run(t-60000)).status,'not-due');assert.equal(reads,0);const result=await run(t);assert.equal(result.published,true);assert.equal(result.timelinePending,true);assert.equal(signals,1);assert.equal(xp.verify(xs.read(),key).manifest.version,5);assert.equal((await run(t+30*60000)).status,'not-due');assert.equal(signals,1);assert.equal(reads,1);
});
test('D9.4 dispatch includes only database identity and never private report data',async()=>{let calls=0;await dispatchTimeline('iv','synthetic-token',{request:async(url,options)=>{calls++;assert.ok(url.endsWith('/dispatches'));assert.deepEqual(JSON.parse(options.body),{event_type:'database-published',client_payload:{database:'iv'}});return {ok:true};}});assert.equal(calls,1);});
