import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {LEGACY,MANIFEST,sha256,gitBlob,semantic} from '../iv-maintenance/core.mjs';
import {buildDatabase} from '../update-pokemon-data.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {rev5ReviewFixture,formFingerprint} from './announced-availability.mjs';
import {PIN} from './rev5-reconciliation.mjs';
import {AVAILABILITY,preparePausedRev5,verifyPausedPackage,prepareIVRuntime,prepareContentUpdate,prepareMetadataUpdate,previewSemanticRecovery,prepareSemanticRecovery,previewExactRecovery} from './rev5-paused-package.mjs';
import {ownerEvents,derivedIV} from '../i19-maintenance/owner-reports.mjs';
import {TEST_REF,pausedLocalStore} from './rev5-paused-local-store.mjs';

const paths=process.env.IV_MIGRATION_PATHS?JSON.parse(process.env.IV_MIGRATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/old-gm.json','rev5-review/new-gm.json','rev5-review/old-pokemon.js','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const bytes=paths.map(p=>readFileSync(p)),[old,live,,newGM,,newCPM,license]=bytes;
const t=Date.parse('2026-12-23T08:00:00.000Z'),later=Date.parse('2027-01-10T09:00:00.000Z'),key=Buffer.alloc(32,18),encode=o=>Buffer.from(JSON.stringify(o));
const fixture=()=>rev5ReviewFixture(old,live),registryBytes=encode(fixture());
const files=preparePausedRev5({bytes,registryBytes,trustedSha256:sha256(registryBytes),key,clock:()=>t,isolated:true}),v=verifyPausedPackage(files,key,{now:t});
const root=mkdtempSync(join(tmpdir(),'i19-content-transaction-test-'));after(()=>rmSync(root,{recursive:true,force:true}));
function git(dir,...args){return execFileSync('git',['-C',dir,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
function init(dir){mkdirSync(dir,{recursive:true});git(dir,'init','-q');git(dir,'config','user.name','I19 Test');git(dir,'config','user.email','i19-test@example.invalid');}
const upstream=join(root,'upstream');init(upstream);mkdirSync(join(upstream,'src/data'),{recursive:true});mkdirSync(join(upstream,'src/js/pokemon'),{recursive:true});writeFileSync(join(upstream,'src/js/pokemon/Pokemon.js'),newCPM);writeFileSync(join(upstream,'LICENSE'),license);
const gm=JSON.parse(newGM),g=structuredClone(gm),ordinary=structuredClone(g.pokemon.find(p=>p.speciesId==='arbok'));
g.timestamp='2026-12-23 01:51:00';
// Synthetic forms only. Nothing about these IDs is a real announcement.
g.pokemon.push({...ordinary,speciesId:'arbok_i19_content_test',speciesName:'Arbok (I19 Content Test)',released:false,tags:[]},{...ordinary,speciesId:'arbok_mega',speciesName:'Arbok (Mega)',released:false,tags:['mega']});
g.pokemon.find(p=>p.speciesId==='froslass_mega').released=false;
function commitSource(data){writeFileSync(join(upstream,'src/data/gamemaster.min.json'),encode(data));git(upstream,'add','.');git(upstream,'commit','-qm','Synthetic source identity; test only','--allow-empty');return git(upstream,'rev-parse','HEAD');}
const sc=commitSource(g),scActual=commitSource({...g,pokemon:g.pokemon.map(p=>p.speciesId==='froslass_mega'?{...p,released:true}:p)});
const snapshot=(id=sc,now=t)=>pinnedSource(upstream,id,now),binding=s=>({commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob});
const ids=['form:arbok_i19_content_test','mega:arbok_mega'],all=['mega:froslass_mega',...ids],actualURL='https://pokemongo.com/news/i19-content-synthetic-actual-test-only';
function ev(s,when,actual=false){return encode({schema:1,primary:{repository:'https://github.com/pvpoke/pvpoke.git',rights:'reviewed',reviewedAt:new Date(when).toISOString()},releases:actual?[{...binding(s),id:'mega:froslass_mega',region:'BE',source:actualURL,effectiveAt:'2027-01-09T14:00:00.000Z',reviewedAt:new Date(when).toISOString(),status:'released'}]:[],cpms:[]});}
function docFor(s,base,records,when,{promote=false}={}){
 const b=JSON.parse(base),list=structuredClone(records);
 if(promote){const r=list.find(r=>r.id==='mega:froslass_mega');r.status='available';r.reviewedAt=new Date(when).toISOString();r.actualRelease={source:actualURL,observedAt:'2027-01-09T14:00:00.000Z'};}
 const projected=buildDatabase(b,JSON.parse(s.gm),s.cpms.toString(),binding(s),{announcedIds:list.filter(r=>r.status==='announced').map(r=>r.id)});
 const raw=projected===b?Buffer.from(base):encode(projected);
 for(const r of list)r.dataHash=formFingerprint(raw,r.id);
 const d={schema:1,priorBlob:gitBlob(base),candidateBlob:gitBlob(raw),region:'BE',source:binding(s),records:list};
 const rb=encode(d),eb=ev(s,when,promote);
 return {args:{snapshot:s,registryBytes:rb,trustedSha256:sha256(rb),evidenceBytes:eb,trustedEvidenceSha256:sha256(eb)},raw};
}
const announced=[...fixture().records,...ids.map(id=>({...fixture().records[0],id,announcement:'https://pokemongo.com/news/i19-content-synthetic-announcement-test-only',conditions:'Synthetic test only'}))];
const prepared=docFor(snapshot(),v.raw,announced,t),update=(opts={})=>prepareContentUpdate({files,key,expectedReceipt:v.receipt,reviewArgs:prepared.args,clock:()=>t,isolated:true,...opts});
const rev6=update(),six=verifyPausedPackage(rev6.files,key,{now:t});
const metaArgs=docFor(snapshot(scActual,later),six.raw,six.metadata.entries,later,{promote:true}).args;
const promoted=prepareMetadataUpdate({files:rev6.files,key,expectedReceipt:six.receipt,reviewArgs:metaArgs,clock:()=>later,isolated:true}),sixAvailable=verifyPausedPackage(promoted.files,key,{now:later});
const rocketDir=process.env.IV_CONTENT_ROCKET_DIR??'rocket-rev1-current',rocketRaw=readFileSync(join(rocketDir,'manifest.json')),manifest=JSON.parse(rocketRaw),payload=readFileSync(join(rocketDir,manifest.file));
assert.equal(gitBlob(rocketRaw),'920ae1e647bd687d691d2104a0b3ebf0e31a7565');assert.equal(gitBlob(payload),'7cd0d6cbd8abb96a2b248d3b89aa1d3dff0ac3ed');
const rocket={manifest,payload:payload.toString()},readRocket=()=>structuredClone(rocket);
const recArgs={files:promoted.files,key,expectedReceipt:sixAvailable.receipt,revision:5,readRocket,clock:()=>later,isolated:true};
const preview=previewSemanticRecovery(recArgs),rec=prepareSemanticRecovery({...recArgs,approval:preview.approval}),seven=verifyPausedPackage(rec.files,key,{now:later});
test('reviewed synthetic content increments legacy revision exactly once and contains both new forms',()=>{assert.equal(rev6.revision,6);assert.equal(six.manifest.version,6);assert.equal(six.availabilityRevision,2);assert.equal(six.record.genuineChanges,1);assert.deepEqual(rev6.report.delta.additions.slice().sort(),ids.slice().sort());assert.equal(rev6.rankChecks,3);assert.equal(six.record.enabled,false);assert.equal(six.manifest.publishedAt,null);});
test('actual exact old Rev5 bytes kept as immutable history; schema-1 legacy pointer valid',()=>{assert.equal(rev6.files[v.manifest.file],live.toString());assert.equal(gitBlob(rev6.files[v.manifest.file]),PIN.newDBBlob);assert.equal(JSON.parse(rev6.files[LEGACY]).schema,1);assert.equal(rev6.files[LEGACY],rev6.files[six.manifest.file]);assert.equal(six.manifest.contentHistory.length,2);});
test('exact old/new data changes and announced status report tracked',()=>{assert.equal(rev6.report.forms.length,2);for(const f of rev6.report.forms){assert.equal(f.before,null);assert(f.after.id);assert.equal(rev6.changes.find(r=>r.id===f.id).after.status,'announced');}assert.equal(rev6.report.cpms,null);assert.equal(six.metadata.entries.length,3);});
test('metadata is atomically bound to new content even though inherited status is unchanged',()=>{assert.equal(six.metadata.databaseBlob,gitBlob(six.raw));assert.equal(six.metadata.version,6);assert.equal(six.metadata.entries.find(r=>r.id==='mega:froslass_mega').status,'announced');assert.equal(six.manifest.availabilityHistory[1].databaseVersion,6);});
test('metadata-only update after content changes no IV bytes or genuine change count',()=>{assert.equal(sixAvailable.raw,six.raw);assert.equal(sixAvailable.manifest.version,6);assert.equal(sixAvailable.availabilityRevision,3);assert.equal(sixAvailable.record.genuineChanges,1);assert.equal(sixAvailable.metadata.entries.find(r=>r.id==='mega:froslass_mega').status,'available');});
test('semantic recovery preview exact older content, new revision and current Rocket proof',()=>{assert.equal(preview.current.revision,6);assert.equal(preview.proposed.revision,7);assert.equal(preview.historical.revision,5);assert.equal(preview.rocket.revision,1);assert.equal(preview.rocket.sha256,manifest.sha256);assert.deepEqual(preview.delta.removals.slice().sort(),ids.slice().sort());assert(preview.possiblyUnavailableFavorites.pvp.includes('arbok_i19_content_test'));assert(preview.possiblyUnavailableFavorites.raid.includes('arbok_mega'));});
test('approved recovery creates Rev7 semantically equal to Rev5, preserving current Available',()=>{assert.equal(seven.manifest.version,7);assert.equal(seven.availabilityRevision,4);assert.equal(seven.manifest.kind,'recovery');assert.equal(seven.manifest.recoveredFrom,5);assert.equal(semantic(JSON.parse(seven.raw)),semantic(JSON.parse(live)));assert.equal(seven.metadata.entries.length,1);assert.equal(seven.metadata.entries[0].status,'available');assert.equal(seven.record.genuineChanges,1);assert(seven.record.quarantine.includes(sha256(semantic(JSON.parse(six.raw)))));assert.equal(seven.record.enabled,false);});
test('recovery report explicitly removes only approved Announced test forms',()=>{assert.deepEqual(rec.changes.map(x=>x.id).sort(),ids.slice().sort());assert(rec.changes.every(x=>x.before.status==='announced'&&x.after===null));assert.equal(rec.report.forms.length,2);assert(rec.report.forms.every(x=>x.after===null));});
test('all content and metadata history remains byte-exact',()=>{assert.equal(rec.files[v.manifest.file],files[v.manifest.file]);assert.equal(rec.files[six.manifest.file],rev6.files[six.manifest.file]);for(const h of sixAvailable.manifest.availabilityHistory)assert.equal(rec.files[h.file],promoted.files[h.file]);assert.throws(()=>verifyPausedPackage({...rec.files,[six.manifest.file]:'{}'},key,{now:later}),/Immutable IV bytes/);});
test('wrong current receipt, missing historical revision and unchanged semantic recovery rejected',()=>{assert.throws(()=>previewSemanticRecovery({...recArgs,expectedReceipt:v.receipt}),/Trusted package receipt/);assert.throws(()=>previewSemanticRecovery({...recArgs,revision:4}),/Historical revision unavailable/);assert.throws(()=>previewSemanticRecovery({...recArgs,files:rec.files,expectedReceipt:seven.receipt}),/Semantic recovery is unchanged/);});
test('recovery requires explicit exact approval and current Rocket evidence',()=>{assert.throws(()=>prepareSemanticRecovery(recArgs),/approval missing or stale/);assert.throws(()=>prepareSemanticRecovery({...recArgs,approval:{...preview.approval,previewHash:'0'.repeat(64)}}),/approval missing or stale/);assert.throws(()=>previewSemanticRecovery({...recArgs,readRocket:()=>null}),/Missing Rocket snapshot/);assert.throws(()=>previewSemanticRecovery({...recArgs,readRocket:()=>({...rocket,payload:rocket.payload+' '})}),/Rocket integrity mismatch/);});
test('a different valid Rocket source receipt invalidates prepared approval',()=>{const different=structuredClone(rocket);different.manifest.source.jobId++;assert.throws(()=>prepareSemanticRecovery({...recArgs,readRocket:()=>different,approval:preview.approval}),/approval missing or stale/);});
test('explicit recovery cannot silently reintroduce a previously removed tracked form',()=>assert.throws(()=>previewSemanticRecovery({...recArgs,files:rec.files,expectedReceipt:seven.receipt,revision:6}),/reintroduces unreviewed tracked/));
test('ordinary automation cannot replay quarantined superseded content after recovery',()=>{const s=snapshot(scActual,later),records=[...seven.metadata.entries,...announced.filter(r=>ids.includes(r.id))],x=docFor(s,seven.raw,records,later,{promote:true});assert.throws(()=>prepareContentUpdate({files:rec.files,key,expectedReceipt:seven.receipt,reviewArgs:x.args,clock:()=>later,isolated:true}),/quarantined replay/);});
test('stale source, wrong review digest and unreviewed source identity refused',()=>{assert.throws(()=>update({clock:()=>t+16*60*1000}),/Stale source/);assert.throws(()=>update({reviewArgs:{...prepared.args,trustedSha256:'0'.repeat(64)}}),/Untrusted availability/);const s={...prepared.args.snapshot};assert.throws(()=>update({reviewArgs:{...prepared.args,snapshot:s}}),/same-commit provenance/);});
test('content plan cannot be treated as metadata-only update',()=>assert.throws(()=>prepareMetadataUpdate({files,key,expectedReceipt:v.receipt,reviewArgs:prepared.args,clock:()=>t,isolated:true}),/Not a metadata-only review/));
test('content history receipt rejects earlier otherwise valid package during corruption recovery',()=>{assert.throws(()=>previewExactRecovery({backup:rev6.files,key,expectedReceipt:seven.receipt,now:later}),/Trusted package receipt/);assert.equal(previewExactRecovery({backup:rec.files,key,expectedReceipt:seven.receipt,now:later}).revision,7);});
const storage=join(root,'storage');init(storage);writeFileSync(join(storage,LEGACY),live);git(storage,'add',LEGACY);git(storage,'commit','-qm','Exact legacy Rev5');git(storage,'branch',TEST_REF.replace('refs/heads/',''));let clock=t;const store=pausedLocalStore(storage,key,{clock:()=>clock}),h=store.head(),h5=store.commit(h,files,{isolated:true,gate:()=>true});
let h6,hMeta,h7;
test('expired source at final gate cannot write, then actual atomic Rev6 local transaction',()=>{assert.throws(()=>store.commit(h5,rev6.files,{isolated:true,gate:()=>{clock=t+16*60*1000;return true;}}),/Source\/recovery write fence refused/);assert.equal(store.head(),h5);clock=t;h6=store.commit(h5,rev6.files,{isolated:true,gate:()=>true});assert.equal(git(storage,'rev-parse',h6+'^'),h5);assert.equal(verifyPausedPackage(store.read(),key,{now:t}).receipt,six.receipt);});
test('new availability revision commits with same IV bytes after content write',()=>{clock=later;hMeta=store.commit(h6,promoted.files,{isolated:true,gate:()=>true});assert.equal(git(storage,'rev-parse',hMeta+'^'),h6);assert.equal(verifyPausedPackage(store.read(),key,{now:later}).receipt,sixAvailable.receipt);assert.equal(store.read(hMeta)[LEGACY],store.read(h6)[LEGACY]);});
test('Rocket changes before final lease fence block semantic recovery write',()=>{let changed=false;const reader=()=>{const x=readRocket();if(changed)x.manifest.source.jobId++;return x;};const plan=prepareSemanticRecovery({...recArgs,readRocket:reader,approval:preview.approval});assert.throws(()=>store.commit(hMeta,plan.files,{isolated:true,gate:()=>{changed=true;return true;}}),/Source\/recovery write fence refused/);assert.equal(store.head(),hMeta);});
test('explicit recovery stop leaves ref unchanged, then atomic Rev7 recovery',()=>{assert.throws(()=>store.commit(hMeta,rec.files,{isolated:true,gate:()=>false}),/Stopped/);assert.equal(store.head(),hMeta);h7=store.commit(hMeta,rec.files,{isolated:true,gate:()=>true});assert.equal(git(storage,'rev-parse',h7+'^'),hMeta);assert.equal(verifyPausedPackage(store.read(),key,{now:later}).receipt,seven.receipt);assert.equal(store.read()[v.manifest.file],live.toString());assert.equal(store.read()[six.manifest.file],six.raw);});
test('ordinary numeric change safely advances content while metadata rebind has no false status change',()=>{
 const numeric=structuredClone(gm);numeric.timestamp='2026-12-23 01:52:00';const p=numeric.pokemon.find(p=>p.speciesId==='bulbasaur');p.baseStats.atk++;
 const s=snapshot(commitSource(numeric)),d=docFor(s,v.raw,fixture().records,t);
 const r=update({reviewArgs:d.args}),q=verifyPausedPackage(r.files,key,{now:t});
 assert.deepEqual(r.report.delta.changes,['form:bulbasaur']);assert.equal(r.report.forms[0].before.stats[0]+1,r.report.forms[0].after.stats[0]);assert.equal(r.rankChecks,3);assert.deepEqual(r.changes,[]);assert.equal(q.availabilityRevision,2);assert.equal(q.metadata.databaseBlob,gitBlob(q.raw));assert.equal(q.metadata.entries[0].status,'announced');
});
test('recovery cannot remove an independently reviewed Available synthetic form',()=>{
 const data=structuredClone(g);data.pokemon.find(p=>p.speciesId==='arbok_mega').released=true;
 const s=snapshot(commitSource(data),later),d=docFor(s,six.raw,six.metadata.entries,later),registry=JSON.parse(d.args.registryBytes),entry=registry.records.find(r=>r.id==='mega:arbok_mega');
 entry.status='available';entry.reviewedAt=new Date(later).toISOString();entry.actualRelease={source:actualURL,observedAt:'2027-01-09T14:00:00.000Z'};
 const e=JSON.parse(ev(s,later));e.releases=[{...binding(s),id:entry.id,region:'BE',source:actualURL,effectiveAt:entry.actualRelease.observedAt,reviewedAt:entry.reviewedAt,status:'released'}];
 const rb=encode(registry),eb=encode(e),r=prepareMetadataUpdate({files:rev6.files,key,expectedReceipt:six.receipt,clock:()=>later,isolated:true,reviewArgs:{snapshot:s,registryBytes:rb,trustedSha256:sha256(rb),evidenceBytes:eb,trustedEvidenceSha256:sha256(eb)}});
 const q=verifyPausedPackage(r.files,key,{now:later});assert.equal(q.metadata.entries.find(x=>x.id===entry.id).status,'available');
 assert.throws(()=>previewSemanticRecovery({...recArgs,files:r.files,expectedReceipt:q.receipt}),/Available or unreviewed disappearance/);
});
test('recovery proof persists exact approved preview and favorite impact',()=>{const p=seven.manifest.contentHistory.at(-1).recoveryProof;assert.equal(sha256(JSON.stringify(p.preview)),p.approval.previewHash);assert.equal(p.preview.metadataSha256,seven.manifest.availabilityHistory.at(-1).sha256);assert(p.preview.possiblyUnavailableFavorites.pvp.includes('arbok_i19_content_test'));});
test('legacy B9 writer incompatible by design; no production refs or remote exist',()=>{assert.equal(git(storage,'remote'),'');assert.equal(seven.manifest.mode,'isolated-rev5-paused');assert.equal(seven.record.enabled,false);});

test('D9.3 IV full content and recovery owner reports include exact form, CP, Rank1 and provenance',()=>{
 const reports=ownerEvents('iv',rec.files,key,{now:later});const six=JSON.parse(reports.find(r=>r.eventId==='iv:published:6').report.raw),seven=JSON.parse(reports.find(r=>r.eventId==='iv:published:7').report.raw);
 assert.equal(six.before.revision,5);assert.equal(six.after.revision,6);assert.equal(six.inloop,true);assert.equal(six.report.forms.length,2);assert.equal(six.derived.length,2);assert.ok(six.derived.find(x=>x.id.startsWith('form:')).after.rank1[1500].length);assert.ok(six.derived.every(x=>Number.isInteger(x.after.raidCP[20].perfect)));assert.ok(six.provenance.source.commit);assert.equal(seven.inloop,false);assert.equal(seven.recoveredFrom,5);assert.equal(seven.derived.length,2);assert.ok(seven.derived.every(x=>x.after===null));assert.ok(!reports.some(r=>r.eventId==='iv:published:5'));
});

test('D9.3 raid CP follows catch-form mapping rather than fused or mega battle form',()=>{
 const old=JSON.parse(live),next=structuredClone(old),forms=next.data.groups.flatMap(g=>g.forms),base=forms.find(f=>f.id==='kyurem');base.stats[0]++;
 const changes=derivedIV(old,next),fused=changes.find(x=>x.id==='form:kyurem_black'),ordinary=changes.find(x=>x.id==='form:kyurem');assert.ok(fused&&ordinary);assert.equal(fused.after.catchId,'kyurem');assert.deepEqual(fused.after.raidCP,ordinary.after.raidCP);assert.deepEqual(fused.after.perfectCP,fused.before.perfectCP);
});

test('D9.4 enabled IV schedule and genuine source plan complete atomically',()=>{
 const enabled=prepareIVRuntime({files,key,request:{kind:'enable',enableApproved:true},now:t,activationApproved:true});const active=enabled.files;const reserved=prepareIVRuntime({files:active,key,request:{kind:'begin-daily'},now:t,activationApproved:true});const initial=verifyPausedPackage(reserved.files,key,{now:t});const proposal=prepareContentUpdate({files:reserved.files,key,expectedReceipt:initial.receipt,reviewArgs:prepared.args,clock:()=>t,isolated:true});const finished=prepareIVRuntime({files:reserved.files,key,request:{kind:'daily',attemptId:reserved.record.daily.pending},now:t,activationApproved:true,proposal:proposal.files,result:{status:'candidate'}});const final=verifyPausedPackage(finished.files,key,{now:t});assert.equal(finished.published,true);assert.equal(final.record.revision,6);assert.equal(final.record.enabled,true);assert.equal(final.record.daily.complete,true);assert.equal(final.manifest.contentHistory.length,2);
});
