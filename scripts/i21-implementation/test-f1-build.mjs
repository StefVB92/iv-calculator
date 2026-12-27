import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {assembleDatabase} from '../i21-data/assemble-database.mjs';
import {readFixture} from '../i21-data/fixture-inputs.mjs';
import '../../pvp-engine.js';

const [snapshot,oldHTML]=process.argv.slice(2);
if(!snapshot||!oldHTML)throw Error('Usage: node scripts/i21-implementation/test-f1-build.mjs PINNED_SNAPSHOT_DIR PRODUCTION_B3_HTML');
const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),old=fs.readFileSync(oldHTML,'utf8');
const read=p=>fs.readFileSync(p,'utf8');
const bytes=read('test-i21-data/pokemon-database-v1.json'),availability=read('test-i21-data/availability.json'),db=JSON.parse(bytes),av=JSON.parse(availability);
const legacy=JSON.parse(read(snapshot+'/db.json')),assembled=assembleDatabase(readFixture(snapshot),{now:Date.parse('2026-12-26T11:00:00Z')});
const hash=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
let count=0;const eq=(a,b)=>{assert.deepEqual(a,b);count++},ok=x=>{assert.ok(x);count++},throws=(fn,rx)=>{assert.throws(fn,rx);count++};
const slice=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a+'/'+b);return s.slice(i,j)};
const literal=(s,p)=>JSON.parse(s.split('\n').find(l=>l.startsWith(p)).slice(p.length,-1));
eq(hash(old),'c2020aa6911144395e58c9aa218d07bb854fa551');
eq(bytes,assembled.databaseBytes.toString());eq(availability,assembled.availabilityBytes.toString());
eq(hash(bytes),'2a0f02ae0d947d93e4b7f324048026ec6b5d8c9f');eq(hash(availability),'301c2014f4c0a9609ad0df92dca0602f2672935c');
const embedded={schema:1,version:6,simulated:false,data:literal(html,'let PVP_DATA='),megaForms:literal(html,'let RAID_MEGA_FORMS=')};
eq(JSON.stringify(embedded),bytes);eq(literal(html,'const IV_EMBEDDED_AVAILABILITY='),av);
ok(html.includes('const DB_BASE={schema:1,version:6,simulated:false,data:PVP_DATA,megaForms:RAID_MEGA_FORMS};'));
eq(JSON.parse(read('pvp-data.json')),db.data);
ok(!html.includes('/pokemon-data/pokemon-database-v1.json')&&!html.includes('/pokemon-data/availability.json'));
const root='https://raw.githack.com/StefVB92/iv-calculator/IMMUTABLE/index.html';
for(const [name,path] of [['DB_URL','pokemon-database-v1.json'],['AVAILABILITY_URL','availability.json']]){
 const line=html.split('\n').find(l=>l.startsWith('const '+name+'='));
 eq(new Function('location',line+'return '+name)({href:root}),root.replace('index.html','test-i21-data/'+path));
}
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){if(m[1].includes('ld+json'))JSON.parse(m[2]);else new Function(m[2]);count++}
new Function(sw);count++;
const validWorker=new Function(slice(sw,'function validBuildHTML(','\nasync function ')+'return validBuildHTML')();
const build=Number(html.match(/^const BUILD=(\d+);$/m)[1]);ok(validWorker(html,'1.9.9',build,1));ok(!validWorker(html,'1.9.8',3,1));ok(sw.includes('const FORCED=false;'));
const core=s=>slice(s,'const RAID_CATCH_EXCEPTIONS=','function raidCatchForm(')+slice(s,'const DB_TYPES=','const DB_BASE=');
const oldCore=new Function(core(old)+'return {chooseDatabase,raidBuildGroups}')();
eq(oldCore.chooseDatabase(legacy,db,legacy),db); // old production reader accepts unknown extension
ok(oldCore.raidBuildGroups(db.data.groups,db.megaForms).flatMap(g=>g.forms).some(f=>f.id==='froslass_mega'));
const app=new Function('DB_BASE','IVPvP',core(html)+'return {chooseDatabase,validateDatabase,raidBuildGroups}')(embedded,globalThis.IVPvP);
eq(app.chooseDatabase(legacy,embedded,legacy),embedded);
throws(()=>app.chooseDatabase(embedded,legacy,embedded),/older revision/);
const model=globalThis.IVPvP.evolutionModel(embedded.data,new Map(av.entries.map(r=>[r.id,r.status])));
ok(model.hasExtension);ok(model.identities.size===1560);
ok(model.reachable('frigibax').some(r=>r.id==='baxcalibur'));ok(model.reachable('poltchageist').some(r=>r.id==='sinistcha'));
ok(Array.from(model.identities.keys()).some(id=>model.performance(id,1500)?.rank===1));
const rt=new Function('DB_BASE','IVPvP','IV_EMBEDDED_AVAILABILITY','crypto',core(html)+`
 let dbCurrent=DB_BASE,availabilityGeneration=0,applied=null,network=null,dbMigrationReady=false;
 const DB_CACHE_KEY='protected',DB_LEGACY_CACHE_KEY='legacy',AVAILABILITY_CACHE='availability',AVAILABILITY_URL='test',map=new Map(),localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},navigator={locks:{request:async(k,fn)=>fn()}};
 let status='',notices=0;const dbAssistantOpen=()=>false,dbActivate=d=>dbCurrent=d,setDatabaseStatus=(id,m)=>status=m,seedDatabaseNotice=()=>notices++,dbApplyAvailability=m=>applied=m;
 const fetch=async()=>{if(network===null)throw Error('offline');return {ok:true,text:async()=>network}};
 `+slice(html,'async function availabilityFor(','function pvpInstallCatalog(')+slice(html,'async function loadAvailability(','const DB_URL=')+slice(html,'// N24: compare and commit','async function dbCheck(')+slice(html,'function dbRestore()','dbRestore();')+`
 return {map,restore:dbRestore,load:loadAvailability,prepare:dbPrepareStorage,migrate:databaseMigrate,network:x=>network=x,reset:()=>applied=null,state:()=>({dbCurrent,applied,status,notices})}
 `)(embedded,globalThis.IVPvP,av,webcrypto);
await rt.load(false);eq(rt.state().applied.get('mega:froslass_mega'),'announced');
rt.map.set('availability',JSON.stringify({...av,version:5}));rt.reset();await rt.load(false);eq(rt.state().applied.get('mega:froslass_mega'),'announced');
rt.reset();await rt.load(true);eq(rt.state().applied.get('mega:froslass_mega'),'announced');
rt.network(availability);await rt.load(true);eq(rt.map.get('availability'),availability);
rt.map.set('protected',JSON.stringify(legacy));rt.restore();eq(rt.state().dbCurrent.version,6);eq(rt.state().status,'');await rt.prepare();eq(rt.state().dbCurrent.version,6);
rt.map.delete('protected');rt.map.set('legacy',JSON.stringify(legacy));eq(await rt.migrate('protected','legacy',embedded,app.chooseDatabase,embedded),false);eq(rt.map.get('protected'),bytes);eq(rt.map.get('legacy'),JSON.stringify(legacy));
for(const [key,prefix] of [['settings','const SETTINGS_KEY='],['XP','const XP_DB_URL='],['Rocket','const ROCKET_DB_URL=']]){const a=html.split('\n').find(l=>l.startsWith(prefix)),b=old.split('\n').find(l=>l.startsWith(prefix));if(a&&b&&key!=='settings')eq(a,b)}
console.log(count+'/'+count+' F1 targeted build, baseline, legacy-reader, offline-availability and endpoint checks passed (simulated storage/worker validation)');
