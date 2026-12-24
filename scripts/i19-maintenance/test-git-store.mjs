import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {maintenanceGitStore} from './git-store.mjs';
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
test('stop at final gate preserves latest valid XP package',()=>{
 const files=xs.read();const paused=xp.plan({files,key,request:{kind:'pause'},now,activationApproved:true,globalStop:false});let calls=0;assert.throws(()=>xs.commit(x,paused.files,{...opts,gate:()=>++calls===1}));assert.equal(head('xp-data'),x);assert.equal(xp.verify(xs.read(),key).manifest.version,4);
});
test('competing valid successor is not overwritten',()=>{
 const paused=xp.plan({files:xs.read(),key,request:{kind:'pause'},now,activationApproved:true,globalStop:false});let calls=0,other;assert.throws(()=>xs.commit(x,paused.files,{...opts,gate:()=>{if(++calls===2){other=git(dir,'commit-tree',git(dir,'rev-parse',x+'^{tree}'),'-p',x,'-m','Concurrent valid successor');git(dir,'push','origin',`${other}:refs/heads/xp-data`);}return true;}}));assert.equal(head('xp-data'),other);
});
test('main, Rocket and unrelated files entirely unchanged',()=>{
 assert.equal(head('main'),start);assert.equal(head('rocket-data'),start);assert.equal(head('pokemon-data'),i);for(const b of ['pokemon-data','xp-data'])assert.equal(git(repo,'show',`${b}:keep.txt`),'unrelated');assert.equal(git(repo,'show','xp-data:'+IV_LEGACY),live.toString().trim());assert.equal(git(repo,'show','pokemon-data:'+xp.LEGACY),BASE_RAW.trim());
});
