import fs from 'node:fs';
import assert from 'node:assert/strict';
import {readFixture} from '../i21-data/fixture-inputs.mjs';
import {assembleDatabase} from '../i21-data/assemble-database.mjs';
import {attachEvolution} from '../i21-data/maintenance-projection.mjs';
import {validateEvolutionIntelligence} from '../i21-data/contract.mjs';
import {gitBlob} from '../iv-maintenance/core.mjs';
const [snapshot,priorFile]=process.argv.slice(2);if(!snapshot||!priorFile)throw Error('Usage: node scripts/i21-implementation/test-d2-integration.mjs SNAPSHOT_DIR APPROVED_C3_DB');
const fixture=readFixture(snapshot),prior=JSON.parse(fs.readFileSync(priorFile)),legacy=JSON.parse(fixture.databaseBytes),r=assembleDatabase(fixture,{now:Date.parse('2026-12-26T11:00:00Z')}),db=r.database;
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},ok=x=>{assert.ok(x);checks++},throws=(fn,rx)=>{assert.throws(fn,rx);checks++};const copy=structuredClone;
const old=prior.data.evolutionIntelligence,ext=db.data.evolutionIntelligence;
// Exact change: no other graph, performance, numeric or provenance change.
const changed=keys=>keys.filter(k=>JSON.stringify(prior.data[k])!==JSON.stringify(db.data[k]));
eq(changed(Object.keys(prior.data)),['evolutionIntelligence']);eq(Object.keys(old).filter(k=>JSON.stringify(old[k])!==JSON.stringify(ext[k])),['edges']);
eq(old.edges.filter(e=>!ext.edges.some(n=>JSON.stringify(n)===JSON.stringify(e))),[{from:'sinistcha',to:'poltchageist'}]);
eq(ext.edges.filter(e=>!old.edges.some(n=>JSON.stringify(n)===JSON.stringify(e))),[{from:'poltchageist',to:'sinistcha',evidence:'https://pokemongo.com/news/halloween-part-1-2025'}]);
eq(ext.edges.length,756);eq(r.availability.databaseBlob,gitBlob(r.databaseBytes));eq(db.version,6);
const numeric=copy(db);delete numeric.data.evolutionIntelligence;
const snap={commit:fixture.pins.commit,gm:fixture.gameMasterBytes,gameMasterBlob:fixture.pins.gameMaster,license:fixture.licenseBytes,licenseBlob:fixture.pins.license,rankings:Object.fromEntries(Object.entries(fixture.rankingBytes).map(([cap,bytes])=>[cap,{bytes,blob:fixture.pins.rankings[cap]}]))};
const maintained=attachEvolution(legacy,numeric,snap,r.availability);eq(maintained.data.evolutionIntelligence,ext);eq(attachEvolution(db,numeric,snap,r.availability).data.evolutionIntelligence,ext);
const html=fs.readFileSync('index.html','utf8'),engine=fs.readFileSync('pvp-engine.js','utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,`${a} / ${b}`);return html.slice(i,j)};
const line=p=>{const s=html.split('\n').find(l=>l.startsWith(p));assert(s,p);return s};
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){if(m[1].includes('ld+json'))JSON.parse(m[2]);else new Function(m[2]);checks++}
const start=engine.indexOf('(function(root){');eq(slice('(function(root){\n\'use strict\';','function pvpCatalog(').trim(),engine.slice(start).trim());
// Actual embedded browser engine, distinct from backend global, within test closure.
const rt=new Function('initial',`const globalThis={};${engine.slice(start)}\nconst IVPvP=globalThis.IVPvP;\n`+
 slice('const RAID_CATCH_EXCEPTIONS=','function raidCatchForm(')+slice('const DB_TYPES=','const DB_BASE=')+
 slice('function pvpCatalog(','let initialPvPCatalog=')+slice('function pvpCardLabels(','function pvpCard(')+slice('function pvpSearchText(','function pvpSearchResults(')+
 slice('function pvpFillForms(','function pvpUpdateForm(')+slice('function pvpInstallCatalog(','async function loadAvailability(')+
 slice('// N24: compare and commit','async function databaseInstall(')+line('function dbActivate(db)')+`\n`+
 slice('const PVP_FAVORITE_CAPS=','function favoriteCapsFor(')+slice('function favoriteCapsFor(','function setFavoriteState(')+`
 const nodes=new Map();const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',hidden:true,open:false,dataset:{},children:[],replaceChildren(...args){this.children=args},append(...a){this.children.push(...a)},blur(){},close(){this.open=false}});return nodes.get(id)};
 const pvpEl=(tag,cls,text)=>({tag,cls,text,value:''});const favoriteMode={pvp:false};const setFavoriteMode=(k,b)=>favoriteMode[k]=b;
 let PVP_DATA=initial.data,RAID_MEGA_FORMS=initial.megaForms,dbCurrent=initial,dbAvailability=new Map(),catalog=pvpCatalog(PVP_DATA,dbAvailability),pvpEvolution=catalog.model,pvpGroups=catalog.groups,pvpForms=catalog.forms,raidGroups=raidBuildGroups(PVP_DATA.groups,RAID_MEGA_FORMS),pvpGroup=null,raidGroup=null,pvpMatchSnapshot=null,pvpRows=[],pvpLastKey='',pvpComparisons={list:null,check:null},raw=JSON.stringify(initial),clears=0,searches=0,renders=0,refreshes=0,loads=0,topRefreshes=0;
 const localStorage={getItem:()=>raw,setItem:(key,v)=>{raw=v}},dbNoticeReady={iv:false},navigator={onLine:false};
 const topRefreshCatalog=()=>{topRefreshes++},pvpRefreshEvolution=()=>{},refreshAvailabilityLabels=()=>{},refreshPvPMatches=()=>{refreshes++},loadAvailability=()=>{loads++},dbRender=()=>{},observeDatabaseRevision=()=>{},pvpClearCheck=()=>{clears++},pvpSetMode=()=>{},pvpUpdateForm=()=>{renders++},pvpSearchResults=()=>{searches++;pvpGroup=null;$('pvpSelection').hidden=true};
 return {pvpCatalog,pvpCardLabels,pvpFindGroups,pvpPreferredForm,pvpFormSearchNames,validateDatabase,chooseDatabase,validateFavorites,setFavoriteLeagueState,
 api:IVPvP,choose:(candidate)=>chooseDatabase(dbCurrent,candidate,initial),install:(candidate)=>databaseInstallProtected('cache',dbCurrent,initial,chooseDatabase,dbActivate,candidate),restore:()=>databaseStoredSnapshot('cache',initial,chooseDatabase),
 state:()=>({dbCurrent,dbAvailability,pvpEvolution,pvpGroups,pvpForms,raidGroups,pvpGroup,raw,clears,searches,renders,refreshes,loads,topRefreshes}),select:(id)=>{const found=pvpForms.get(id);pvpSelect(found.group,id)},node:$,apply:dbApplyAvailability};`)(legacy);
eq(rt.api.validateEvolutionIntelligence(legacy),null);eq(rt.api.validateEvolutionIntelligence(db),ext);eq(validateEvolutionIntelligence(db),ext);
eq(rt.state().pvpEvolution.hasExtension,false);eq(rt.state().pvpForms.size,legacy.data.groups.flatMap(g=>g.forms).length);
eq(rt.install(db),'updated');eq(rt.state().dbCurrent.version,6);eq(rt.state().pvpForms.size,1560);eq(rt.restore(),db);
eq(rt.install(db),'unchanged');
const raw=rt.state().raw;
for(const mutate of [e=>{e.ranking[500][0].score=101},e=>{e.variants[0].ivId='missing'},e=>{e.edges.push({from:'ivysaur',to:'bulbasaur'})},e=>{e.identities.push('froslass_mega')},e=>{e.schema=2}]){const bad=copy(db);bad.version++;mutate(bad.data.evolutionIntelligence);throws(()=>rt.install(bad),/Invalid|Unsupported|Unlinked|cycle/);eq(rt.state().raw,raw)}
const lost=copy(db);lost.version++;delete lost.data.evolutionIntelligence;throws(()=>rt.install(lost),/Missing Evolution Intelligence/);eq(rt.state().raw,raw);
const conflict=copy(db);conflict.data.evolutionIntelligence.source.commit='0'.repeat(40);throws(()=>rt.install(conflict),/changed data/);throws(()=>rt.install(legacy),/older revision/);
const s=rt.state(),rock=s.pvpForms.get('rockruff'),dusk=s.pvpForms.get('rockruff_dusk_eligible');eq(rock.group,dusk.group);eq(rock.group.forms.map(x=>x.id),['rockruff','rockruff_dusk_eligible']);
eq(rt.pvpPreferredForm(rock.group,'dusk-eligible rockruff').id,'rockruff_dusk_eligible');eq(rt.pvpPreferredForm(rock.group,'Rockruff (Dusk-eligible)').id,'rockruff_dusk_eligible');
const shadow=s.pvpForms.get('diglett_alolan_shadow');ok(shadow);eq(rt.pvpPreferredForm(shadow.group,'Shadow Alolan Diglett').id,shadow.form.id);eq(rt.pvpCardLabels(shadow.group,shadow.form),{name:'Diglett',form:'Shadow · Alolan'});eq(rt.pvpPreferredForm(shadow.group,'Alolan Diglett').id,'diglett_alolan');
const maushold=s.pvpForms.get('maushold');eq(maushold.group.forms.map(x=>x.id),['maushold','maushold_family_of_four','maushold_family_of_three']);
ok(rt.pvpFindGroups(s.pvpGroups,'Family of Three Maushold').some(g=>g.dex===925));
const m=s.pvpEvolution;eq(m.reachable('poltchageist').map(x=>[x.id,x.stage]),[['poltchageist',0],['sinistcha',1]]);eq(m.reachable('sinistcha').map(x=>[x.id,x.stage]),[['sinistcha',1]]);eq(m.eligible('poltchageist',500),true);eq(m.eligible('sinistcha',500),false);
// Exact aliases are not injected into Raid; legacy Raid catalogue stays raw.
ok(!s.raidGroups.flatMap(g=>g.forms).some(f=>f.id==='rockruff_dusk_eligible'));ok(s.raidGroups.flatMap(g=>g.forms).some(f=>f.id==='froslass_mega'));
rt.node('pvpDialog').open=true;rt.select('rockruff_dusk_eligible');eq(rt.node('pvpForm').value,'rockruff_dusk_eligible');eq(rt.node('pvpForm').children.map(x=>x.value),['rockruff','rockruff_dusk_eligible']);eq(rt.node('pvpSelection').hidden,false);
// Announced forms are removed from search, direct selection and favorite resolution;
// unrelated announcement keeps current exact form and does not clear check inputs.
const beforeClear=rt.state().clears;rt.apply(new Map([['form:arctibax','announced']]));eq(rt.node('pvpForm').value,'rockruff_dusk_eligible');eq(rt.state().clears,beforeClear);ok(!rt.state().pvpForms.has('arctibax'));ok(!rt.state().pvpEvolution.reachable('frigibax').some(x=>x.id==='baxcalibur'));eq(rt.state().pvpEvolution.reachable('baxcalibur')[0].stage,2);ok(rt.state().raidGroups.flatMap(g=>g.forms).some(f=>f.id==='arctibax'));
rt.apply(new Map([['form:rockruff','announced']]));ok(!rt.state().pvpForms.has('rockruff_dusk_eligible'));eq(rt.node('pvpSelection').hidden,true);eq(rt.state().searches,1);eq(rt.state().clears,beforeClear+1);
rt.apply(new Map());ok(rt.state().pvpForms.has('rockruff_dusk_eligible'));eq(rt.state().topRefreshes,3);
// The changed sidecar loader must apply only verified data; offline and failed
// network requests use the real revision/blob validator and cached bytes.
const sidecar=new Function('db','initial',`const dbCurrent=db,AVAILABILITY_CACHE='cache',AVAILABILITY_URL='test';let availabilityGeneration=0,raw=initial,applied=null,response=null;const localStorage={getItem:()=>raw,setItem:(key,v)=>{raw=v}},dbApplyAvailability=m=>applied=m;const fetch=async()=>{if(response===null)throw Error('offline');return {ok:true,text:async()=>response}};`+slice('async function availabilityFor(','function pvpInstallCatalog(')+slice('async function loadAvailability(','const DB_URL=')+`return {load:loadAvailability,configure:(r,n)=>{raw=r;response=n;applied=null},state:()=>({raw,applied})};`)(db,r.availabilityBytes.toString());
await sidecar.load(false);eq(sidecar.state().applied.get('mega:froslass_mega'),'announced');
sidecar.configure(r.availabilityBytes.toString(),null);await sidecar.load(true);eq(sidecar.state().applied.get('mega:froslass_mega'),'announced');
sidecar.configure(JSON.stringify({...r.availability,version:db.version+1}),null);await sidecar.load(false);eq(sidecar.state().applied,null);
sidecar.configure(null,r.availabilityBytes.toString());await sidecar.load(true);eq(sidecar.state().raw,r.availabilityBytes.toString());eq(sidecar.state().applied.get('mega:froslass_mega'),'announced');
// No storage format change: legacy and exact alias favorite IDs coexist in old schema.
const user={favorites:{pvp:['rockruff'],raid:['rockruff'],leagues:[{id:'rockruff',caps:['1500']}]}};
rt.setFavoriteLeagueState(user,'rockruff_dusk_eligible','500',true);eq(user.favorites.pvp,['rockruff','rockruff_dusk_eligible']);eq(user.favorites.raid,['rockruff']);eq(rt.validateFavorites(user.favorites),user.favorites);rt.setFavoriteLeagueState(user,'rockruff_dusk_eligible','500',false);eq(user.favorites.pvp,['rockruff']);eq(user.favorites.leagues,[{id:'rockruff',caps:['1500']}]);
console.log(`${checks}/${checks} D2 focused assertions passed (actual source functions, simulated DOM/storage)`);
console.log('Corrected candidate '+gitBlob(r.databaseBytes)+'; availability '+gitBlob(r.availabilityBytes));
