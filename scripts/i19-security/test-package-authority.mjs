import {test,after} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {execFileSync} from 'node:child_process';
import {isolatedRocketFixture} from './package-rocket-fixture.mjs';
import {createLocalPackageAuthority} from './package-authority.mjs';
import {rev5ReviewFixture,formFingerprint} from '../i19-source/announced-availability.mjs';
import {verifyPausedPackage,previewManualIV,manualIVConditions} from '../i19-source/rev5-paused-package.mjs';
import {openIntake,canonical} from '../i19-source/registry.mjs';import {canonicalManual} from '../i19-source/manual-protection.mjs';
import {buildDatabase} from '../update-pokemon-data.mjs';import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {sha256,gitBlob,semantic,LEGACY as IV_LEGACY} from '../iv-maintenance/core.mjs';
import * as XP from '../xp-maintenance/core.mjs';import {values,BASE_RAW,LEGACY1_RAW} from '../xp-maintenance/contract.mjs';
import {reviewedPolicy,candidate as xpCandidate,conditions} from '../xp-maintenance/evidence.mjs';
const paths=process.env.IV_MIGRATION_PATHS?JSON.parse(process.env.IV_MIGRATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/old-gm.json','rev5-review/new-gm.json','rev5-review/old-pokemon.js','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const bytes=paths.map(p=>readFileSync(p)),[old,live,,newGM,,newCPM,license]=bytes;
const t=Date.parse('2026-12-23T09:00:00.000Z');let now=t;const clock=()=>now,iso=()=>new Date(now).toISOString(),enc=o=>Buffer.from(JSON.stringify(o));
const keys={iv:Buffer.alloc(32,31),xp:Buffer.alloc(32,32),anchor:Buffer.alloc(32,33)};
const registryBytes=enc(rev5ReviewFixture(old,live)),ivBootstrap={bytes,registryBytes,trustedSha256:sha256(registryBytes)};
const a=createLocalPackageAuthority({ivBootstrap,keys,clock,isolated:true,exposeTestInternals:true,rocketAuthority:isolatedRocketFixture().rocketAuthority});
const {owner,credentials:c,testPaths:tp}=a,root=mkdtempSync(join(tmpdir(),'i19-authority-source-'));after(()=>{a.close();rmSync(root,{recursive:true,force:true});});
function git(dir,...args){return execFileSync('git',['-C',dir,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
git(root,'init','-q');git(root,'config','user.name','I19 Test');git(root,'config','user.email','test@example.invalid');mkdirSync(join(root,'src/data'),{recursive:true});mkdirSync(join(root,'src/js/pokemon'),{recursive:true});writeFileSync(join(root,'src/js/pokemon/Pokemon.js'),newCPM);writeFileSync(join(root,'LICENSE'),license);
const gm=JSON.parse(newGM),baseAtk=gm.pokemon.find(p=>p.speciesId==='bulbasaur').baseStats.atk;
function source(atk=baseAtk+1){const g=structuredClone(gm);g.timestamp='2026-12-23 01:55:00';g.pokemon.find(p=>p.speciesId==='bulbasaur').baseStats.atk=atk;writeFileSync(join(root,'src/data/gamemaster.min.json'),enc(g));git(root,'add','.');git(root,'commit','-qm','Synthetic source only','--allow-empty');return pinnedSource(root,git(root,'rev-parse','HEAD'),now);}
const state=db=>a.read(owner,db),readIV=()=>verifyPausedPackage(state('iv').files,keys.iv,{now}),readXP=()=>XP.verify(state('xp').files,keys.xp);
const bootI=state('iv'),bootX=state('xp'),bootG=a.snapshot().commit,anchorFile=db=>join(tp.anchorDir,db+'.json'),bootAnchor=readFileSync(anchorFile('iv'));
function change(kind,rest={}){return a.changeGate(owner,a.snapshot().commit,{kind,...rest});}
function trust(db,epoch,extra){return change('trust',{db,epoch,...extra});}
function open(...dbs){change('open');for(const db of dbs)change('permit',{db});}
function prepare(db,request,secret=c[db],expected=state(db).head,g=a.snapshot().commit){return a.prepare(secret,db,expected,g,request);}
function finish(db,p,secret=c[db],hooks={}){assert(p.ticket);return a.finish(secret,p.ticket,hooks);}
function ivArgs(s,prior=readIV(),promote=false){
 const b=JSON.parse(prior.raw),src={commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob},records=structuredClone(prior.metadata.entries);
 if(promote){const r=records[0];r.status='available';r.reviewedAt=iso();r.actualRelease={source:'https://pokemongo.com/news/i19-synthetic-availability',observedAt:'2027-01-09T14:00:00.000Z'};}
 const projected=buildDatabase(b,JSON.parse(s.gm),s.cpms.toString(),src,{announcedIds:records.filter(r=>r.status==='announced').map(r=>r.id)}),raw=semantic(projected)===semantic(b)?Buffer.from(prior.raw):enc(projected);
 for(const r of records)r.dataHash=formFingerprint(raw,r.id);
 const rb=enc({schema:1,priorBlob:gitBlob(prior.raw),candidateBlob:gitBlob(raw),region:'BE',source:src,records});
 const eb=enc({schema:1,primary:{repository:'https://github.com/pvpoke/pvpoke.git',rights:'reviewed',reviewedAt:iso()},releases:promote?[{...src,id:'mega:froslass_mega',region:'BE',source:records[0].actualRelease.source,effectiveAt:records[0].actualRelease.observedAt,reviewedAt:iso(),status:'released'}]:[],cpms:[]});
 return {snapshot:s,registryBytes:rb,evidenceBytes:eb};
}
const ivTrust=args=>({registrySha256:sha256(args.registryBytes),evidenceSha256:sha256(args.evidenceBytes)});
const xid='action:5-star Max Battle';
function xpBytes(value,id=xid){return enc({schema:1,synthetic:true,checkedAt:iso(),observations:[{id,value,conditions:conditions(id),source:'https://pokemongo.com/news/i19-synthetic-authority-test',lineage:'synthetic-authority',note:'Synthetic test value only, not a game claim.',rights:'reviewed',effectiveAt:iso(),reviewedAt:iso()}]});}
const xv={...values(readXP().database)[xid],xp:values(readXP().database)[xid].xp+50,unconfirmed:false};
const xrb=xpBytes(xv),args1=ivArgs(source());
test('initial authority closed, exact Rev5 and Rev3 independently authenticated',()=>{assert.equal(a.snapshot().gate.mode,'closed');assert.equal(bootI.descriptor.revision,5);assert.equal(bootX.descriptor.revision,3);assert.equal(bootI.files[IV_LEGACY],live.toString());assert.equal(bootX.files[XP.LEGACY],BASE_RAW);assert.equal(bootX.files[XP.LEGACY1],LEGACY1_RAW);assert.equal(bootI.descriptor.sequence,0);assert.equal(git(tp.repo,'remote'),'');assert.throws(()=>createLocalPackageAuthority({ivBootstrap,keys:{...keys,anchor:keys.iv},isolated:true}),/Distinct/);});
test('closed gate rejects both content and state operations',()=>{assert.throws(()=>prepare('iv',{kind:'auto-content',reviewArgs:args1}),/Closed/);assert.throws(()=>prepare('xp',{kind:'enable'},owner),/Closed/);});
test('only operator can install strictly monotonic independent trust and open without permissions',()=>{assert.throws(()=>a.changeGate(c.iv,a.snapshot().commit,{kind:'open'}),/Operator/);trust('iv',1,ivTrust(args1));trust('xp',1,{registrySha256:sha256(xrb)});assert.throws(()=>trust('iv',1,ivTrust(args1)),/monotonic/);change('open');assert.deepEqual(a.snapshot().gate.permitted,{iv:false,xp:false});assert.throws(()=>prepare('iv',{kind:'auto-content',reviewArgs:args1}),/Closed/);change('permit',{db:'iv'});change('permit',{db:'xp'});assert.throws(()=>trust('iv',2,ivTrust(args1)),/Closed/);});
test('role isolation, opaque writer identity, owner controls only, unsupported recovery rejected',()=>{for(const secret of [c.xp,c.legacy,c.reader,owner,'fake'])assert.throws(()=>prepare('iv',{kind:'auto-content',reviewArgs:args1},secret));assert.throws(()=>prepare('rocket',{kind:'auto-content'}));assert.throws(()=>prepare('xp',{kind:'enable'}),/unauthorized/);assert.throws(()=>prepare('xp',{kind:'recover'}),/Unsupported/);assert.throws(()=>a.read(c.iv,'xp'),/scope/);});
test('caller cannot choose source digests, forged snapshot or arbitrary writes',()=>{const bad=Buffer.from(args1.registryBytes);bad[0]^=1;assert.throws(()=>prepare('iv',{kind:'auto-content',reviewArgs:{...args1,registryBytes:bad,trustedSha256:sha256(bad)}}),/Untrusted/);assert.throws(()=>prepare('iv',{kind:'auto-content',reviewArgs:{...args1,snapshot:{...args1.snapshot}}}));assert.throws(()=>prepare('xp',{kind:'manual',registryBytes:Buffer.from('{}'),trustedSha256:sha256('{}')}),/Untrusted/);assert.throws(()=>prepare('iv',{kind:'write',files:{'index.html':'unsafe'}}),/Unsupported/);});
test('real local atomic ref transaction rejects stop between final check and write',()=>{const p=prepare('iv',{kind:'auto-content',reviewArgs:args1});assert.throws(()=>finish('iv',p,c.iv,{beforeRefTransactionTest:()=>change('stop')}),/atomic Git operation rejected/);assert.equal(state('iv').head,bootI.head);assert.equal(state('iv').floor,bootI.floor);assert.equal(state('xp').head,bootX.head);assert.throws(()=>finish('iv',p),/Forged/);open('iv','xp');});
test('stale prepared gate cannot revive after stop and resume; writer tickets one use',()=>{const p=prepare('iv',{kind:'auto-content',reviewArgs:args1});change('stop');open('iv','xp');assert.throws(()=>finish('iv',p),/stale gate/);assert.throws(()=>finish('iv',p),/Forged/);assert.equal(state('iv').head,bootI.head);});
test('IV source freshness fence rejects expired plan before actual write',()=>{const p=prepare('iv',{kind:'auto-content',reviewArgs:args1});now=t+900001;assert.throws(()=>finish('iv',p),/write fence refused/);assert.equal(state('iv').head,bootI.head);now=t;});
test('IV ordinary content revision and floor advance atomically; competing writer cannot overwrite',()=>{const p=prepare('iv',{kind:'auto-content',reviewArgs:args1}),q=prepare('iv',{kind:'auto-content',reviewArgs:args1});assert.throws(()=>a.finish(c.xp,p.ticket),/wrong actor/);const next=finish('iv',p),r=state('iv');assert.equal(r.descriptor.revision,6);assert.equal(r.descriptor.sequence,1);assert.equal(r.descriptor.head,next.head);assert.equal(r.descriptor.receipt,readIV().receipt);assert.equal(git(tp.repo,'rev-parse',r.floor+'^'),bootI.floor);assert.equal(r.files[readIV().manifest.contentHistory[0].file],live.toString());assert.throws(()=>finish('iv',q),/lease/);assert.equal(state('xp').head,bootX.head);});
test('XP owner enable is state-only with distinct floor increment; writer cannot activate',()=>{const p=prepare('xp',{kind:'enable'},owner);finish('xp',p,owner);assert.equal(state('xp').descriptor.revision,3);assert.equal(state('xp').descriptor.sequence,1);assert(readXP().record.enabled);assert.equal(readXP().raw,BASE_RAW);});
test('XP rejects expired reviewed source at final fence then valid automatic successor',()=>{const p=prepare('xp',{kind:'manual',registryBytes:xrb}),h=state('xp').head;now=t+900001;assert.throws(()=>finish('xp',p),/expired/);assert.equal(state('xp').head,h);now=t;const q=prepare('xp',{kind:'manual',registryBytes:xrb});finish('xp',q);assert.equal(state('xp').descriptor.revision,4);assert.deepEqual(values(readXP().database)[xid],xv);assert.equal(state('xp').files[XP.LEGACY1],LEGACY1_RAW);assert.equal(state('iv').descriptor.revision,6);});
test('XP explicit operator-approved manual correction, then newer automatic supersession via ordinary writer',()=>{
 const pre=readXP(),edited={...xv,xp:xv.xp+50},rb=xpBytes(edited),result=xpCandidate(pre.database,reviewedPolicy(rb,{trustedSha256:sha256(rb),clock}),{quarantine:pre.record.quarantine}),reason='Synthetic operator manual correction proof';
 const preview=XP.previewManualXP({files:state('xp').files,key:keys.xp,sourceResult:result,reason,preparedAt:now,now,isolated:true}),approvalBytes=Buffer.from(canonicalManual(preview));
 change('stop');trust('xp',2,{registrySha256:sha256(rb),approvalSha256:sha256(approvalBytes)});open('xp');
 const req={kind:'manual-edit',registryBytes:rb,reason,preparedAt:now,approvalBytes};assert.throws(()=>prepare('xp',req),/unauthorized/);assert.throws(()=>prepare('xp',{...req,approvalBytes:Buffer.from('{}')},owner),/Untrusted/);
 finish('xp',prepare('xp',req,owner),owner);assert.deepEqual(readXP().manualLocks.get(xid),edited);assert.equal(state('xp').descriptor.revision,5);
 change('revoke',{db:'xp'});assert.throws(()=>a.semanticPreview(owner,'xp',{revision:4}),/Manual correction conflict/);
 now+=60000;const corrected={...edited,xp:edited.xp+100},fresh=xpBytes(corrected);
 change('stop');trust('xp',3,{registrySha256:sha256(fresh)});open('xp');finish('xp',prepare('xp',{kind:'manual',registryBytes:fresh}));assert.equal(state('xp').descriptor.revision,6);assert(!readXP().manualLocks.has(xid));assert.deepEqual(values(readXP().database)[xid],corrected);assert.equal(readXP().manifest.provenance.manualResolutions[0].kind,'superseded');
});
function independent(row,epoch){const id='form:bulbasaur',url='https://pokemongo.com/news/i19-synthetic-authority',time=iso(),expiry=new Date(now+3600000).toISOString(),artifact=enc({synthetic:true,row}),artifactSha256=sha256(artifact),artifacts=new Map([[artifactSha256,artifact]]);
 const reg=Buffer.from(canonical({schema:1,mode:'synthetic',epoch,reviewedAt:time,expiresAt:expiry,sources:[{id:'official',organization:'pokemon-go',lineage:'official-test',role:'iv-primary',enabled:true,rights:'reviewed',thirdPartyCleared:true,attribution:'Synthetic only',scopes:['retrieve','redistribute','offline','history'],urls:[url],reviewedAt:time,expiresAt:expiry}]}));
 const ev=Buffer.from(canonical({schema:1,mode:'synthetic',epoch,checkedAt:time,observations:[{sourceId:'official',url,subject:id,conditions:manualIVConditions(id),value:row,artifactSha256,observedAt:time,effectiveAt:time,reviewedAt:time}]}));
 return {registryBytes:reg,evidenceBytes:ev,artifacts,trust:{intakeRegistrySha256:sha256(reg),intakeEvidenceSha256:sha256(ev)},forPreview:openIntake({registryBytes:reg,evidenceBytes:ev,readTrust:()=>({epoch,registrySha256:sha256(reg),evidenceSha256:sha256(ev)}),minimumEpoch:epoch,clock})};
}
test('IV operator manual proof is bound to authority-issued intake; automatic confirmation releases it without DB bump',()=>{
 const pre=readIV(),g=JSON.parse(pre.raw).data.groups.find(g=>g.forms.some(f=>f.id==='bulbasaur')),f=g.forms.find(f=>f.id==='bulbasaur'),row={...f,dex:g.dex,stats:[f.stats[0]+1,...f.stats.slice(1)]},extra=independent(row,2),reason='Synthetic IV authority manual correction';
 const pv=previewManualIV({files:state('iv').files,key:keys.iv,expectedReceipt:pre.receipt,ids:['form:bulbasaur'],intake:extra.forPreview,artifacts:extra.artifacts,reason,preparedAt:now,clock,isolated:true}),approvalBytes=Buffer.from(canonicalManual(pv));
 change('stop');trust('iv',2,{...extra.trust,approvalSha256:sha256(approvalBytes)});open('iv');
 const req={kind:'manual-edit',ids:['form:bulbasaur'],independent:extra,reason,preparedAt:now,approvalBytes};
 assert.throws(()=>prepare('iv',req),/unauthorized/);finish('iv',prepare('iv',req,owner),owner);assert.equal(readIV().manifest.version,7);assert(readIV().manualLocks.has('form:bulbasaur'));
 change('revoke',{db:'iv'});assert.throws(()=>a.semanticPreview(owner,'iv',{revision:6}),/Manual correction conflict/);
 const confirm=independent(row,3),args={...ivArgs(source(row.stats[0])),independent:confirm};
 change('stop');trust('iv',3,{...ivTrust(args),...confirm.trust});open('iv');
 const current=state('iv');finish('iv',prepare('iv',{kind:'auto-metadata',reviewArgs:args}));const q=readIV();assert.equal(q.manifest.version,7);assert.equal(q.raw,current.files[IV_LEGACY]);assert.equal(q.availabilityRevision,current.descriptor.availabilityRevision+1);assert(!q.manualLocks.has('form:bulbasaur'));assert.equal(q.manifest.availabilityHistory.at(-1).manualResolutions[0].kind,'confirmed');
});
test('closed credential renewal revokes old writer capability while keeping other scope',()=>{
 const old=c.xp;assert.throws(()=>a.renewWriter(owner,'xp',a.snapshot().commit),/closed/);change('stop');
 assert.throws(()=>a.renewWriter(c.iv,'xp',a.snapshot().commit),/Operator/);c.xp=a.renewWriter(owner,'xp',a.snapshot().commit);assert.notEqual(old,c.xp);
 open('iv','xp');assert.throws(()=>prepare('xp',{kind:'manual',registryBytes:xrb},old),/Unauthenticated/);assert.equal(a.read(c.iv,'iv').head,state('iv').head);
});
test('XP reserved cycle state and content pass exact authority, unreserved result cannot write',()=>{
 now=t+2*3600000;const id='action:1-star raid',value={...values(readXP().database)[id],xp:values(readXP().database)[id].xp+50},rb=xpBytes(value,id);
 change('stop');trust('xp',4,{registrySha256:sha256(rb)});open('xp');const h=state('xp');
 assert.throws(()=>prepare('xp',{kind:'daily',registryBytes:rb,attemptId:'0'.repeat(32)}),/Unreserved/);
 finish('xp',prepare('xp',{kind:'begin-daily'}));const reserved=state('xp'),attemptId=readXP().record.daily.pending;
 assert.equal(reserved.descriptor.revision,h.descriptor.revision);assert.equal(reserved.descriptor.sequence,h.descriptor.sequence+1);assert(attemptId);
 finish('xp',prepare('xp',{kind:'daily',registryBytes:rb,attemptId}));assert.equal(state('xp').descriptor.revision,h.descriptor.revision+1);assert.equal(values(readXP().database)[id].xp,value.xp);
 assert.throws(()=>prepare('xp',{kind:'daily',registryBytes:rb,attemptId}),/Unreserved/);
});
test('IV metadata-only availability promotion uses same authority without content revision',()=>{
 now=Date.parse('2027-01-10T09:00:00.000Z');const pre=readIV(),g=JSON.parse(pre.raw).data.groups.find(g=>g.forms.some(f=>f.id==='bulbasaur')),f=g.forms.find(f=>f.id==='bulbasaur'),args=ivArgs(source(f.stats[0]),pre,true);
 change('stop');trust('iv',4,ivTrust(args));open('iv');const h=state('iv');finish('iv',prepare('iv',{kind:'auto-metadata',reviewArgs:args}));const q=readIV();
 assert.equal(q.manifest.version,pre.manifest.version);assert.equal(q.raw,pre.raw);assert.equal(q.availabilityRevision,pre.availabilityRevision+1);assert.equal(q.metadata.entries[0].status,'available');assert.equal(state('iv').descriptor.sequence,h.descriptor.sequence+1);
});
test('actual independent IV and XP floors reject valid historical target+floor replay and preserve other DB',()=>{
 const latest=state('iv'),x=state('xp');
 git(tp.repo,'update-ref',tp.dataRef('iv'),bootI.head,latest.head);git(tp.repo,'update-ref',tp.floorRef('iv'),bootI.floor,latest.floor);
 assert.throws(()=>state('iv'),/External current receipt floor mismatch/);assert.equal(state('xp').head,x.head);
 git(tp.repo,'update-ref',tp.dataRef('iv'),latest.head,bootI.head);git(tp.repo,'update-ref',tp.floorRef('iv'),latest.floor,bootI.floor);assert.equal(state('iv').head,latest.head);
});
test('stale signed external witness and tampered witness both fail closed',()=>{
 const p=anchorFile('iv'),latest=readFileSync(p),h=state('iv').head;
 writeFileSync(p,bootAnchor);assert.throws(()=>state('iv'),/floor mismatch/);writeFileSync(p,latest);
 const forged=JSON.parse(latest);forged.mac='0'.repeat(64);writeFileSync(p,JSON.stringify(forged));assert.throws(()=>state('iv'),/Invalid external authenticated witness/);writeFileSync(p,latest);assert.equal(state('iv').head,h);
});
test('valid earlier gate commit replay denied despite old signed state',()=>{const h=a.snapshot().commit;git(tp.repo,'update-ref',tp.gateRef,bootG,h);assert.throws(()=>a.snapshot(),/External gate floor mismatch/);git(tp.repo,'update-ref',tp.gateRef,h,bootG);assert.equal(a.snapshot().commit,h);});
test('uncertain post-commit crash holds only affected database, no silent rollback',()=>{
 change('stop');open('xp');const old=state('xp'),ivHead=state('iv').head,p=prepare('xp',{kind:'pause'},owner);
 assert.throws(()=>finish('xp',p,owner,{afterCommitTest:()=>{throw Error('Simulated crash after atomic commit');}}),/Simulated crash/);
 assert.notEqual(git(tp.repo,'rev-parse',tp.dataRef('xp')),old.head);assert.notEqual(git(tp.repo,'rev-parse',tp.floorRef('xp')),old.floor);
 assert.throws(()=>state('xp'),/pending transaction/);assert.equal(state('iv').head,ivHead);change('stop');assert.equal(a.snapshot().gate.mode,'closed');
});
