import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {ivReviewArgs,configuration} from './approved-source.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {sha256,LEGACY} from '../iv-maintenance/core.mjs';
import {rev5ReviewFixture} from '../i19-source/announced-availability.mjs';
import {preparePausedRev5,verifyPausedPackage,prepareIVRuntime,prepareMetadataUpdate,prepareContentUpdate} from '../i19-source/rev5-paused-package.mjs';
import {runIVCycle} from './run-cycle.mjs';
const paths=process.env.IV_MIGRATION_PATHS?JSON.parse(process.env.IV_MIGRATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/old-gm.json','rev5-review/new-gm.json','rev5-review/old-pokemon.js','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const bytes=paths.map(p=>readFileSync(p)),[old,live,,gm,,cpms,license]=bytes,key=Buffer.alloc(32,13),now=Date.parse('2026-12-24T10:00:00Z'),clock=()=>now;
const registryBytes=Buffer.from(JSON.stringify(rev5ReviewFixture(old,live)));
const packageFiles=preparePausedRev5({bytes,registryBytes,trustedSha256:sha256(registryBytes),key,clock,isolated:true});
const v=verifyPausedPackage(packageFiles,key,{now});
const dir=mkdtempSync(join(tmpdir(),'i19-real-input-'));after(()=>rmSync(dir,{recursive:true,force:true}));
function git(...args){return execFileSync('git',['-C',dir,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()}
git('init','-q');git('config','user.name','Local I19 Test');git('config','user.email','i19@example.invalid');mkdirSync(join(dir,'src/data'),{recursive:true});mkdirSync(join(dir,'src/js/pokemon'),{recursive:true});writeFileSync(join(dir,'LICENSE'),license);writeFileSync(join(dir,'src/js/pokemon/Pokemon.js'),cpms);
function snapshot(g=gm){writeFileSync(join(dir,'src/data/gamemaster.min.json'),g);git('add','.');git('commit','-qm','Local input fixture','--allow-empty');return pinnedSource(dir,git('rev-parse','HEAD'),now)}
function read(s){return ivReviewArgs({database:v.raw,metadata:v.metadataRaw,snapshot:s,clock})}
test('exact Rev5 source inputs remain no-op after paused migration, exact bytes and announcement retained',()=>{const r=read(snapshot());assert.equal(r.kind,'metadata');const p=prepareMetadataUpdate({files:packageFiles,key,expectedReceipt:v.receipt,reviewArgs:r.reviewArgs,clock,isolated:true});assert.equal(p.status,'unchanged');assert.equal(p.files,null);assert.equal(packageFiles[LEGACY],live.toString());assert.equal(v.metadata.entries[0].status,'announced')});
test('synthetic ordinary numerical change flows through existing package gate as one content revision',()=>{const g=JSON.parse(gm);g.timestamp='2026-12-24 09:00:00';g.pokemon.find(p=>p.speciesId==='arbok').baseStats.atk+=1;const r=read(snapshot(Buffer.from(JSON.stringify(g))));assert.equal(r.kind,'content');const p=prepareContentUpdate({files:packageFiles,key,expectedReceipt:v.receipt,reviewArgs:r.reviewArgs,clock,isolated:true});const next=verifyPausedPackage(p.files,key,{now});assert.equal(next.manifest.version,6);assert.equal(next.metadata.entries[0].status,'announced');assert.equal(JSON.parse(next.raw).data.groups.flatMap(x=>x.forms).find(x=>x.id==='arbok').stats[0],168);});
test('unreviewed released form remains blocked, does not create database',()=>{const g=JSON.parse(gm);g.timestamp='2026-12-24 09:00:00';const p=structuredClone(g.pokemon.find(p=>p.speciesId==='arbok'));p.speciesId='arbok_i19_test';p.speciesName='Arbok (I19 Test)';p.tags=[];g.pokemon.push(p);assert.throws(()=>read(snapshot(Buffer.from(JSON.stringify(g)))),/Independent release review required|Invalid|mapping|Anomal|removal/i)});
test('XP automatic source cannot enter writer while evidence is held',async()=>{await assert.rejects(configuration('xp'),/held/);assert.equal(typeof (await configuration('iv')).readReviewArgs,'function')});
