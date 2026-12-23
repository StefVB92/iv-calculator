import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildDatabase} from '../update-pokemon-data.mjs';
import {candidate,gitBlob,sha256,semantic,migrate,plan,previewPreparedIV} from '../iv-maintenance/core.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {reviewedPolicy} from '../iv-maintenance/reviewed-evidence.mjs';
import {previewAvailability,rev5ReviewFixture,formFingerprint} from './announced-availability.mjs';
import {reviewIntegratedIV} from './integrated-iv-preparation.mjs';
import {PIN} from './rev5-reconciliation.mjs';

const paths=process.env.IV_PREPARATION_PATHS?JSON.parse(process.env.IV_PREPARATION_PATHS):['iv-baseline.json','rev5-review/iv-rev5.json','rev5-review/new-gm.json','rev5-review/new-pokemon.js','rev5-review/LICENSE'];
const [old,live,gm,cpms,license]=paths.map(p=>readFileSync(p));
const now=Date.parse('2026-12-23T08:00:00.000Z'),later=Date.parse('2027-01-10T09:00:00.000Z');
const bytes=o=>Buffer.from(JSON.stringify(o)),db=JSON.parse(live),original=JSON.parse(gm);
const binding=s=>({commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob});
const priorRegistry=bytes(rev5ReviewFixture(old,live));
const priorReview=previewAvailability({priorRaw:old,candidateRaw:live,registryBytes:priorRegistry,trustedSha256:sha256(priorRegistry),now});
const priorSidecarBytes=bytes(priorReview.metadata);
const dir=mkdtempSync(join(tmpdir(),'i19-preparation-'));
after(()=>rmSync(dir,{recursive:true,force:true}));
function git(...args){return execFileSync('git',['-C',dir,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();}
git('init','-q');git('config','user.name','I19 Test');git('config','user.email','i19-test@example.invalid');
mkdirSync(join(dir,'src/data'),{recursive:true});mkdirSync(join(dir,'src/js/pokemon'),{recursive:true});
writeFileSync(join(dir,'LICENSE'),license);
function snapshot(g,when=now,cpm=cpms){writeFileSync(join(dir,'src/data/gamemaster.min.json'),bytes(g));writeFileSync(join(dir,'src/js/pokemon/Pokemon.js'),cpm);git('add','.');git('commit','-qm','Synthetic test snapshot','--allow-empty');return pinnedSource(dir,git('rev-parse','HEAD'),when);}
const unchanged=snapshot({...original,timestamp:'2026-12-23 01:50:00'});
const additions=structuredClone(original);
additions.timestamp='2026-12-23 01:51:00';
// Fictional forms are synthetic test identities only; never actual announcements.
const form={...structuredClone(original.pokemon.find(p=>p.speciesId==='arbok')),speciesId:'arbok_i19_test',speciesName:'Arbok (I19 Test)',released:false,tags:[]};
const mega={...structuredClone(original.pokemon.find(p=>p.speciesId==='arbok')),speciesId:'arbok_mega',speciesName:'Arbok (Mega)',released:false,tags:['mega']};
additions.pokemon.push(form,mega);
additions.pokemon.find(p=>p.speciesId==='froslass_mega').released=false;
const nextSnapshot=snapshot(additions);
const newIds=['form:arbok_i19_test','mega:arbok_mega'];
const allAnnounced=['mega:froslass_mega',...newIds];
function projection(s,ids=allAnnounced){const x=buildDatabase(db,JSON.parse(s.gm),s.cpms.toString(),binding(s),{announcedIds:ids});return x===db?live:bytes(x);}
const projected=projection(nextSnapshot);
const actualSource='https://pokemongo.com/news/i19-synthetic-release-test-only';
function evidence(s,{release=[],reviewedAt='2026-12-23T08:00:00.000Z'}={}){return bytes({schema:1,primary:{repository:'https://github.com/pvpoke/pvpoke.git',rights:'reviewed',reviewedAt},releases:release.map(id=>({...binding(s),id,region:'BE',source:actualSource,effectiveAt:'2027-01-09T14:00:00.000Z',reviewedAt,status:'released'})),cpms:[]});}
function docFor(s,raw=live,ids=[]){const d=rev5ReviewFixture(old,live);d.priorBlob=PIN.newDBBlob;d.candidateBlob=gitBlob(raw);d.source=binding(s);for(const id of ids)d.records.push({...d.records[0],id,dataHash:formFingerprint(raw,id),announcement:'https://pokemongo.com/news/i19-synthetic-announcement-test-only',conditions:'Synthetic test only'});return d;}
function request(s=nextSnapshot,d=docFor(s,projected,newIds),opts={}){
 const registryBytes=bytes(d),evidenceBytes=evidence(s);
 return {priorRaw:live,snapshot:s,priorSidecarBytes,trustedPriorSha256:priorReview.metadataSha256,registryBytes,trustedSha256:sha256(registryBytes),evidenceBytes,trustedEvidenceSha256:sha256(evidenceBytes),clock:()=>now,...opts};
}
const r=reviewIntegratedIV(request());
test('explicit reviewed false-flag normal + Mega included, existing announced Mega retained',()=>{assert.deepEqual(r.delta.additions.sort(),newIds.sort());const result=JSON.parse(r.candidateRaw);assert.equal(result.version,6);assert(result.megaForms.some(p=>p.id==='arbok_mega'));assert(result.megaForms.some(p=>p.id==='froslass_mega'));assert(result.data.groups.some(g=>g.forms.some(f=>f.id==='arbok_i19_test')));assert.equal(r.availability.metadata.entries.length,3);assert(r.availability.metadata.entries.every(e=>e.status==='announced'));assert.equal(r.rankChecks,3);assert.equal(r.productionWrite,false);assert.equal(r.sourceAdmitted,false);});
test('raw pinned source flags were never mutated',()=>{assert.equal(JSON.parse(nextSnapshot.gm).pokemon.find(p=>p.speciesId==='froslass_mega').released,false);assert.equal(JSON.parse(nextSnapshot.gm).pokemon.find(p=>p.speciesId==='arbok_mega').released,false);});
test('legacy released-only generator does not accept withdrawn false flag',()=>assert.throws(()=>buildDatabase(db,additions,cpms.toString(),binding(nextSnapshot)),/Existing Mega disappeared/));
test('ordinary legacy generator ignores false-flag rows when existing data stays present',()=>{const g=structuredClone(additions);g.pokemon.find(p=>p.speciesId==='froslass_mega').released=true;const x=buildDatabase(db,g,cpms.toString(),{});assert.equal(semantic(x),semantic(db));});
test('unchanged semantic data accepts freshly verified source while preserving historical exact bytes',()=>{const x=reviewIntegratedIV(request(unchanged,docFor(unchanged)));assert.equal(x.contentChanged,false);assert(x.candidateRaw.equals(live));assert.deepEqual(x.source,binding(unchanged));assert.equal(x.availability.metadataOnly,true);assert.equal(x.availability.metadata.entries[0].status,'announced');});
test('empty prior metadata cannot skip inherited Froslass review',()=>assert.throws(()=>reviewIntegratedIV(request(unchanged,docFor(unchanged),{priorSidecarBytes:null,trustedPriorSha256:null})),/inherited baseline/));
test('missing announced entry cannot silently disappear',()=>{const d=docFor(nextSnapshot,projected,newIds);d.records=d.records.filter(r=>r.id!=='mega:froslass_mega');assert.throws(()=>reviewIntegratedIV(request(nextSnapshot,d)),/Existing Mega disappeared/);});
test('unreviewed false-flag row not included despite existence upstream',()=>{const raw=projection(nextSnapshot,['mega:froslass_mega','form:arbok_i19_test']);const x=reviewIntegratedIV(request(nextSnapshot,docFor(nextSnapshot,raw,['form:arbok_i19_test'])));assert.deepEqual(x.delta.additions,['form:arbok_i19_test']);assert(!JSON.parse(x.candidateRaw).megaForms.some(f=>f.id==='arbok_mega'));});
test('unreviewed actual released addition is blocked',()=>{const g=structuredClone(additions);g.pokemon.find(p=>p.speciesId==='arbok_mega').released=true;const s=snapshot(g);const raw=projection(s,['mega:froslass_mega']);assert.throws(()=>reviewIntegratedIV(request(s,docFor(s,raw))),/Missing or unexpected/);});
test('wrong exact form fingerprint blocked',()=>{const d=docFor(nextSnapshot,projected,newIds);d.records[1].dataHash='0'.repeat(64);assert.throws(()=>reviewIntegratedIV(request(nextSnapshot,d)),/exact form/);});
test('current source registry mismatch blocked even if legacy bytes unchanged',()=>{const d=docFor(unchanged);d.source.commit='0'.repeat(40);assert.throws(()=>reviewIntegratedIV(request(unchanged,d)),/Current review source mismatch/);});
test('trusted availability and evidence digests independently required',()=>{assert.throws(()=>reviewIntegratedIV(request(nextSnapshot,undefined,{trustedSha256:'0'.repeat(64)})),/Untrusted availability/);assert.throws(()=>reviewIntegratedIV(request(nextSnapshot,undefined,{trustedEvidenceSha256:'0'.repeat(64)})),/Untrusted evidence/);});
test('unrecognized source rights denied',()=>{const e=JSON.parse(evidence(nextSnapshot));e.primary.rights='pending';const b=bytes(e);assert.throws(()=>reviewIntegratedIV(request(nextSnapshot,undefined,{evidenceBytes:b,trustedEvidenceSha256:sha256(b)})),/Source rights review missing/);});
test('same-byte snapshot without authenticated Git object denied',()=>{assert.throws(()=>reviewIntegratedIV(request({...nextSnapshot})),/same-commit provenance/);});
test('stale snapshot denied',()=>assert.throws(()=>reviewIntegratedIV(request(nextSnapshot,undefined,{clock:()=>now+16*60*1000})),/Stale source/));
test('source expiration during review fails closed',()=>{let calls=0;assert.throws(()=>reviewIntegratedIV(request(nextSnapshot,undefined,{clock:()=>++calls<3?now:now+16*60*1000})),/expired during review/);});
test('mutated source bytes denied',()=>{const s={...nextSnapshot,gm:Buffer.concat([nextSnapshot.gm,Buffer.from(' ')])};assert.throws(()=>reviewIntegratedIV(request(s)),/upstream blobs/);});
test('unsupported allowlisted identity fails rather than silently ignoring',()=>{const d=docFor(nextSnapshot,projected,newIds);d.records.push({...d.records[0],id:'mega:not_present'});assert.throws(()=>reviewIntegratedIV(request(nextSnapshot,d)),/identity absent or unsupported/);});
test('shadow change remains held separately, not silently admitted as announced',()=>{const g=structuredClone(additions);g.shadowPokemon.push('arbok_i19_test');const s=snapshot(g);const raw=projection(s);assert.throws(()=>reviewIntegratedIV(request(s,docFor(s,raw,newIds))),/Other changes require existing gates/);});
test('unverified CPM change remains blocked',()=>{const c=cpms.toString().replace(/var cpms\s*=\s*(\[[\s\S]*?\]);/,(_,a)=>{const arr=JSON.parse(a);arr[0]*=.999;return 'var cpms = '+JSON.stringify(arr)+';'});const s=snapshot(additions,now,Buffer.from(c));assert.throws(()=>reviewIntegratedIV(request(s)),/Unverified CPM change/);});
const actual=snapshot(original,later);
function releasedRecord(){const d=docFor(actual);const e=d.records[0];e.status='available';e.reviewedAt='2027-01-10T09:00:00.000Z';e.actualRelease={source:actualSource,observedAt:'2027-01-09T14:00:00.000Z'};return d;}
function promotion(e){const b=bytes(e);return request(actual,releasedRecord(),{clock:()=>later,evidenceBytes:b,trustedEvidenceSha256:sha256(b)});}
test('date passage alone does not promote under integrated updater',()=>{const d=docFor(actual);const b=evidence(actual);const x=reviewIntegratedIV(request(actual,d,{clock:()=>later,evidenceBytes:b,trustedEvidenceSha256:sha256(b)}));assert.equal(x.availability.metadata.entries[0].status,'announced');assert.equal(x.availability.awaitingActualRelease[0].reviewDue,true);});
test('actual metadata claim cannot bypass independent available gate',()=>assert.throws(()=>reviewIntegratedIV(promotion(JSON.parse(evidence(actual)))),/Independent actual-release gate refused/));
const positive=()=>JSON.parse(evidence(actual,{release:['mega:froslass_mega'],reviewedAt:'2027-01-10T09:00:00.000Z'}));
test('synthetic independent actual-release review permits metadata-only promotion',()=>{const x=reviewIntegratedIV(promotion(positive()));assert(x.candidateRaw.equals(live));assert.equal(x.availability.metadata.entries[0].status,'available');assert.equal(x.productionWrite,false);});
test('wrong region, official URL or observed time in separate receipt denied',()=>{for(const [key,value] of [['region','US'],['source','https://pokemongo.com/news/wrong-test'],['effectiveAt','2027-01-09T13:30:00.000Z']]){const e=positive();e.releases[0][key]=value;assert.throws(()=>reviewIntegratedIV(promotion(e)),/Independent actual-release gate refused/);}});
test('unpublishable preparation cannot forge an existing B9 candidate proof',()=>{const key=Buffer.alloc(32,7),files=migrate(old.toString(),key,{expectedBlob:PIN.oldDBBlob,now,activationApproved:true});const enabled=plan({files,key,request:{kind:'enable',enableApproved:true},now,activationApproved:true,globalStop:false});Object.assign(files,enabled.files);const forged={status:'candidate',database:JSON.parse(r.candidateRaw),provenance:{checkedAt:new Date(now).toISOString()}};assert.throws(()=>plan({files,key,request:{kind:'manual'},now,activationApproved:true,globalStop:false,sourceResult:forged}),/Candidate validation missing/);});
test('legacy actual release candidate retains same gate and cannot approve announced Mega',()=>{const policy=reviewedPolicy(evidence(unchanged),{trustedSha256:sha256(evidence(unchanged)),clock:()=>now});assert.throws(()=>candidate(JSON.parse(old),unchanged,{...policy,now}),/Unverified release: mega:froslass_mega/);});
test('synthetic source must not impersonate exact Rev5 migration pin',()=>{const d=rev5ReviewFixture(old,live);d.source=binding(unchanged);const b=bytes(d);assert.throws(()=>reviewIntegratedIV(request(unchanged,d,{priorRaw:old,priorSidecarBytes:null,trustedPriorSha256:null,registryBytes:b,trustedSha256:sha256(b),legacyRev5Raw:live})),/Exact Rev5 bootstrap pins required/);});
// Hosted check uses the real Git tree and exact historical SHA. The local
// fixture above tests the same data/logic and the rejection of a synthetic pin.
if(process.env.IV_PREPARATION_SOURCE_DIR)test('actual pinned Rev5 migration review preserves original legacy bytes',()=>{const s=pinnedSource(process.env.IV_PREPARATION_SOURCE_DIR,PIN.newSource,now),d=rev5ReviewFixture(old,live),b=bytes(d);const x=reviewIntegratedIV(request(s,d,{priorRaw:old,priorSidecarBytes:null,trustedPriorSha256:null,registryBytes:b,trustedSha256:sha256(b),legacyRev5Raw:live}));assert(x.candidateRaw.equals(live));assert.equal(x.migrationReview.legacyBlob,PIN.newDBBlob);assert.equal(x.migrationReview.activationApproved,false);assert.deepEqual(x.delta.additions,['mega:froslass_mega']);assert.equal(x.availability.metadata.entries[0].status,'announced');});
