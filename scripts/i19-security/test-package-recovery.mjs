import {test,after} from 'node:test';import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync,renameSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import {createLocalPackageAuthority} from './package-authority.mjs';
import * as XP from '../xp-maintenance/core.mjs';import {values} from '../xp-maintenance/contract.mjs';import {verifyPausedPackage} from '../i19-source/rev5-paused-package.mjs';
const root=mkdtempSync(join(tmpdir(),'i19-recovery-tests-')),roots=new Set(),active=new Set();after(()=>{for(const a of active)a.close();for(const r of roots)rmSync(r,{recursive:true,force:true});rmSync(root,{recursive:true,force:true});});
const t=Date.parse('2026-12-23T09:00:00.000Z'),clock=()=>t+20*60000,keys={iv:Buffer.alloc(32,81),xp:Buffer.alloc(32,82),anchor:Buffer.alloc(32,83)};
const child=fileURLToPath(new URL('./package-recovery-crash-fixture.mjs',import.meta.url));
let fixtureNumber=0;
function crash(mode){
 const path=join(root,mode+'-'+(++fixtureNumber)+'.json'),r=spawnSync(process.execPath,[child,mode,path],{encoding:'utf8',timeout:120000,maxBuffer:3000000});
 assert.equal(r.status,77,r.stderr||r.stdout);const v=JSON.parse(readFileSync(path,'utf8'));roots.add(v.checkpoint.root);return v;
}
function reopen(checkpoint,extra={}){const a=createLocalPackageAuthority({restart:checkpoint,keys,clock,isolated:true,exposeTestInternals:true,...extra});active.add(a);return a;}
function git(a,...args){return execFileSync('git',['-C',a.testPaths.repo,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
function state(a,db){return a.read(a.owner,db);}
function change(a,kind,more={}){return a.changeGate(a.owner,a.snapshot().commit,{kind,...more});}
function approve(a,name,preview=a.inspectPending(a.owner,name)){return a.adjudicate(a.owner,name,{approved:true,previewHash:preview.previewHash});}
function witness(a,name){return JSON.parse(readFileSync(join(a.testPaths.anchorDir,name+'.json'),'utf8')).value;}
function assertClose(a){const s=a.startupClose(a.owner);assert.equal(s.startupHold,false);assert.equal(s.gate.mode,'closed');assert.deepEqual(s.gate.permitted,{iv:false,xp:false});return s;}
test('real process death before data transaction: exact old pair selected; no revision or ref movement',()=>{
 const fixture=crash('xp-before'),a=reopen(fixture.checkpoint);assert.equal(a.snapshot().startupHold,true);
 assert.throws(()=>a.prepare(a.credentials.xp,'xp',fixture.prior.head,a.snapshot().commit,{kind:'manual'}),/Startup authority/);
 assert.throws(()=>state(a,'xp'),/pending transaction/);assert.equal(state(a,'iv').descriptor.revision,5);
 assert.throws(()=>reopen(fixture.checkpoint),/already running/);
 const early=a.inspectPending(a.owner,'xp');assert.equal(early.outcome,'not-committed');assert.equal(early.revision,3);assert.equal(early.receipt,fixture.prior.receipt);
 assert.throws(()=>approve(a,'xp',early),/Revoke affected/);
 assertClose(a);assert.throws(()=>approve(a,'xp',early),/Exact current/);
 const p=a.inspectPending(a.owner,'xp');assert.throws(()=>a.adjudicate(a.credentials.xp,'xp',{approved:true,previewHash:p.previewHash}),/Operator/);
 const r=approve(a,'xp',p),v=state(a,'xp');assert.equal(r.outcome,'not-committed');assert.equal(v.head,fixture.prior.head);assert.equal(v.floor,fixture.prior.floor);assert.equal(v.descriptor.sequence,fixture.prior.sequence);
 assert.equal(witness(a,'xp').adjudications.length,1);assert.throws(()=>approve(a,'xp',p),/No pending/);
 change(a,'open');change(a,'permit',{db:'xp'});assert.throws(()=>a.prepare(fixture.oldWriter,'xp',v.head,a.snapshot().commit,{kind:'manual'}),/Unauthenticated/);
});
test('real process death after XP commit: exact new revision recognized after original evidence expires',()=>{
 const fixture=crash('xp-after'),a=reopen(fixture.checkpoint);assertClose(a);let p=a.inspectPending(a.owner,'xp');assert.equal(p.outcome,'committed');assert.equal(p.revision,4);assert.equal(p.sequence,fixture.prior.sequence+1);
 const {head,floor}=p.observed;const ivHead=state(a,'iv').head;
 // Mixed pair is neither authorized outcome; leave pending and preserve healthy IV.
 git(a,'update-ref',a.testPaths.floorRef('xp'),fixture.prior.floor,floor);const mixed=a.inspectPending(a.owner,'xp');assert.equal(mixed.outcome,'held');assert.throws(()=>approve(a,'xp',mixed),/Exact current/);assert.throws(()=>state(a,'xp'),/pending/);assert.equal(state(a,'iv').head,ivHead);
 git(a,'update-ref',a.testPaths.floorRef('xp'),floor,fixture.prior.floor);
 // Gate changed: previous exact approval no longer applies.
 change(a,'open');change(a,'permit',{db:'iv'});assert.throws(()=>approve(a,'xp',p),/Exact current/);
 p=a.inspectPending(a.owner,'xp');const r=approve(a,'xp',p),v=state(a,'xp');assert.equal(r.outcome,'committed');assert.equal(v.head,head);assert.equal(v.floor,floor);assert.deepEqual(values(XP.verify(v.files,keys.xp).database)['action:5-star Max Battle'],fixture.value);
 assert.equal(a.snapshot().gate.permitted.iv,true);assert.equal(state(a,'iv').head,ivHead);assert.equal(witness(a,'xp').adjudications[0].previewHash,p.previewHash);
 // Later state changes retain the exact adjudication history, no content bump.
 change(a,'permit',{db:'xp'});const q=a.prepare(a.owner,'xp',head,a.snapshot().commit,{kind:'pause'});a.finish(a.owner,q.ticket);assert.equal(state(a,'xp').descriptor.revision,4);assert.equal(witness(a,'xp').adjudications.length,1);
 // Combined rollback of Git target/floor and matching old signed witness is
 // rejected on restart IF the independent latest witness pin is retained.
 const latest=state(a,'xp'),pin=a.suspend(a.owner);active.delete(a);
 execFileSync('git',['-C',a.testPaths.repo,'update-ref',a.testPaths.dataRef('xp'),fixture.prior.head,latest.head]);execFileSync('git',['-C',a.testPaths.repo,'update-ref',a.testPaths.floorRef('xp'),fixture.prior.floor,latest.floor]);writeFileSync(join(a.testPaths.anchorDir,'xp.json'),fixture.oldWitness);
 const trustedXp=pin.witnessPins.xp,b=reopen(pin);assertClose(b);assert.throws(()=>state(b,'xp'),/Witness held at startup/);assert.equal(state(b,'iv').head,ivHead);
 pin.witnessPins.xp='0'.repeat(64);assert.equal(b.checkpoint(b.owner).witnessPins.xp,trustedXp);
});
test('real process death after IV content write: exact revision, receipt and immutable history survive restart',()=>{
 const fixture=crash('iv-after'),a=reopen(fixture.checkpoint);assertClose(a);const p=a.inspectPending(a.owner,'iv');assert.equal(p.outcome,'committed');assert.equal(p.revision,6);const r=approve(a,'iv',p),v=state(a,'iv');
 assert.equal(v.head,p.observed.head);assert.equal(v.floor,p.observed.floor);assert.equal(v.descriptor.receipt,r.receipt);
 const q=verifyPausedPackage(v.files,keys.iv,{now:clock()});assert.equal(q.manifest.version,6);assert.equal(q.manifest.contentHistory.length,2);assert.equal(q.availabilityRevision,2);
 assert.equal(state(a,'xp').descriptor.revision,3);
});
test('real gate interruption: settle exact open commit but all writers stay held until fresh explicit stop',()=>{
 const fixture=crash('gate-after'),a=reopen(fixture.checkpoint);
 assert.throws(()=>a.snapshot(),/pending/);const p=a.inspectPending(a.owner,'gate');assert.equal(p.outcome,'committed');assert.equal(p.gateMode,'open');
 assert.throws(()=>a.adjudicate(a.credentials.xp,'gate',{approved:true,previewHash:p.previewHash}),/Operator/);
 approve(a,'gate',p);assert.equal(a.snapshot().startupHold,true);assert.equal(a.snapshot().gate.mode,'open');assert.throws(()=>change(a,'permit',{db:'xp'}),/Startup authority/);
 assertClose(a);assert.equal(witness(a,'gate').adjudications.length,1);assert.equal(state(a,'xp').descriptor.revision,3);
 // Restart from trusted settled checkpoint still requires a new closed gate;
 // wrong independently held gate pin fails without deleting the repo.
 const oldGate=a.snapshot().commit,pin=a.suspend(a.owner);active.delete(a);
 assert.throws(()=>reopen({...pin,witnessPins:{...pin.witnessPins,gate:'0'.repeat(64)}}),/Trusted restart witness pin mismatch/);assert(existsSync(pin.root));
 assert.throws(()=>reopen(pin,{keys:{...keys,anchor:Buffer.alloc(32,84)}}),/Invalid external authenticated witness/);assert(existsSync(pin.root));
 const b=reopen(pin,{keys:{...keys,xp:Buffer.alloc(32,85)}});assert.equal(b.snapshot().startupHold,true);assert.equal(b.snapshot().commit,oldGate);assert.notEqual(assertClose(b).commit,oldGate);assert.equal(witness(b,'gate').adjudications.length,1);assert.throws(()=>state(b,'xp'),/Witness held at startup/);assert.equal(state(b,'iv').descriptor.revision,5);
});

test('real process death before gate transaction: exact old closed gate settled, fresh stop still required',()=>{
 const fixture=crash('gate-before'),a=reopen(fixture.checkpoint),p=a.inspectPending(a.owner,'gate');
 assert.equal(p.outcome,'not-committed');assert.equal(p.observed,fixture.prior);assert.equal(p.gateMode,'closed');
 assert.throws(()=>a.adjudicate(a.owner,'gate',{approved:true,previewHash:'0'.repeat(64)}),/Exact current/);
 approve(a,'gate',p);assert.equal(a.snapshot().commit,fixture.prior);assert.equal(a.snapshot().startupHold,true);
 assert.notEqual(assertClose(a).commit,fixture.prior);assert.equal(state(a,'iv').descriptor.revision,5);assert.equal(state(a,'xp').descriptor.revision,3);
});

function damagedCommit(a,db,field,prior){
 const env={...process.env,GIT_AUTHOR_NAME:'Synthetic fault fixture',GIT_AUTHOR_EMAIL:'local@example.invalid',GIT_COMMITTER_NAME:'Synthetic fault fixture',GIT_COMMITTER_EMAIL:'local@example.invalid'},g=(args,input)=>execFileSync('git',['-C',a.testPaths.repo,...args],{encoding:'utf8',input,env,stdio:['pipe','pipe','pipe']}).trim();
 const blob=g(['hash-object','-w','--stdin'],'{}'),tree=g(['mktree'],`100644 blob ${blob}\tbroken.json\n`),bad=g(['commit-tree',tree,'-p',prior[field],'-m','Synthetic broken package']);
 g(['update-ref',field==='head'?a.testPaths.dataRef(db):a.testPaths.floorRef(db),bad,prior[field]]);return bad;
}
const repairApproval=p=>({approved:true,preparedAt:p.preparedAt,previewHash:p.previewHash});
test('IV corrupt current content after validated publication: exact authenticated bytes only, no database or availability revision churn',()=>{
 const fixture=crash('iv-after');let now=t+20*60000;const a=reopen(fixture.checkpoint,{clock:()=>now});assertClose(a);approve(a,'iv');const old=state(a,'iv'),other=state(a,'xp');
 const previousHead=git(a,'rev-parse',old.head+'^'),previousFloor=git(a,'rev-parse',old.floor+'^');
 change(a,'trust',{db:'xp',epoch:1,registrySha256:'3'.repeat(64)});change(a,'open');change(a,'permit',{db:'iv'});change(a,'permit',{db:'xp'});
 assert.throws(()=>a.repairPreview(a.owner,'iv'),/revoked/);change(a,'revoke',{db:'iv'});assert.throws(()=>a.repairPreview(a.owner,'iv'),/No differing/);
 // Fully authenticated historical replay is never repaired as corruption.
 git(a,'update-ref',a.testPaths.dataRef('iv'),previousHead,old.head);git(a,'update-ref',a.testPaths.floorRef('iv'),previousFloor,old.floor);
 assert.throws(()=>a.repairPreview(a.owner,'iv'),/Alternate authenticated package/);
 git(a,'update-ref',a.testPaths.dataRef('iv'),old.head,previousHead);git(a,'update-ref',a.testPaths.floorRef('iv'),old.floor,previousFloor);
 const broken=damagedCommit(a,'iv','head',old);assert.throws(()=>state(a,'iv'),/floor mismatch/);assert.equal(state(a,'xp').head,other.head);
 // The trusted current commit itself must be hash-verified, not merely named by a ref.
 const objectPath=join(a.testPaths.repo,'objects',old.head.slice(0,2),old.head.slice(2)),savedObject=objectPath+'.saved';renameSync(objectPath,savedObject);try{writeFileSync(objectPath,'damaged object');assert.throws(()=>a.repairPreview(a.owner,'iv'),/Trusted recovery object/);}finally{rmSync(objectPath,{force:true});renameSync(savedObject,objectPath);}
 assert.throws(()=>a.repairPreview(a.credentials.iv,'iv'),/Operator/);const p=a.repairPreview(a.owner,'iv');assert.equal(p.observed.head,broken);assert.equal(p.receipt,old.descriptor.receipt);assert.equal(p.revision,6);assert.equal(p.availabilityRevision,2);
 assert.throws(()=>a.repairExact(a.credentials.iv,'iv',repairApproval(p)),/Operator/);assert.throws(()=>a.repairExact(a.owner,'iv',{...repairApproval(p),previewHash:'0'.repeat(64)}),/approval required/);
 now+=900001;assert.throws(()=>a.repairExact(a.owner,'iv',repairApproval(p)),/expired/);now-=900001;
 change(a,'stop');assert.throws(()=>a.repairExact(a.owner,'iv',repairApproval(p)),/operator gate/);change(a,'open');change(a,'permit',{db:'xp'});
 assert.throws(()=>a.repairExact(a.owner,'iv',repairApproval(p)),/approval required/);
 const latest=a.repairPreview(a.owner,'iv'),r=a.repairExact(a.owner,'iv',repairApproval(latest)),v=state(a,'iv');
 assert.equal(r.status,'repaired');assert.deepEqual(v.files,old.files);assert.equal(v.descriptor.revision,6);assert.equal(v.descriptor.availabilityRevision,2);assert.equal(v.descriptor.receipt,old.descriptor.receipt);assert.equal(v.descriptor.sequence,old.descriptor.sequence+1);assert.equal(git(a,'rev-parse',v.head+'^'),old.head);assert.equal(git(a,'rev-parse',v.floor+'^'),old.floor);assert.equal(state(a,'xp').head,other.head);assert.equal(a.snapshot().gate.permitted.iv,false);assert.equal(a.snapshot().gate.permitted.xp,true);assert.equal(witness(a,'iv').adjudications.at(-1).kind,'exact-current-repair');assert.throws(()=>a.repairExact(a.owner,'iv',repairApproval(latest)),/No differing/);
});
test('damaged XP floor on restart: independently pinned trusted intact objects can be repaired, bad witness cannot be re-trusted',()=>{
 const fixture=crash('xp-after'),a=reopen(fixture.checkpoint);assertClose(a);approve(a,'xp');const old=state(a,'xp'),broken=damagedCommit(a,'xp','floor',old),pin=a.suspend(a.owner);active.delete(a);
 const b=reopen(pin);assertClose(b);assert.throws(()=>state(b,'xp'),/floor mismatch/);change(b,'open');const p=b.repairPreview(b.owner,'xp');assert.equal(p.observed.floor,broken);assert.equal(p.revision,4);
 const currentWitness=readFileSync(join(b.testPaths.anchorDir,'xp.json'));writeFileSync(join(b.testPaths.anchorDir,'xp.json'),fixture.oldWitness);assert.throws(()=>b.repairPreview(b.owner,'xp'),/trusted pin/);writeFileSync(join(b.testPaths.anchorDir,'xp.json'),currentWitness);
 // Gate stop wins at the actual atomic transaction; no implicit approval retry.
 assert.throws(()=>b.repairExact(b.owner,'xp',repairApproval(p),{beforeRefTransactionTest:()=>change(b,'stop')}),/atomic Git operation rejected/);assert.equal(b.snapshot().gate.mode,'closed');assert.equal(git(b,'rev-parse',b.testPaths.floorRef('xp')),broken);assert.throws(()=>state(b,'xp'),/pending/);
 const pending=b.inspectPending(b.owner,'xp');assert.equal(pending.outcome,'not-committed');approve(b,'xp',pending);assert.throws(()=>state(b,'xp'),/floor mismatch/);
 change(b,'open');const q=b.repairPreview(b.owner,'xp');b.repairExact(b.owner,'xp',repairApproval(q));const v=state(b,'xp');assert.deepEqual(v.files,old.files);assert.equal(v.descriptor.revision,4);assert.equal(v.descriptor.sequence,old.descriptor.sequence+1);assert.equal(v.descriptor.receipt,old.descriptor.receipt);assert.equal(state(b,'iv').descriptor.revision,5);
});
test('real process death before exact XP corruption repair: remains corrupt until fresh explicit approved repair',()=>{
 const fixture=crash('xp-repair-before'),a=reopen(fixture.checkpoint);assertClose(a);const p=a.inspectPending(a.owner,'xp');assert.equal(p.kind,'exact-current-repair');assert.equal(p.outcome,'not-committed');assert.equal(p.revision,4);assert.equal(p.sequence,fixture.prior.sequence);
 approve(a,'xp',p);assert.throws(()=>state(a,'xp'),/floor mismatch/);change(a,'open');assert.throws(()=>change(a,'permit',{db:'xp'}),/floor mismatch/);
 const q=a.repairPreview(a.owner,'xp');a.repairExact(a.owner,'xp',repairApproval(q));assert.equal(state(a,'xp').descriptor.receipt,fixture.prior.receipt);assert.equal(state(a,'xp').descriptor.revision,4);assert.equal(state(a,'xp').descriptor.sequence,fixture.prior.sequence+1);
});
test('real process death after exact XP corruption repair: recognize same revision and receipt with new transport floor',()=>{
 const fixture=crash('xp-repair-after'),a=reopen(fixture.checkpoint);assertClose(a);const p=a.inspectPending(a.owner,'xp');assert.equal(p.outcome,'committed');assert.equal(p.revision,4);assert.equal(p.receipt,fixture.prior.receipt);assert.equal(p.sequence,fixture.prior.sequence+1);
 // Mixed pair is neither approved outcome, even when both endpoint objects exist.
 git(a,'update-ref',a.testPaths.floorRef('xp'),fixture.prior.floor,p.next.floor);assert.equal(a.inspectPending(a.owner,'xp').outcome,'held');assert.throws(()=>approve(a,'xp'),/Exact current/);git(a,'update-ref',a.testPaths.floorRef('xp'),p.next.floor,fixture.prior.floor);
 approve(a,'xp',p);const v=state(a,'xp');assert.equal(v.descriptor.receipt,fixture.prior.receipt);assert.equal(v.descriptor.revision,4);assert.equal(v.head,p.next.head);assert.equal(v.floor,p.next.floor);assert.equal(v.descriptor.sequence,fixture.prior.sequence+1);assert.equal(witness(a,'xp').adjudications.at(-1).kind,'exact-current-repair');assert.equal(state(a,'iv').descriptor.revision,5);
});
