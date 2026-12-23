import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {LEGACY,MANIFEST,STATE,STATUS,sha256,gitBlob,verify as oldVerify} from '../iv-maintenance/core.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {rev5ReviewFixture} from './announced-availability.mjs';
import {PIN} from './rev5-reconciliation.mjs';
import {AVAILABILITY,MODE,preparePausedRev5,verifyPausedPackage,prepareMetadataUpdate,previewExactRecovery,checkPreparedFiles} from './rev5-paused-package.mjs';
import {TEST_REF,pausedLocalStore} from './rev5-paused-local-store.mjs';

const paths=process.env.IV_MIGRATION_PATHS?JSON.parse(process.env.IV_MIGRATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/old-gm.json','rev5-review/new-gm.json','rev5-review/old-pokemon.js','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const bytes=paths.map(p=>readFileSync(p)),[old,live,,newGM,,newCPM,license]=bytes;
const t=Date.parse('2026-12-23T08:00:00.000Z'),later=Date.parse('2027-01-10T09:00:00.000Z'),key=Buffer.alloc(32,13),encode=o=>Buffer.from(JSON.stringify(o));
const fixture=()=>rev5ReviewFixture(old,live),registryBytes=encode(fixture());
const opts={bytes,registryBytes,trustedSha256:sha256(registryBytes),key,clock:()=>t,isolated:true};
const files=preparePausedRev5(opts),v=verifyPausedPackage(files,key,{now:t});
const first=v.manifest.availabilityHistory[0],sourceURL='https://pokemongo.com/news/i19-synthetic-actual-test-only';
const root=mkdtempSync(join(tmpdir(),'i19-paused-package-test-'));after(()=>rmSync(root,{recursive:true,force:true}));
function git(dir,...args){return execFileSync('git',['-C',dir,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
function init(dir){mkdirSync(dir,{recursive:true});git(dir,'init','-q');git(dir,'config','user.name','I19 Test');git(dir,'config','user.email','i19-test@example.invalid');}
const upstream=join(root,'upstream');init(upstream);mkdirSync(join(upstream,'src/data'),{recursive:true});mkdirSync(join(upstream,'src/js/pokemon'),{recursive:true});writeFileSync(join(upstream,'src/data/gamemaster.min.json'),newGM);writeFileSync(join(upstream,'src/js/pokemon/Pokemon.js'),newCPM);writeFileSync(join(upstream,'LICENSE'),license);git(upstream,'add','.');git(upstream,'commit','-qm','Synthetic source identity; test only');
const syntheticCommit=git(upstream,'rev-parse','HEAD');
const source=(when=later)=>pinnedSource(upstream,syntheticCommit,when);
const binding=s=>({commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob});
function sourceEvidence(s,{release=false,reviewedAt=new Date(later).toISOString()}={}){return {schema:1,primary:{repository:'https://github.com/pvpoke/pvpoke.git',rights:'reviewed',reviewedAt},releases:release?[{...binding(s),id:'mega:froslass_mega',region:'BE',source:sourceURL,effectiveAt:'2027-01-09T14:00:00.000Z',reviewedAt,status:'released'}]:[],cpms:[]};}
function args({promote=false,release=promote,reviewedAt=new Date(later).toISOString(),when=later,modify=()=>{}}={}){
 const s=source(when),d=fixture();d.source=binding(s);d.priorBlob=PIN.newDBBlob;
 if(promote){d.records[0].status='available';d.records[0].reviewedAt=reviewedAt;d.records[0].actualRelease={source:sourceURL,observedAt:'2027-01-09T14:00:00.000Z'};}
 modify(d);
 const rb=encode(d),eb=encode(sourceEvidence(s,{release,reviewedAt}));
 return {snapshot:s,registryBytes:rb,trustedSha256:sha256(rb),evidenceBytes:eb,trustedEvidenceSha256:sha256(eb)};
}
function update(reviewArgs=args({promote:true}),overrides={}){return prepareMetadataUpdate({files,key,expectedReceipt:v.receipt,reviewArgs,clock:()=>later,isolated:true,...overrides});}
const next=update(),n=verifyPausedPackage(next.files,key,{now:later});
const second=n.manifest.availabilityHistory[1];

test('exact live Rev5 legacy bytes and immutable historical copy retained',()=>{assert.equal(gitBlob(files[LEGACY]),PIN.newDBBlob);assert.equal(files[LEGACY],live.toString());assert.equal(files[v.manifest.file],live.toString());assert.equal(v.record.revision,5);});
test('migration remains paused, no content revision, notices or activation',()=>{assert.equal(v.manifest.mode,MODE);assert.equal(v.manifest.publishedAt,null);assert.equal(v.record.enabled,false);assert.equal(v.record.genuineChanges,0);assert.deepEqual(v.record.notices,[]);assert.equal(v.availabilityRevision,1);assert.equal(v.manifest.provenance.reviewProof,'historical-pins');});
test('initial metadata label Announced, not proof of actual availability',()=>{assert.equal(v.metadata.entries[0].id,'mega:froslass_mega');assert.equal(v.metadata.entries[0].status,'announced');assert.equal(v.metadata.entries[0].actualRelease,null);assert.equal(first.source.commit,PIN.newSource);assert.equal(first.evidenceSha256,null);});
test('metadata and current pointer and immutable history bound to authenticated state',()=>{assert.equal(files[AVAILABILITY],files[first.file]);assert.equal(first.sha256,sha256(files[AVAILABILITY]));assert.equal(v.record.availabilityHash,first.sha256);assert.equal(v.record.manifestHash,sha256(files[MANIFEST]));});
test('legacy B9 verifier refuses schema 2 paused draft',()=>assert.throws(()=>oldVerify(files,key)));
test('migration requires explicit isolated mode and correct key',()=>{assert.throws(()=>preparePausedRev5({...opts,isolated:false}),/Only isolated/);assert.throws(()=>preparePausedRev5({...opts,key:Buffer.alloc(31)}),/state key/);});
test('historical bytes altered or wrong registry digest denied',()=>{const bad=[...bytes];bad[1]=Buffer.concat([bad[1],Buffer.from(' ')]);assert.throws(()=>preparePausedRev5({...opts,bytes:bad}),/Pinned Rev5/);assert.throws(()=>preparePausedRev5({...opts,trustedSha256:'0'.repeat(64)}),/Untrusted review/);});
test('incomplete source evidence cannot masquerade as authenticated review',()=>assert.throws(()=>preparePausedRev5({...opts,evidenceBytes:Buffer.from('{}')}),/Incomplete exact Git/));
test('wrong state key, tampered encrypted state denied',()=>{assert.throws(()=>verifyPausedPackage(files,Buffer.alloc(32,11),{now:t}));const e=JSON.parse(files[STATE]);const data=Buffer.from(e.data,'base64');data[0]^=1;e.data=data.toString('base64');assert.throws(()=>verifyPausedPackage({...files,[STATE]:JSON.stringify(e)},key,{now:t}));});
test('altered manifest and immutable DB copy denied',()=>{const m=JSON.parse(files[MANIFEST]);m.version=6;assert.throws(()=>verifyPausedPackage({...files,[MANIFEST]:JSON.stringify(m)},key,{now:t}));assert.throws(()=>verifyPausedPackage({...files,[v.manifest.file]:'{}'},key,{now:t}),/immutable legacy/);});
test('stale status or current availability bytes rejected',()=>{assert.throws(()=>verifyPausedPackage({...files,[STATUS]:'{}'},key,{now:t}),/Status\/state/);assert.throws(()=>verifyPausedPackage({...files,[AVAILABILITY]:'{}'},key,{now:t}),/Current metadata/);});
test('missing immutable metadata and extra path rejected',()=>{const bad={...files};delete bad[first.file];assert.throws(()=>verifyPausedPackage(bad,key,{now:t}),/Immutable metadata/);assert.throws(()=>verifyPausedPackage({...files,'extra.json':'{}'},key,{now:t}),/Unexpected or missing/);});
test('trusted receipt rejects otherwise valid older or unrelated package',()=>{assert.throws(()=>verifyPausedPackage(files,key,{now:later,expectedReceipt:n.receipt}),/Trusted package receipt/);assert.equal(verifyPausedPackage(next.files,key,{now:later,expectedReceipt:n.receipt}).receipt,n.receipt);});
test('exact recovery only preserves current verified receipt; no unauthenticated rollback',()=>{const recovery=previewExactRecovery({backup:next.files,key,expectedReceipt:n.receipt,now:later});assert.deepEqual(recovery.files,next.files);assert.equal(recovery.productionWrite,false);assert.throws(()=>previewExactRecovery({backup:files,key,expectedReceipt:n.receipt,now:later}),/Trusted package receipt/);assert.throws(()=>previewExactRecovery({backup:files,key,now:later}),/Trusted current recovery/);});
test('corrupt backup and tampered current receipt rejected by recovery',()=>{assert.throws(()=>previewExactRecovery({backup:{...next.files,[AVAILABILITY]:'{}'},key,expectedReceipt:n.receipt,now:later}),/Current metadata/);});
test('synthetic actual evidence increments availability revision only, with exact change report',()=>{assert.equal(next.status,'review-only');assert.equal(next.availabilityRevision,2);assert.equal(n.record.revision,5);assert.equal(n.record.genuineChanges,0);assert.equal(next.files[LEGACY],files[LEGACY]);assert.equal(n.manifest.file,v.manifest.file);assert.equal(n.metadata.entries[0].status,'available');assert.equal(next.changes[0].before.status,'announced');assert.equal(next.changes[0].after.status,'available');assert.equal(n.manifest.availabilityHistory[0].sha256,first.sha256);assert.deepEqual(n.record.notices,[{id:'availability:2',kind:'review',ack:false}]);assert.equal(n.record.enabled,false);});
test('old availability bytes immutable and current pointer advanced',()=>{assert.equal(next.files[first.file],files[first.file]);assert.equal(next.files[AVAILABILITY],next.files[second.file]);assert.equal(second.sha256,sha256(next.files[AVAILABILITY]));assert.equal(second.evidenceSha256.length,64);});
test('date passage alone produces no new revision, report or write',()=>{const r=update(args());assert.equal(r.status,'unchanged');assert.equal(r.files,null);assert.equal(r.availabilityRevision,1);assert.deepEqual(r.changes,[]);});
test('review timestamp-only change does not churn availability revision',()=>{const r=update(args({modify:d=>d.records[0].reviewedAt=new Date(later).toISOString()}));assert.equal(r.status,'unchanged');assert.equal(r.files,null);});
test('false promotion without separate actual release receipt denied',()=>assert.throws(()=>update(args({promote:true,release:false})),/Independent actual-release/));
test('metadata update bound to authoritative current receipt',()=>assert.throws(()=>update(args({promote:true}),{expectedReceipt:n.receipt}),/Trusted package receipt/));
test('silent regression from Available to Announced denied',()=>assert.throws(()=>update(args({modify:d=>d.records[0].reviewedAt=new Date(later).toISOString()}),{files:next.files,expectedReceipt:n.receipt}),/silently regress/));
test('immutable historical metadata tamper denied even when latest pointer unchanged',()=>assert.throws(()=>verifyPausedPackage({...next.files,[first.file]:'{}'},key,{now:later}),/Immutable metadata/));
test('cloning exact draft cannot fabricate a prepared transaction authority',()=>{assert.throws(()=>checkPreparedFiles({...files},key,t),/Unverified or stale package plan/);assert.equal(checkPreparedFiles(files,key,t).receipt,v.receipt);assert.throws(()=>checkPreparedFiles(next.files,key,later,null),/Unverified or stale/);});
const storage=join(root,'storage');init(storage);writeFileSync(join(storage,LEGACY),live);git(storage,'add',LEGACY);git(storage,'commit','-qm','Exact legacy Rev5');git(storage,'branch',TEST_REF.replace('refs/heads/',''));let clock=t;const store=pausedLocalStore(storage,key,{clock:()=>clock}),h=store.head();
test('local migration gate stop leaves original one-file ref unchanged',()=>{assert.throws(()=>store.commit(h,files,{isolated:true,gate:()=>false}),/Stopped/);assert.equal(store.head(),h);assert.deepEqual(Object.keys(store.read()),[LEGACY]);});
let h1,h2;
test('atomic migration installs all seven package files under exact lease',()=>{h1=store.commit(h,files,{isolated:true,gate:()=>true});assert.equal(git(storage,'rev-parse',h1+'^'),h);assert.equal(verifyPausedPackage(store.read(),key,{now:t}).receipt,v.receipt);assert.equal(git(storage,'show',h+':'+LEGACY),live.toString().trimEnd());});
test('stale lease and reuse of copied migration plan denied',()=>{assert.throws(()=>store.commit(h,files,{isolated:true,gate:()=>true}),/lease/);assert.throws(()=>store.commit(h1,{...files},{isolated:true,gate:()=>true}),/Unverified or stale/);assert.equal(store.head(),h1);});
test('atomic metadata-only update and state/history preserved; stopped attempt no ref change',()=>{clock=later;assert.throws(()=>store.commit(h1,next.files,{isolated:true,gate:()=>false}),/Stopped/);assert.equal(store.head(),h1);h2=store.commit(h1,next.files,{isolated:true,gate:()=>true});assert.equal(git(storage,'rev-parse',h2+'^'),h1);assert.equal(verifyPausedPackage(store.read(),key,{now:later}).receipt,n.receipt);assert.equal(store.read(h1)[first.file],store.read(h2)[first.file]);assert.equal(store.read(h2)[LEGACY],store.read(h1)[LEGACY]);});
test('old package from retained Git commit cannot replace current receipt',()=>{assert.throws(()=>previewExactRecovery({backup:store.read(h1),key,expectedReceipt:n.receipt,now:later}),/Trusted package receipt/);assert.equal(previewExactRecovery({backup:store.read(h2),key,expectedReceipt:n.receipt,now:later}).receipt,n.receipt);});
test('remote added after initialization fails closed',()=>{git(storage,'remote','add','forbidden','https://example.invalid/repo.git');try{assert.throws(()=>store.head(),/Remote forbidden/)}finally{git(storage,'remote','remove','forbidden');}});
test('valid current package cannot be replaced by older recovery',()=>assert.throws(()=>store.restoreExact(h2,files,{expectedReceipt:v.receipt,isolated:true,gate:()=>true}),/Current valid package/));
test('exact-current recovery restores corrupt metadata as direct successor without revision churn',()=>{
 // Fault injection in the disposable local repository, not a supported writer.
 git(storage,'checkout','-q',TEST_REF.replace('refs/heads/',''));writeFileSync(join(storage,AVAILABILITY),'{}');git(storage,'add',AVAILABILITY);git(storage,'commit','-qm','Synthetic metadata corruption');
 const corrupt=store.head();assert.throws(()=>verifyPausedPackage(store.read(),key,{now:later}),/Current metadata/);
 assert.throws(()=>store.restoreExact(corrupt,files,{expectedReceipt:n.receipt,isolated:true,gate:()=>true}),/Trusted package receipt/);
 assert.throws(()=>store.restoreExact(corrupt,next.files,{expectedReceipt:n.receipt,isolated:true,gate:()=>false}),/Stopped/);assert.equal(store.head(),corrupt);
 const repaired=store.restoreExact(corrupt,next.files,{expectedReceipt:n.receipt,isolated:true,gate:()=>true});
 assert.equal(git(storage,'rev-parse',repaired+'^'),corrupt);assert.equal(verifyPausedPackage(store.read(),key,{now:later}).receipt,n.receipt);
 assert.equal(store.read()[LEGACY],live.toString());assert.equal(store.read()[first.file],files[first.file]);assert.equal(store.read()[second.file],next.files[second.file]);
});
test('ref race in final write gate cannot overwrite another valid Git successor',()=>{
 const d=join(root,'race');init(d);writeFileSync(join(d,LEGACY),live);git(d,'add',LEGACY);git(d,'commit','-qm','Exact legacy Rev5');git(d,'branch',TEST_REF.replace('refs/heads/',''));
 let when=t;const local=pausedLocalStore(d,key,{clock:()=>when});const start=local.head(),a=local.commit(start,files,{isolated:true,gate:()=>true});when=later;
 const competing=git(d,'commit-tree',git(d,'rev-parse',a+'^{tree}'),'-p',a,'-m','Competing isolated successor');
 assert.throws(()=>local.commit(a,next.files,{isolated:true,gate:()=>{git(d,'update-ref',TEST_REF,competing,a);return true;}}),/Local Git operation failed: update-ref/);
 assert.equal(local.head(),competing);assert.equal(verifyPausedPackage(local.read(),key,{now:later}).receipt,v.receipt);
});
if(process.env.IV_MIGRATION_SOURCE_DIR)test('hosted actual pinned Git review generates paused package without reconstructing Rev5',()=>{const snap=pinnedSource(process.env.IV_MIGRATION_SOURCE_DIR,PIN.newSource,t),eb=encode(sourceEvidence(snap,{reviewedAt:new Date(t).toISOString()}));const p=preparePausedRev5({...opts,snapshot:snap,evidenceBytes:eb,trustedEvidenceSha256:sha256(eb)});const q=verifyPausedPackage(p,key,{now:t});assert.equal(q.manifest.provenance.reviewProof,'authenticated-git-review');assert.equal(q.manifest.availabilityHistory[0].source.commit,PIN.newSource);assert.equal(q.record.enabled,false);assert.equal(p[LEGACY],live.toString());assert.equal(q.metadata.entries[0].status,'announced');});
