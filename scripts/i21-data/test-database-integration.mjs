import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {readFixture} from './fixture-inputs.mjs';
import {assembleDatabase} from './assemble-database.mjs';
import {validateEvolutionIntelligence} from './contract.mjs';
import {gitBlob} from '../iv-maintenance/core.mjs';

const [dir,output,sourceRoot='.']=process.argv.slice(2);
const inputs=readFixture(dir),now=Date.parse('2026-12-26T11:00:00Z');
const old=JSON.parse(inputs.databaseBytes),before=Buffer.from(inputs.databaseBytes);
const r=assembleDatabase(inputs,{now}),db=r.database,ext=db.data.evolutionIntelligence;
let checks=0;
function check(fn){fn();checks++}
const copy=x=>JSON.parse(JSON.stringify(x));
const newIds=new Set(['spewpa','cosmog','cosmoem']);
check(()=>assert.equal(db.schema,old.schema));
check(()=>assert.equal(db.version,6));
check(()=>assert.equal(old.version,5));
check(()=>assert.deepEqual(inputs.databaseBytes,before));
check(()=>assert.deepEqual(db.data.source,old.data.source));
check(()=>assert.deepEqual(db.data.cpms,old.data.cpms));
check(()=>assert.deepEqual(db.megaForms,old.megaForms));
check(()=>assert.deepEqual(db.data.groups.filter(g=>!g.forms.some(f=>newIds.has(f.id))),old.data.groups));
check(()=>assert.equal(db.data.groups.length,old.data.groups.length+3));
check(()=>assert.equal(db.data.groups.flatMap(g=>g.forms).length,old.data.groups.flatMap(g=>g.forms).length+3));
check(()=>assert.equal(ext.edges.length,756));
check(()=>assert.equal(ext.edges.filter(e=>e.condition).length,157));
check(()=>assert.equal(ext.identities.filter(id=>id.startsWith('vivillon')).length,1));
check(()=>assert.deepEqual(ext.edges.filter(e=>e.from==='spewpa'),[{from:'spewpa',to:'vivillon',evidence:'https://pokemongo.com/news/vivillon-launch-postcard-feature'}]));
check(()=>assert.deepEqual(ext.reviewedReleases.map(f=>f.id),[...newIds]));
check(()=>assert(!Object.values(ext.ranking).flat().some(row=>newIds.has(row.id))));
check(()=>assert.deepEqual(r.availability.entries,JSON.parse(inputs.availabilityBytes).entries));
check(()=>assert.equal(r.availability.version,6));
check(()=>assert.equal(r.availability.databaseBlob,gitBlob(r.databaseBytes)));
check(()=>assert.equal(JSON.stringify(JSON.parse(r.databaseBytes)),r.databaseBytes.toString()));
check(()=>assert(r.databaseBytes.length<4000000));
check(()=>assert.equal(validateEvolutionIntelligence(old),null));
// Verify original app engine, distinct from generation's embedded engine.
const engineRaw=readFileSync(join(sourceRoot,'pvp-engine.js'));
check(()=>assert.equal(gitBlob(engineRaw),'35a58a2bf9d0d3a9690b9274e80b37d19089dba5'));
const engineContext={};runInNewContext(engineRaw.toString(),engineContext);
for(const cap of [500,1500,2500]){
 const original=old.data.rank1[cap],index=db.data.rank1[cap];
 check(()=>assert.deepEqual(Object.fromEntries(Object.entries(index).map(([k,ids])=>[k,ids.filter(id=>!newIds.has(id))]).filter(([,ids])=>ids.length)),original));
 for(const f of db.data.groups.flatMap(g=>g.forms).filter(f=>newIds.has(f.id))){
   const expected=Array.from(engineContext.IVPvP.rank(f.stats,db.data.cpms,cap)).filter(row=>row.rank===1).map(row=>row.id).sort((a,b)=>a-b);
   const actual=Object.entries(index).filter(([,ids])=>ids.includes(f.id)).map(([k])=>Number(k)).sort((a,b)=>a-b);
   check(()=>assert.deepEqual(actual,expected));
 }
}
// Existing v1.9.8 B3 reader as shipped, not a rewritten compatibility mock.
const htmlRaw=readFileSync(join(sourceRoot,'index.html')),html=htmlRaw.toString();
check(()=>assert.equal(gitBlob(htmlRaw),'c2020aa6911144395e58c9aa218d07bb854fa551'));
const slice=(a,b)=>{const x=html.indexOf(a),y=html.indexOf(b,x+a.length);assert(x>=0&&y>x);return html.slice(x,y)};
const base={schema:1,version:1,simulated:false,data:JSON.parse(html.match(/let PVP_DATA=(\{[^\n]*\});/)[1]),megaForms:JSON.parse(html.match(/let RAID_MEGA_FORMS=(\[[^\n]*\]);/)[1])};
const core=slice('const RAID_CATCH_EXCEPTIONS=','function raidCatchForm(')+slice('const DB_TYPES=','const DB_BASE=');
const runtime=new Function('initial',core+slice('// N24: compare and commit','async function databaseInstall(')+`
 let current=initial,raw=JSON.stringify(initial);
 const localStorage={getItem:()=>raw,setItem:(key,value)=>{raw=value}};
 return {chooseDatabase,validateDatabase,raidBuildGroups,
  install:(candidate,baseline)=>databaseInstallProtected('cache',current,baseline,chooseDatabase,d=>{current=d},candidate),
  state:()=>({current,raw}),
  restore:(baseline)=>databaseStoredSnapshot('cache',baseline,chooseDatabase)};
`)(old);
check(()=>assert.equal(runtime.validateDatabase(db,base),db));
check(()=>assert.equal(runtime.chooseDatabase(old,db,base),db));
check(()=>assert.equal(runtime.raidBuildGroups(db.data.groups,db.megaForms).length,db.data.groups.length));
check(()=>assert.equal(runtime.install(db,base),'updated'));
check(()=>assert.equal(runtime.state().raw,r.databaseBytes.toString()));
check(()=>assert.equal(runtime.install(db,base),'unchanged'));
check(()=>assert.deepEqual(runtime.restore(base),db));
check(()=>assert.throws(()=>runtime.chooseDatabase(db,old,base),/older revision/));
check(()=>{const altered=copy(db);altered.data.evolutionIntelligence.ranking[500][0].score-=0.1;assert.throws(()=>runtime.chooseDatabase(db,altered,base),/new revision/)});
const oldAvailability=new Function(slice('async function availabilityFor(','async function loadAvailability(')+'return availabilityFor;')();
const oldStatus=await oldAvailability(db,r.availabilityBytes.toString());
check(()=>assert.equal(oldStatus.get('mega:froslass_mega'),'announced'));
// Reject malformed or dangling extension content; old-compatible base remains safe.
const rejects=mutate=>{const wrong=copy(db);mutate(wrong.data.evolutionIntelligence);assert.throws(()=>validateEvolutionIntelligence(wrong,r.availability))};
check(()=>rejects(e=>{e.ranking[500][0].score=101}));
check(()=>rejects(e=>{e.ranking[500][1].rank=1}));
check(()=>rejects(e=>{e.ranking[500][0].id='unmapped_form'}));
check(()=>rejects(e=>{e.variants[0].ivId='unmapped_form'}));
check(()=>rejects(e=>{e.edges.push({from:'ivysaur',to:'bulbasaur'})}));
check(()=>rejects(e=>{e.edges.push({from:'bulbasaur',to:'ivysaur_shadow'})}));
check(()=>rejects(e=>{e.edges.push({from:'tyrogue',to:'unmapped_form'})}));
check(()=>rejects(e=>{e.edges.push(e.edges[0])}));
check(()=>rejects(e=>{e.reviewedReleases[0].evidence=[e.reviewedReleases[0].evidence[0]]}));
check(()=>rejects(e=>{e.identities.push('froslass_mega')}));
const again=assembleDatabase(inputs,{now});
check(()=>assert.deepEqual(again.databaseBytes,r.databaseBytes));
check(()=>assert.deepEqual(again.availabilityBytes,r.availabilityBytes));
if(output){mkdirSync(output,{recursive:true});writeFileSync(join(output,'pokemon-database-v1.json'),r.databaseBytes);writeFileSync(join(output,'availability.json'),r.availabilityBytes)}
console.log(JSON.stringify({checks,revision:db.version,groups:db.data.groups.length,forms:db.data.groups.flatMap(g=>g.forms).length,identityCount:ext.identities.length,edges:ext.edges.length,conditions:ext.edges.filter(e=>e.condition).length,rankings:Object.values(ext.ranking).reduce((n,rows)=>n+rows.length,0),rankIndexChecks:9,databaseBytes:r.databaseBytes.length,oldBytes:inputs.databaseBytes.length,dbBlob:gitBlob(r.databaseBytes),dbSha256:createHash('sha256').update(r.databaseBytes).digest('hex'),availabilityBlob:gitBlob(r.availabilityBytes)},null,2));
