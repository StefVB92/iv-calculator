// D10 isolated end-to-end check, no real remote or credentials.
// Historical source bytes are exact fixtures. New data is explicitly synthetic.
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {ivReviewArgs,configuration,readIVSnapshot} from './approved-source.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {sha256,LEGACY} from '../iv-maintenance/core.mjs';
import {rev5ReviewFixture} from '../i19-source/announced-availability.mjs';
import {preparePausedRev5,verifyPausedPackage,prepareMetadataUpdate} from '../i19-source/rev5-paused-package.mjs';
import {PIN} from '../i19-source/rev5-reconciliation.mjs';
import {maintenanceGitStore} from './git-store.mjs';
import {runMaintenanceCycle} from './run-cycle.mjs';
import {runOwnerCheck} from './owner-check.mjs';
import {ownerEvents} from './owner-reports.mjs';
import {BASE_RAW,LEGACY1_RAW} from '../xp-maintenance/contract.mjs';
import * as xp from '../xp-maintenance/core.mjs';

const root=mkdtempSync(join(tmpdir(),'i19-d10-'));after(()=>rmSync(root,{recursive:true,force:true}));
const repo=join(root,'local.git'),app=join(root,'checkout'),source=join(root,'source');
for(const dir of [repo,app,source])mkdirSync(dir);
const git=(cwd,...args)=>execFileSync('git',['-C',cwd,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
git(repo,'init','--bare','-q');
for(const dir of [app,source]){git(dir,'init','-q');git(dir,'config','user.name','Local D10 test');git(dir,'config','user.email','i19@example.invalid');}
git(app,'remote','add','origin',repo);
const paths=process.env.IV_MIGRATION_PATHS?JSON.parse(process.env.IV_MIGRATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/old-gm.json','rev5-review/new-gm.json','rev5-review/old-pokemon.js','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const bytes=paths.map(p=>readFileSync(p)),[old,live,,gm,,cpms,license]=bytes,key=Buffer.alloc(32,13);
const now=Date.parse('2026-12-24T10:00:00Z'),clock=()=>now;
writeFileSync(join(app,LEGACY),live);writeFileSync(join(app,xp.LEGACY),BASE_RAW);writeFileSync(join(app,xp.LEGACY1),LEGACY1_RAW);writeFileSync(join(app,'unrelated.txt'),'retained');
git(app,'add','.');git(app,'commit','-qm','Exact local legacy fixture');
for(const ref of ['main','pokemon-data','xp-data','rocket-data'])git(app,'push','origin','HEAD:refs/heads/'+ref);
const head=ref=>git(repo,'rev-parse','refs/heads/'+ref),baseline=head('main');
const store=maintenanceGitStore(app,'iv',key,{clock}),xpStore=maintenanceGitStore(app,'xp',key,{clock});
const registryBytes=Buffer.from(JSON.stringify(rev5ReviewFixture(old,live)));
const migration=preparePausedRev5({bytes,registryBytes,trustedSha256:sha256(registryBytes),key,clock,isolated:true});
const options={activationApproved:true,gate:()=>true};
const pkg=()=>verifyPausedPackage(store.read(),key,{now});
mkdirSync(join(source,'src/data'),{recursive:true});mkdirSync(join(source,'src/js/pokemon'),{recursive:true});
writeFileSync(join(source,'LICENSE'),license);writeFileSync(join(source,'src/js/pokemon/Pokemon.js'),cpms);
function snapshot(raw){writeFileSync(join(source,'src/data/gamemaster.min.json'),raw);git(source,'add','.');git(source,'commit','-qm','Local fixture','--allow-empty');return pinnedSource(source,git(source,'rev-parse','HEAD'),now)}
let sourceReads=0;const dispatches=[];
const run=(kind,s,gate=true)=>runMaintenanceCycle('iv',{store,key,request:{kind,...(kind==='enable'?{enableApproved:true}:{})},now,clock,activationApproved:true,
 readReviewArgs:inputs=>{sourceReads++;return ivReviewArgs({...inputs,snapshot:s,clock})}},
 {readGate:()=>gate,notifyTimeline:async db=>dispatches.push(db)});
let publishedHead;
test('exact migration and daily source no-op through native store; no revision, notice or Timeline dispatch',async()=>{
 const initial=store.commit(store.head(),migration,options);
 assert.equal(head('pokemon-data'),initial);assert.equal(pkg().raw,live.toString());assert.equal(pkg().record.enabled,false);
 assert.equal((await run('enable')).status,'enable');
 const s=snapshot(gm),result=await run('daily',s);
 assert.equal(result.status,'unchanged');assert.equal(result.published,false);assert.equal(pkg().manifest.version,5);
 assert.equal(pkg().record.daily.complete,true);assert.equal(pkg().raw,live.toString());
 assert.equal((await run('daily',s)).status,'not-due');assert.equal(sourceReads,1);
 assert.deepEqual(dispatches,[]);assert.deepEqual(ownerEvents('iv',store.read(),key,{now}),[]);
});
test('synthetic ordinary stats update: exact source, atomic Git revision 6, private report, one Timeline signal',async()=>{
 const next=JSON.parse(gm);next.timestamp='2026-12-24 09:00:00';next.pokemon.find(p=>p.speciesId==='arbok').baseStats.atk+=1;
 const result=await run('manual',snapshot(Buffer.from(JSON.stringify(next))));
 assert.equal(result.published,true);assert.deepEqual(dispatches,['iv']);const v=pkg();publishedHead=head('pokemon-data');
 assert.equal(v.manifest.version,6);assert.equal(v.availabilityRevision,2);
 assert.equal(JSON.parse(v.raw).data.groups.flatMap(g=>g.forms).find(f=>f.id==='arbok').stats[0],168);
 assert.equal(v.metadata.entries.find(e=>e.id==='mega:froslass_mega').status,'announced');
 const events=ownerEvents('iv',store.read(),key,{now}),event=events.find(e=>e.eventId==='iv:published:6');assert(event?.report);
 const report=JSON.parse(event.report.raw);assert.equal(report.before.revision,5);assert.equal(report.after.revision,6);assert.equal(report.inloop,true);
 assert(report.derived.some(r=>r.id==='form:arbok'));assert.equal(event.report.sha256,sha256(event.report.raw));
 const deliveries=[];await runOwnerCheck({database:'iv',store,key,now,due:false,deadlineMinute:600,delivery:{deliver:async(e,c)=>{deliveries.push({e,c});return {status:'delivered'}}}});
 assert(deliveries.some(({e,c})=>e.eventId==='iv:published:6'&&c===publishedHead&&e.report.sha256===event.report.sha256));
 const publicManifest=JSON.parse(git(repo,'show',publishedHead+':manifest.json'));assert.equal(publicManifest.contentHistory,undefined);assert.equal(publicManifest.version,6);
});
test('new unreviewed identity holds last working data and does not dispatch; disabled cycle does not fetch',async()=>{
 const next=JSON.parse(gm);next.timestamp='2026-12-24 09:01:00';next.pokemon.find(p=>p.speciesId==='arbok').baseStats.atk+=1;
 const p=structuredClone(next.pokemon.find(x=>x.speciesId==='arbok'));p.speciesId='arbok_i19_test';p.speciesName='Arbok (I19 Test)';p.tags=[];next.pokemon.push(p);
 const before=pkg().raw,result=await run('manual',snapshot(Buffer.from(JSON.stringify(next))));
 assert.equal(result.status,'blocked');assert.equal(result.published,false);assert.equal(pkg().raw,before);assert.equal(pkg().manifest.version,6);assert.deepEqual(dispatches,['iv']);
 assert(ownerEvents('iv',store.read(),key,{now}).some(e=>e.kind==='blocked'));
 const calls=sourceReads;assert.equal((await run('pause')).status,'pause');assert.equal((await run('manual')).status,'paused');assert.equal(sourceReads,calls);
});
test('XP on hold and Rocket/production-like refs entirely unaffected by IV lifecycle',async()=>{
 await assert.rejects(configuration('xp'),/held/);
 for(const ref of ['main','xp-data','rocket-data'])assert.equal(head(ref),baseline);
 assert.equal(xpStore.read()[xp.LEGACY],BASE_RAW);
 assert.equal(xpStore.read()[xp.LEGACY1],LEGACY1_RAW);
 assert.equal(git(repo,'show',head('pokemon-data')+':unrelated.txt'),'retained');
});

// Optional hosted read-only intake smoke test. Never substitutes new upstream
// content for the exact reviewed Rev5 baseline or writes to GitHub.
if(process.env.I19_D10_READ_LIVE_IV==='1')test('actual native PvPoke HTTPS Git clone, license and exact current no-op',()=>{
 const snapshot=readIVSnapshot();
 assert.equal(snapshot.commit,PIN.newSource);assert.equal(snapshot.gameMasterBlob,PIN.newGM);assert.equal(snapshot.cpmsBlob,PIN.newCPM);
 const v=verifyPausedPackage(migration,key,{now:Date.now()});
 const r=ivReviewArgs({database:v.raw,metadata:v.metadataRaw,snapshot});
 assert.equal(r.kind,'metadata');
 const p=prepareMetadataUpdate({files:migration,key,expectedReceipt:v.receipt,reviewArgs:r.reviewArgs,isolated:true});
 assert.equal(p.status,'unchanged');assert.equal(p.files,null);
 console.log('Verified current PvPoke '+snapshot.commit+'; no IV content change');
});
