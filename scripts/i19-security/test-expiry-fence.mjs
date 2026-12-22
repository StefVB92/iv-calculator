import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canonicalBytes,sha256,inspectObservedClosure,evaluateSyntheticFence,QUARANTINE_MS,INSTALLATION_TTL_MS} from './expiry-fence.mjs';
const observed=readFileSync(new URL('./closed-posture-observation.json',import.meta.url));
const original=JSON.parse(observed);
const t=Date.parse('2026-12-22T21:00:00.000Z'),d=t+QUARANTINE_MS;
const iso=n=>new Date(n).toISOString();
const H='a'.repeat(64),repo=1504429199;
const ids=[['iv',6313361,195278313],['xp',6313365,195278663]];
const identity=([db,appId,installationId])=>({db,appId,installationId,repositoryId:repo});
function fixture(n=d,post=false){
 const closure=n=>({...structuredClone(original),kind:'synthetic-closure',observedAt:iso(n)});
 const start={schema:1,mode:'synthetic-expiry-fence',epoch:7,observedAt:iso(t),closure:closure(t),issuance:ids.map(id=>({...identity(id),confirmedAt:iso(t-1000),providerSuspensionConfirmed:true,priorMintAuthorityVerified:true,explicitSuspendedMintDenial:true,denialStatus:403,oldGenerationSealed:true,alternateMintRoutesExcluded:true,evidenceSha256:H}))};
 const current={schema:1,mode:'synthetic-expiry-fence',epoch:7,observedAt:iso(n),phase:post?'post-expiry-witness':'quarantine',closure:closure(n),continuity:{startSha256:sha256(canonicalBytes(start)),from:iso(t),through:iso(n),closedThroughout:true,oldIssuanceBlockedThroughout:true,alternateRoutesExcluded:true,oldGenerationPermanentlySealed:true,providerSuspendedThroughoutQuarantine:true,liftedForClosedWitnessAt:post?iso(d+1000):null,journalSha256:H},witnesses:post?ids.map(id=>({...identity(id),oldMintAt:iso(t-1000),oldExpiresAt:iso(t-1000+INSTALLATION_TTL_MS),oldTokenWitnessSha256:H,oldReadBefore:200,oldReadAfter:401,oldWriteAfter:401,validDirectSuccessor:true,oldProbeAt:iso(d+2000),afterSuspensionLift:true,refsUnchanged:true,freshRead:200,freshClosedWrite:422,explicitRuleDenial:true,freshTokenDistinct:true,freshRevocationStatus:204,freshProbeAt:iso(d+3000),evidenceSha256:H})):[]};
 return {start,current,n};
}
function input(f,override={},repin=true){
 const startBytes=canonicalBytes(f.start);
 if(repin)f.current.continuity.startSha256=sha256(startBytes);
 const currentBytes=canonicalBytes(f.current);
 const trust={epoch:7,startSha256:sha256(startBytes),currentSha256:sha256(currentBytes)};
 return {startBytes,currentBytes,minimumEpoch:7,clock:()=>f.n,readTrust:()=>trust,...override};
}
function safety(r){for(const k of ['mayOpen','mayMint','productionWrite','realAuthorityEstablished'])assert.equal(r[k],false,k);assert.equal(r.status,'hold-closed');}
function result(f,override={},repin=true){const r=evaluateSyntheticFence(input(f,override,repin));safety(r);return r;}
function invalid(mutate,post=false){const f=fixture(post?d+10000:d,post);mutate(f);const r=result(f);assert.equal(r.progress,'invalid-hold',JSON.stringify(r));assert.equal(r.quarantineStarted,false);}
test('actual receipt: exact closure, not issuance or quarantine',()=>{const r=inspectObservedClosure(observed);safety(r);assert.equal(r.closedPostureObserved,true);assert.equal(r.quarantineStarted,false);assert.equal(r.issuanceFenceEstablished,false);assert.equal(r.activeRules,6);assert.equal(r.disabledOldWorkflows,11);});
test('actual receipt tamper rejected',()=>{const r=inspectObservedClosure(Buffer.concat([observed,Buffer.from(' ')]));safety(r);assert.equal(r.closedPostureObserved,false);});
test('75-minute deadline includes documented TTL, JWT tail and margin',()=>assert.equal(QUARANTINE_MS,75*60_000));
test('one millisecond before deadline remains closed and waiting',()=>{const r=result(fixture(d-1));assert.equal(r.progress,'quarantine-waiting');assert.equal(r.remainingMs,1);});
test('deadline grants only synthetic closed-check eligibility',()=>{const r=result(fixture());assert.equal(r.progress,'eligible-for-supervised-closed-expiry-check-only');assert.equal(r.quarantineStarted,true);assert.equal(r.remainingMs,0);});
test('elapsed wall clock alone does not advance stale evidence',()=>{const f=fixture(d-1);const r=result(f,{clock:()=>d+1000});assert.equal(r.progress,'quarantine-waiting');});
test('valid complete synthetic expiry witnesses still never open',()=>{const r=result(fixture(d+10000,true));assert.equal(r.progress,'synthetic-expiry-witness-complete-closed');});
for(const [name,mutate] of [
 ['no issuer receipt',f=>f.start.issuance=[]],
 ['one issuer only',f=>f.start.issuance.pop()],
 ['duplicate issuer',f=>f.start.issuance[1]=f.start.issuance[0]],
 ['wrong app',f=>f.start.issuance[0].appId++],
 ['wrong installation',f=>f.start.issuance[0].installationId++],
 ['wrong repository',f=>f.start.issuance[0].repositoryId++],
 ['no suspension',f=>f.start.issuance[0].providerSuspensionConfirmed=false],
 ['no prior mint authority',f=>f.start.issuance[0].priorMintAuthorityVerified=false],
 ['generic 403',f=>f.start.issuance[0].explicitSuspendedMintDenial=false],
 ['401 alone',f=>f.start.issuance[0].denialStatus=401],
 ['unsealed old generation',f=>f.start.issuance[0].oldGenerationSealed=false],
 ['alternate mint route possible',f=>f.start.issuance[0].alternateMintRoutesExcluded=false],
 ['future issuer evidence',f=>f.start.issuance[0].confirmedAt=iso(t+1)],
 ['stale issuer evidence',f=>f.start.issuance[0].confirmedAt=iso(t-16*60_000)],
 ['real observation substituted for synthetic closure',f=>f.start.closure=structuredClone(original)],
 ['rule disabled',f=>f.current.closure.rules[0].enforcement='disabled'],
 ['hard stop bypass added',f=>f.current.closure.rules.find(r=>r.id===30048855).bypass=[{id:5,type:'RepositoryRole',mode:'always'}]],
 ['writer rule bypass altered',f=>f.current.closure.rules.find(r=>r.id===30142922).bypass=[]],
 ['changed ref',f=>f.current.closure.refs[0].sha='b'.repeat(40)],
 ['extra ref',f=>f.current.closure.refs.push(f.current.closure.refs[0])],
 ['extra tag',f=>f.current.closure.tags=1],
 ['release created',f=>f.current.closure.releases=1],
 ['workflow reenabled',f=>f.current.closure.workflows[0].state='active'],
 ['queued run',f=>f.current.closure.nonterminalRuns.queued=1],
 ['missing rule',f=>f.current.closure.rules.pop()],
 ['wrong closure timestamp',f=>f.current.closure.observedAt=iso(d-1)],
 ['closure continuity broken',f=>f.current.continuity.closedThroughout=false],
 ['issuer continuity broken',f=>f.current.continuity.oldIssuanceBlockedThroughout=false],
 ['alternate routes during quarantine',f=>f.current.continuity.alternateRoutesExcluded=false],
 ['old generation reopened',f=>f.current.continuity.oldGenerationPermanentlySealed=false],
 ['suspension continuity broken',f=>f.current.continuity.providerSuspendedThroughoutQuarantine=false],
 ['lift in quarantine',f=>f.current.continuity.liftedForClosedWitnessAt=iso(d-1)],
 ['incomplete continuity interval',f=>f.current.continuity.through=iso(d-1)],
 ['premature witness',f=>f.current.witnesses=[{}]],
 ['future receipt',f=>f.n=d-1],
 ['stale receipt',f=>f.n=d+16*60_000],
 ['epoch mismatch',f=>f.current.epoch=6],
])test(name,()=>invalid(mutate));
for(const [name,mutate] of [
 ['old token read 200 after expiry',f=>f.current.witnesses[0].oldReadAfter=200],
 ['old token write 422 is not expiry denial',f=>f.current.witnesses[0].oldWriteAfter=422],
 ['old token write 409 is not expiry denial',f=>f.current.witnesses[0].oldWriteAfter=409],
 ['old token not known valid',f=>f.current.witnesses[0].oldReadBefore=401],
 ['invalid successor',f=>f.current.witnesses[0].validDirectSuccessor=false],
 ['old probe before suspension lift',f=>f.current.witnesses[0].oldProbeAt=iso(d)],
 ['post-expiry probe while suspended',f=>f.current.witnesses[0].afterSuspensionLift=false],
 ['early suspension lift',f=>f.current.continuity.liftedForClosedWitnessAt=iso(d-1)],
 ['unrealistic expiration',f=>f.current.witnesses[0].oldExpiresAt=iso(d)],
 ['mint after issuance cutoff',f=>f.current.witnesses[0].oldMintAt=iso(t+1)],
 ['changed refs after witness',f=>f.current.witnesses[0].refsUnchanged=false],
 ['fresh token denied read',f=>f.current.witnesses[0].freshRead=401],
 ['fresh token successful write',f=>f.current.witnesses[0].freshClosedWrite=200],
 ['fresh generic validation error',f=>f.current.witnesses[0].explicitRuleDenial=false],
 ['fresh token reused',f=>f.current.witnesses[0].freshTokenDistinct=false],
 ['fresh revocation unverified',f=>f.current.witnesses[0].freshRevocationStatus=401],
 ['fresh probe before old probe',f=>f.current.witnesses[0].freshProbeAt=iso(d+1000)],
 ['witness wrong app',f=>f.current.witnesses[1].appId++],
 ['one witness missing',f=>f.current.witnesses.pop()],
])test(name,()=>invalid(mutate,true));
test('wrong trust digest',()=>{const f=fixture();assert.equal(result(f,{readTrust:()=>({epoch:7,startSha256:H,currentSha256:H})}).progress,'invalid-hold');});
test('minimum epoch rejects stale trust',()=>assert.equal(result(fixture(),{minimumEpoch:8}).progress,'invalid-hold'));
test('missing trust reader fails closed',()=>assert.equal(result(fixture(),{readTrust:null}).progress,'invalid-hold'));
test('continuity not bound to start digest',()=>{const f=fixture();f.current.continuity.startSha256=H;assert.equal(result(f,{},false).progress,'invalid-hold');});
test('trust changes during evaluation',()=>{const f=fixture();const i=input(f);let n=0;const good=i.readTrust();i.readTrust=()=>n++?{...good,epoch:8}:good;const r=evaluateSyntheticFence(i);safety(r);assert.equal(r.progress,'invalid-hold');});
test('clock rollback during evaluation',()=>{const f=fixture();let n=0;assert.equal(result(f,{clock:()=>n++?d-1:d}).progress,'invalid-hold');});
test('noncanonical receipt even under pinned digest rejected',()=>{const f=fixture();const i=input(f);i.startBytes=Buffer.concat([i.startBytes,Buffer.from(' ')]);const trust=i.readTrust();i.readTrust=()=>({...trust,startSha256:sha256(i.startBytes)});const r=evaluateSyntheticFence(i);safety(r);assert.equal(r.progress,'invalid-hold');});
