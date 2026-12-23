import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {LEGACY as IV_LEGACY,sha256,gitBlob,semantic} from '../iv-maintenance/core.mjs';
import {buildDatabase} from '../update-pokemon-data.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {rev5ReviewFixture,formFingerprint} from './announced-availability.mjs';
import {preparePausedRev5,verifyPausedPackage,previewManualIV,prepareManualIV,manualIVConditions,prepareContentUpdate,prepareMetadataUpdate,previewSemanticRecovery} from './rev5-paused-package.mjs';
import {TEST_REF,pausedLocalStore} from './rev5-paused-local-store.mjs';
import {openIntake,canonical} from './registry.mjs';
import {canonicalManual,retainLocks} from './manual-protection.mjs';
import * as XP from '../xp-maintenance/core.mjs';
import {BASE_RAW,LEGACY1_RAW,values,baseline} from '../xp-maintenance/contract.mjs';
import {reviewedPolicy,candidate as xpCandidate,conditions} from '../xp-maintenance/evidence.mjs';
import {runReviewedXPCycle} from '../xp-maintenance/cycle.mjs';
import {STAGING_REF,stagingGitStore} from '../xp-maintenance/staging-git-store.mjs';

const paths=process.env.IV_MIGRATION_PATHS?JSON.parse(process.env.IV_MIGRATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/old-gm.json','rev5-review/new-gm.json','rev5-review/old-pokemon.js','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const bytes=paths.map(p=>readFileSync(p)),[old,live,,newGM,,newCPM,license]=bytes;
const t=Date.parse('2026-12-23T09:00:00.000Z'),time=new Date(t).toISOString(),expiry=new Date(t+3600000).toISOString(),key=Buffer.alloc(32,21),xkey=Buffer.alloc(32,22);
const enc=o=>Buffer.from(JSON.stringify(o)),approval=p=>{const approvalBytes=Buffer.from(canonicalManual(p));return {approvalBytes,trustedApprovalSha256:sha256(approvalBytes)}};
const reason='Synthetic manually reviewed correction test only';
const initial=enc(rev5ReviewFixture(old,live)),files=preparePausedRev5({bytes,registryBytes:initial,trustedSha256:sha256(initial),key,clock:()=>t,isolated:true}),v=verifyPausedPackage(files,key,{now:t});
const ivRow=(raw,id)=>{const db=JSON.parse(raw);if(id.startsWith('mega:'))return db.megaForms.find(f=>'mega:'+f.id===id);const g=db.data.groups.find(g=>g.forms.some(f=>'form:'+f.id===id));return {...g.forms.find(f=>'form:'+f.id===id),dex:g.dex};};
const id='form:bulbasaur',before=ivRow(v.raw,id),fixed={...before,stats:[before.stats[0]+1,...before.stats.slice(1)]};
const root=mkdtempSync(join(tmpdir(),'i19-manual-test-'));after(()=>rmSync(root,{recursive:true,force:true}));
function git(dir,...args){return execFileSync('git',['-C',dir,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
function init(dir){mkdirSync(dir,{recursive:true});git(dir,'init','-q');git(dir,'config','user.name','I19 Test');git(dir,'config','user.email','i19-test@example.invalid');}
function intakeFor(items,{at=t,clock=()=>at}={}){
 const time=new Date(at).toISOString();
 const sources=[],observations=[],artifacts=new Map(),origins={official:['pokemon-go','https://pokemongo.com/news/i19-synthetic-manual-test'],leek:['leekduck','https://leekduck.com/events/i19-synthetic-manual-test'],serebii:['serebii','https://www.serebii.net/pokemongo/i19-synthetic-manual-test.shtml']};
 for(const [i,item] of items.entries()){
  const [organization,url]=origins[item.source??'official'],sourceId='s'+i,artifact=enc({synthetic:true,id:item.id,value:item.value,organization}),artifactSha256=sha256(artifact);artifacts.set(artifactSha256,artifact);
  const rights=item.rights??'reviewed';
  sources.push({id:sourceId,organization,lineage:item.lineage??organization,role:'iv-primary',enabled:rights==='reviewed',rights,thirdPartyCleared:rights==='reviewed',attribution:'Synthetic test only',scopes:['retrieve','redistribute','offline','history'],urls:[url],reviewedAt:time,expiresAt:expiry});
  observations.push({sourceId,url,subject:item.id,conditions:item.conditions??manualIVConditions(item.id),value:item.value,artifactSha256,observedAt:time,effectiveAt:item.effectiveAt??time,reviewedAt:time});
 }
 const rb=Buffer.from(canonical({schema:1,mode:'synthetic',epoch:1,reviewedAt:time,expiresAt:expiry,sources})),eb=Buffer.from(canonical({schema:1,mode:'synthetic',epoch:1,checkedAt:time,observations}));
 let current={epoch:1,registrySha256:sha256(rb),evidenceSha256:sha256(eb)};
 const intake=openIntake({registryBytes:rb,evidenceBytes:eb,readTrust:()=>current,minimumEpoch:1,clock});
 return {intake,artifacts,revoke:()=>{current={...current,epoch:2}}};
}
function ivManual(input=intakeFor([{id,value:fixed}]),overrides={}){
 const base={files,key,expectedReceipt:v.receipt,ids:[id],intake:input.intake,artifacts:input.artifacts,reason,preparedAt:t,clock:()=>t,isolated:true,...overrides};
 const preview=previewManualIV(base);return {base,preview,prepared:prepareManualIV({...base,...approval(preview)})};
}
const manual=ivManual(),m=verifyPausedPackage(manual.prepared.files,key,{now:t});
test('IV manual correction without PvPoke change recalculates ranks and preserves upstream provenance',()=>{assert.equal(m.manifest.version,6);assert.equal(manual.prepared.rankChecks,3);assert.deepEqual(ivRow(m.raw,id),fixed);assert.deepEqual(JSON.parse(m.raw).data.source,JSON.parse(v.raw).data.source);assert.equal(m.manifest.contentHistory.at(-1).origin,'manual');assert.deepEqual(m.manualLocks.get(id),fixed);assert.equal(m.record.enabled,false);});
test('IV exact independent manual evidence and approval saved in authenticated history',()=>{const p=m.manifest.contentHistory.at(-1).manualProof;assert.equal(p.approval.edits[0].before.stats[0],before.stats[0]);assert.equal(p.approval.edits[0].after.stats[0],fixed.stats[0]);assert.equal(p.approval.sourceProof.support[0].observations[0].organization,'pokemon-go');assert.equal(p.approvalSha256,sha256(canonicalManual(p.approval)));assert.equal(manual.prepared.files[v.manifest.file],v.raw);});
test('untrusted approval, stale manual timestamp and raw fake intake rejected',()=>{assert.throws(()=>prepareManualIV({...manual.base,...approval(manual.preview),trustedApprovalSha256:'0'.repeat(64)}),/Untrusted manual approval/);assert.throws(()=>prepareManualIV({...manual.base,...approval({...manual.preview,reason:'Wrong manual approval test'})}),/does not bind exact proposal/);assert.throws(()=>previewManualIV({...manual.base,preparedAt:t-16*60000}),/Invalid or stale manual review/);assert.throws(()=>previewManualIV({...manual.base,intake:{...manual.base.intake}}),/Reviewed isolated/);});
test('one nonofficial source or conflicting applicable evidence cannot authorize manual IV',()=>{assert.throws(()=>ivManual(intakeFor([{id,value:fixed,source:'leek'}])),/Manual IV source evidence refused/);assert.throws(()=>ivManual(intakeFor([{id,value:fixed},{id,value:before,source:'serebii',rights:'pending'}])),/Manual IV source evidence refused/);});
test('two independent reviewed source lineages can verify manual IV value',()=>{const a=ivManual(intakeFor([{id,value:fixed,source:'leek'},{id,value:fixed,source:'serebii'}]));assert.equal(a.preview.sourceProof.support[0].observations.length,2);});
test('missing source artifact or incompatible mapping/identity rejected',()=>{const a=intakeFor([{id,value:fixed}]);a.artifacts.clear();assert.throws(()=>ivManual(a),/artifact mismatch/);assert.throws(()=>ivManual(intakeFor([{id,value:{...fixed,dex:999}}])),/Unsupported manual IV correction/);assert.throws(()=>ivManual(intakeFor([{id,value:{...fixed,stats:[999,...before.stats.slice(1)]}}])),/outside safe IV/);});
test('tracked announcement cannot have its evidence silently rebound by manual edit',()=>{const f=ivRow(v.raw,'mega:froslass_mega');assert.throws(()=>ivManual(intakeFor([{id:'mega:froslass_mega',value:{...f,types:['ice']}}]),{ids:['mega:froslass_mega']}),/tracked availability needs separate review/);});
const upstream=join(root,'upstream');init(upstream);mkdirSync(join(upstream,'src/data'),{recursive:true});mkdirSync(join(upstream,'src/js/pokemon'),{recursive:true});writeFileSync(join(upstream,'src/js/pokemon/Pokemon.js'),newCPM);writeFileSync(join(upstream,'LICENSE'),license);
function sourceSnapshot({matches=false,other=true,atk=null}={}){
 const g=JSON.parse(newGM);g.timestamp='2026-12-23 01:55:00';if(matches||atk!==null)g.pokemon.find(p=>p.speciesId==='bulbasaur').baseStats.atk=atk??fixed.stats[0];if(other)g.pokemon.find(p=>p.speciesId==='ivysaur').baseStats.atk++;
 writeFileSync(join(upstream,'src/data/gamemaster.min.json'),enc(g));git(upstream,'add','.');git(upstream,'commit','-qm','Synthetic source test','--allow-empty');return pinnedSource(upstream,git(upstream,'rev-parse','HEAD'),t);
}
function autoIV(current,source){
 const oldDb=JSON.parse(current.raw),binding={commit:source.commit,gameMasterBlob:source.gameMasterBlob,cpmsBlob:source.cpmsBlob};
 const records=structuredClone(current.metadata.entries),newDb=buildDatabase(oldDb,JSON.parse(source.gm),source.cpms.toString(),binding,{announcedIds:records.filter(r=>r.status==='announced').map(r=>r.id)}),raw=semantic(newDb)===semantic(oldDb)?Buffer.from(current.raw):enc(newDb);
 const reg={schema:1,priorBlob:gitBlob(current.raw),candidateBlob:gitBlob(raw),region:'BE',source:binding,records},rb=enc(reg),eb=enc({schema:1,primary:{repository:'https://github.com/pvpoke/pvpoke.git',rights:'reviewed',reviewedAt:time},releases:[],cpms:[]});
 return {snapshot:source,registryBytes:rb,trustedSha256:sha256(rb),evidenceBytes:eb,trustedEvidenceSha256:sha256(eb)};
}
const auto=(source,prior=m,priorFiles=manual.prepared.files,extra=null,at=t,metadata=false)=>(metadata?prepareMetadataUpdate:prepareContentUpdate)({files:priorFiles,key,expectedReceipt:prior.receipt,reviewArgs:{...autoIV(prior,source),...(extra?{manualResolution:extra}:{})},clock:()=>at,isolated:true});
const later=t+60000,newIV={...fixed,stats:[fixed.stats[0]+1,...fixed.stats.slice(1)]};
test('automatic IV source cannot silently revert protected value, exact conflict returned',()=>{assert.throws(()=>auto(sourceSnapshot()),e=>e.message.includes('Manual correction conflict')&&e.conflicts[0].id===id&&e.conflicts[0].protected.stats[0]===fixed.stats[0]);});
const matching=auto(sourceSnapshot({matches:true})),a=verifyPausedPackage(matching.files,key,{now:t});
test('IV matching projection without independent confirmation allows unrelated update but retains correction',()=>{assert.equal(a.manifest.version,7);assert.equal(a.manifest.contentHistory.at(-1).origin,'automatic');assert.deepEqual(a.manualLocks.get(id),fixed);assert.equal(a.manifest.contentHistory.at(-1).report.forms[0].id,'form:ivysaur');assert.throws(()=>auto(sourceSnapshot(),a,matching.files),/Manual correction conflict/);});
test('IV matching independently reviewed automatic evidence releases protection without a DB revision',()=>{
 const r=auto(sourceSnapshot({matches:true,other:false}),m,manual.prepared.files,intakeFor([{id,value:fixed}]),t,true),q=verifyPausedPackage(r.files,key,{now:t});
 assert.equal(q.manifest.version,6);assert.equal(q.raw,m.raw);assert.equal(q.manualLocks.has(id),false);assert.equal(q.manifest.availabilityHistory.at(-1).kind,'confirmation');assert.equal(r.manualResolutions[0].kind,'confirmed');
 assert.equal(q.manifest.contentHistory.at(-1).manualProof.approvalSha256,m.manifest.contentHistory.at(-1).manualProof.approvalSha256);
});
test('IV matching review with unrelated content resolves protection atomically',()=>{
 const r=auto(sourceSnapshot({matches:true}),m,manual.prepared.files,intakeFor([{id,value:fixed}])),q=verifyPausedPackage(r.files,key,{now:t});
 assert.equal(q.manifest.version,7);assert(!q.manualLocks.has(id));assert.equal(r.manualResolutions[0].kind,'confirmed');
});
test('IV independently verified newer automatic value supersedes manual correction',()=>{
 const r=auto(sourceSnapshot({atk:newIV.stats[0]}),m,manual.prepared.files,intakeFor([{id,value:newIV}],{at:later}),later),q=verifyPausedPackage(r.files,key,{now:later});
 assert.equal(q.manifest.version,7);assert.deepEqual(ivRow(q.raw,id),newIV);assert(!q.manualLocks.has(id));assert.equal(r.manualResolutions[0].kind,'superseded');
 assert.equal(q.manifest.contentHistory[1].origin,'manual');assert.equal(q.manifest.contentHistory[2].origin,'automatic');
});
test('IV stale, same-effective conflicting or insufficient evidence cannot supersede correction',()=>{
 for(const evidence of [intakeFor([{id,value:newIV,effectiveAt:new Date(t-60000).toISOString()}],{at:later}),intakeFor([{id,value:newIV,effectiveAt:time}],{at:later}),intakeFor([{id,value:newIV,source:'leek'}],{at:later})])
  assert.throws(()=>auto(sourceSnapshot({atk:newIV.stats[0]}),m,manual.prepared.files,evidence,later),/Manual correction conflict/);
});
test('whole-row manual protection rejects silent removal',()=>assert.throws(()=>retainLocks(m.manualLocks,{}),/Manual correction conflict/));
const rocketDir=process.env.IV_CONTENT_ROCKET_DIR??'rocket-rev1-current',rocketRaw=readFileSync(join(rocketDir,'manifest.json')),manifest=JSON.parse(rocketRaw),payload=readFileSync(join(rocketDir,manifest.file));assert.equal(gitBlob(rocketRaw),'920ae1e647bd687d691d2104a0b3ebf0e31a7565');assert.equal(gitBlob(payload),'7cd0d6cbd8abb96a2b248d3b89aa1d3dff0ac3ed');
test('IV recovery does not erase a protected manual value',()=>assert.throws(()=>previewSemanticRecovery({files:manual.prepared.files,key,expectedReceipt:m.receipt,revision:5,readRocket:()=>({manifest,payload:payload.toString()}),clock:()=>t,isolated:true}),/Manual correction conflict/));
test('a fresh explicit IV manual replacement updates rather than bypasses lock',()=>{const replacement={...fixed,stats:[fixed.stats[0]+1,...fixed.stats.slice(1)]},inputs=intakeFor([{id,value:replacement}]);const x=ivManual(inputs,{files:matching.files,expectedReceipt:a.receipt});const q=verifyPausedPackage(x.prepared.files,key,{now:t});assert.equal(q.manifest.version,8);assert.deepEqual(q.manualLocks.get(id),replacement);assert.throws(()=>prepareManualIV({...x.base,...approval(manual.preview)}),/does not bind exact proposal/);});
const ivStoreDir=join(root,'ivstore');init(ivStoreDir);writeFileSync(join(ivStoreDir,IV_LEGACY),live);git(ivStoreDir,'add',IV_LEGACY);git(ivStoreDir,'commit','-qm','Legacy IV');git(ivStoreDir,'branch',TEST_REF.replace('refs/heads/',''));const store=pausedLocalStore(ivStoreDir,key,{clock:()=>t}),h5=store.commit(store.head(),files,{isolated:true,gate:()=>true});
test('IV source trust revoked after plan at final gate cannot write; fresh approved plan commits',()=>{const input=intakeFor([{id,value:fixed}]),x=ivManual(input);assert.throws(()=>store.commit(h5,x.prepared.files,{isolated:true,gate:()=>{input.revoke();return true;}}),/write fence refused/);assert.equal(store.head(),h5);const h6=store.commit(h5,manual.prepared.files,{isolated:true,gate:()=>true});assert.equal(git(ivStoreDir,'rev-parse',h6+'^'),h5);assert.deepEqual(verifyPausedPackage(store.read(),key,{now:t}).manualLocks.get(id),fixed);});

test('IV automatic confirmation final fence rejects revoked source, then commits unchanged content',()=>{
 const h=store.head(),prior=verifyPausedPackage(store.read(),key,{now:t}),input=intakeFor([{id,value:fixed}]),source=sourceSnapshot({matches:true,other:false});
 const r=auto(source,prior,store.read(),input,t,true);
 assert.throws(()=>store.commit(h,r.files,{isolated:true,gate:()=>{input.revoke();return true;}}),/write fence refused/);assert.equal(store.head(),h);
 const good=auto(source,prior,store.read(),intakeFor([{id,value:fixed}]),t,true),next=store.commit(h,good.files,{isolated:true,gate:()=>true}),q=verifyPausedPackage(store.read(next),key,{now:t});
 assert.equal(q.manifest.version,prior.manifest.version);assert.equal(q.raw,prior.raw);assert(!q.manualLocks.has(id));
});

const xf=XP.migrate(BASE_RAW,LEGACY1_RAW,xkey,{activationApproved:true}),x3=XP.verify(xf,xkey);
const xid='action:5-star Max Battle',other='action:1-star raid',xBefore=values(x3.database)[xid],xFixed={...xBefore,xp:xBefore.xp+1000,unconfirmed:false};
function xpRegistry(items,at=t){const time=new Date(at).toISOString();return enc({schema:1,synthetic:true,checkedAt:time,observations:items.map(([id,value,effectiveAt=time,rights='reviewed'])=>({id,value,conditions:conditions(id),source:'https://pokemongo.com/news/i19-synthetic-manual-test',lineage:'synthetic-test',note:'Synthetic reviewed manual source; not a factual game value.',rights,effectiveAt,reviewedAt:time}))});}
function xpSource(current,items,at=t){const rb=xpRegistry(items,at),r=xpCandidate(current.database,reviewedPolicy(rb,{trustedSha256:sha256(rb),clock:()=>at}),{quarantine:current.record.quarantine});return {rb,r};}
const xpInput=xpSource(x3,[[xid,xFixed]]);
function xpManual(currentFiles,source,overrides={}){
 const proposal=XP.previewManualXP({files:currentFiles,key:xkey,sourceResult:source.r,reason,preparedAt:t,now:t,isolated:true}),request={kind:'manual-edit',isolated:true,reason,preparedAt:t,...approval(proposal)};
 return {proposal,request,result:XP.plan({files:currentFiles,key:xkey,sourceResult:source.r,request,now:t,activationApproved:true,globalStop:false,...overrides})};
}
const xm=xpManual(xf,xpInput),x4files={...xf,...xm.result.files},x4=XP.verify(x4files,xkey);
test('manual XP correction is independently approved, stores exact proof and works with auto paused',()=>{assert.equal(xm.result.published,true);assert.equal(x4.record.revision,4);assert.equal(x4.record.enabled,false);assert.equal(x4.manifest.provenance.origin,'manual');assert.deepEqual(x4.manualLocks.get(xid),xFixed);assert.equal(x4files[XP.LEGACY1],LEGACY1_RAW);assert.equal(JSON.parse(x4files[x4.manifest.report]).rows[0].new.xp,xFixed.xp);});
test('XP manual approval wrong digest, missing evidence or global stop blocks',()=>{assert.throws(()=>XP.plan({files:xf,key:xkey,sourceResult:xpInput.r,request:{...xm.request,trustedApprovalSha256:'0'.repeat(64)},now:t,activationApproved:true,globalStop:false}),/Untrusted manual approval/);assert.throws(()=>XP.plan({files:xf,key:xkey,sourceResult:xpInput.r,request:xm.request,now:t,activationApproved:true,globalStop:true}),/Publication stopped/);assert.throws(()=>XP.previewManualXP({files:xf,key:xkey,sourceResult:{...xpInput.r},reason,preparedAt:t,now:t,isolated:true}),/Reviewed isolated/);});
test('new XP reward key holds for client schema compatibility instead of silently publishing',()=>{assert.throws(()=>xpSource(x3,[['action:Synthetic new raid type',{xp:1000,egg:true,unconfirmed:false}]]),/Unsupported XP identifier/);});
test('manual XP coupled reward group stays subject to independent complete evidence',()=>{const x=xpSource(x3,[['action:New Pokédex entry (bonus)',{...values(x3.database)['action:New Pokédex entry (bonus)'],xp:1100}]]);assert.throws(()=>XP.previewManualXP({files:xf,key:xkey,sourceResult:x.r,reason,preparedAt:t,now:t,isolated:true}),/Reviewed isolated/);});
const enabled=XP.plan({files:x4files,key:xkey,request:{kind:'enable',enableApproved:true},now:t,activationApproved:true,globalStop:false}),xEnabled={...x4files,...enabled.files},xE=XP.verify(xEnabled,xkey);
function autoXP(input,state=xEnabled,at=t){return XP.plan({files:state,key:xkey,sourceResult:input.r,request:{kind:'manual'},now:at,activationApproved:true,globalStop:false});}
const otherValue={...values(xE.database)[other],xp:values(xE.database)[other].xp+100};
test('XP automatic conflicting source blocks full transaction and reports exact protected/proposed values',()=>{const bad=xpSource(xE,[[xid,{...xFixed,xp:xFixed.xp+200}],[other,otherValue]]),r=autoXP(bad);assert.equal(r.status,'blocked');assert.equal(r.published,false);assert.equal(r.files[XP.LEGACY],undefined);assert.deepEqual(r.conflicts[0].protected,xFixed);assert.equal(r.conflicts[0].proposed.xp,xFixed.xp+200);assert.equal(r.record.revision,4);assert(r.record.notices.some(n=>n.kind==='blocked'));});
const xauto=autoXP(xpSource(xE,[[other,otherValue]])),x5files={...xEnabled,...xauto.files},x5=XP.verify(x5files,xkey);
test('XP unrelated automatic update cannot unlock unobserved correction',()=>{assert.equal(x5.record.revision,5);assert.deepEqual(x5.manualLocks.get(xid),xFixed);assert.equal(values(x5.database)[other].xp,otherValue.xp);const r=autoXP(xpSource(x5,[[xid,{...xFixed,xp:xFixed.xp+1}]]),x5files);assert.equal(r.status,'blocked');});
test('XP matching independently validated source releases correction with exact unchanged legacy bytes',()=>{
 const r=autoXP(xpSource(xE,[[xid,xFixed]])),q=XP.verify({...xEnabled,...r.files},xkey);
 assert.equal(r.status,'confirmed');assert.equal(r.published,false);assert.equal(q.raw,xE.raw);assert.equal(q.record.revision,4);assert(!q.manualLocks.has(xid));assert.equal(r.manualResolutions[0].kind,'confirmed');
 const again=autoXP(xpSource(q,[[xid,xFixed]]),{...xEnabled,...r.files});assert.equal(again.status,'unchanged');
});
test('XP matching source and unrelated content publish together with confirmation',()=>{
 const r=autoXP(xpSource(xE,[[xid,xFixed],[other,otherValue]])),q=XP.verify({...xEnabled,...r.files},xkey);
 assert.equal(q.record.revision,5);assert(!q.manualLocks.has(xid));assert.equal(r.manualResolutions[0].kind,'confirmed');assert.deepEqual(values(q.database)[xid],xFixed);
});
test('XP newer verified automatic source supersedes correction and records exact history',()=>{
 const newer={...xFixed,xp:xFixed.xp+100},r=autoXP(xpSource(xE,[[xid,newer]],later),xEnabled,later),q=XP.verify({...xEnabled,...r.files},xkey);
 assert.equal(q.record.revision,5);assert(!q.manualLocks.has(xid));assert.equal(r.manualResolutions[0].kind,'superseded');assert.deepEqual(values(q.database)[xid],newer);
 assert.equal(q.manifest.provenance.manualResolutions[0].kind,'superseded');
});
test('XP outdated, equal-effective conflicting or insufficient observations hold correction',()=>{
 const newer={...xFixed,xp:xFixed.xp+100};
 for(const item of [[xid,newer,new Date(t-60000).toISOString()],[xid,newer,time],[xid,newer,new Date(later).toISOString(),'unverified']]){
  const r=autoXP(xpSource(xE,[item],later),xEnabled,later);assert.equal(r.status,'blocked');assert.equal(r.published,false);
 }
});
test('XP semantic recovery cannot silently restore old unconfirmed protected reward',()=>{const p=XP.previewRecovery({files:x5files,key:xkey,revision:3,now:t});assert.throws(()=>XP.plan({files:x5files,key:xkey,request:{kind:'recover',revision:3,recoveryApproved:true,approval:p.approval},now:t,activationApproved:true,globalStop:false}),/Manual correction conflict/);});
test('XP explicit replacement requires new approval and updates protected reward',()=>{const replacement={...xFixed,xp:xFixed.xp+50},s=xpSource(x5,[[xid,replacement]]),r=xpManual(x5files,s),verify=XP.verify({...x5files,...r.result.files},xkey);assert.deepEqual(verify.manualLocks.get(xid),replacement);assert.throws(()=>XP.plan({files:x5files,key:xkey,request:xm.request,sourceResult:s.r,now:t,activationApproved:true,globalStop:false}),/does not bind exact proposal/);});
const bare=join(root,'xp-bare'),repo=join(root,'xp-repo');mkdirSync(bare);git(bare,'init','--bare','-q');init(repo);writeFileSync(join(repo,XP.LEGACY),BASE_RAW);writeFileSync(join(repo,XP.LEGACY1),LEGACY1_RAW);git(repo,'add','.');git(repo,'commit','-qm','Exact XP baseline');git(repo,'push',bare,'HEAD:'+STAGING_REF);
const xs=stagingGitStore(repo,xkey,{url:bare,localTest:true}),xh3=xs.commit(xs.head(),xf,{activationApproved:true,gate:()=>true});
const gate={commit:'a'.repeat(40),gate:{schema:1,sequence:1,globalOpen:true,permitted:{iv:false,xp:true,rocket:false}}};
test('XP manual cycle local Git gate rejects revocation, then exact atomic correction persists',async()=>{
 let reads=0;const args={store:xs,key:xkey,request:xm.request,now:t,clock:()=>t,activationApproved:true,readRegistry:async()=>xpInput.rb,trustedSha256:sha256(xpInput.rb)};
 await assert.rejects(runReviewedXPCycle(args,{readSnapshot:()=>++reads===1?gate:{...gate,commit:'b'.repeat(40)}}),/lease or stop rejected/);assert.equal(xs.head(),xh3);
 // Source is still fresh, but the earlier manual approval expires at the final fence.
 const preparedAt=t-899999,expiring={...xm.request,preparedAt,...approval(XP.previewManualXP({files:xf,key:xkey,sourceResult:xpInput.r,reason,preparedAt,now:t,isolated:true}))};
 let at=t,gateReads=0;await assert.rejects(runReviewedXPCycle({...args,request:expiring,clock:()=>at},{readSnapshot:()=>{if(++gateReads===2)at=t+2;return gate;}}),/lease or stop rejected/);assert.equal(xs.head(),xh3);
 // Changing both caller-owned approval bytes and its digest cannot rebind the approved write.
 const mutable={...xm.request,approvalBytes:Buffer.from(xm.request.approvalBytes)};gateReads=0;
 await assert.rejects(runReviewedXPCycle({...args,request:mutable},{readSnapshot:()=>{if(++gateReads===2){mutable.approvalBytes[0]^=1;mutable.trustedApprovalSha256=sha256(mutable.approvalBytes);}return gate;}}),/lease or stop rejected/);assert.equal(xs.head(),xh3);
 const r=await runReviewedXPCycle(args,{readSnapshot:()=>gate});assert.equal(r.published,true);const q=XP.verify(xs.read(),xkey);assert.equal(q.record.revision,4);assert.deepEqual(q.manualLocks.get(xid),xFixed);assert.equal(q.record.enabled,false);
});

test('XP automatic confirmation final fence rejects stale evidence and then commits exact state-only proof',async()=>{
 const opts={store:xs,key:xkey,now:t,clock:()=>t,activationApproved:true};
 await runReviewedXPCycle({...opts,request:{kind:'enable',enableApproved:true}},{readSnapshot:()=>gate});
 const h=xs.head(),p=XP.verify(xs.read(),xkey),rb=xpRegistry([[xid,xFixed]]),args={...opts,request:{kind:'manual'},readRegistry:async()=>rb,trustedSha256:sha256(rb)};
 let at=t,reads=0;
 await assert.rejects(runReviewedXPCycle({...args,clock:()=>at},{readSnapshot:()=>{if(++reads===2)at=t+900001;return gate;}}),/lease or stop rejected/);
 assert.equal(xs.head(),h);assert(XP.verify(xs.read(),xkey).manualLocks.has(xid));
 const r=await runReviewedXPCycle(args,{readSnapshot:()=>gate}),q=XP.verify(xs.read(),xkey);assert.equal(r.status,'confirmed');assert.equal(r.published,false);assert.equal(q.raw,p.raw);assert(!q.manualLocks.has(xid));
 const truncated={...q.record,manualResolutions:[]};assert.throws(()=>xs.commit(xs.head(),{[XP.STATE]:XP.seal(truncated,xkey)},{activationApproved:true,gate:()=>true}),/resolution history changed/);
});
