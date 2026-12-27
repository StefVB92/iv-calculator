import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../../pvp-engine.js';
import {validateEvolutionIntelligence} from '../i21-data/contract.mjs';
const file=process.argv[2];if(!file)throw Error('Usage: node scripts/i21-implementation/test-d1-engine.mjs C3_C5_CANDIDATE_DB [LEGACY_DB]');
const db=JSON.parse(fs.readFileSync(file,'utf8')),legacy=process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3],'utf8')):null;
validateEvolutionIntelligence(db);
const {rank,matches,evolutionModel,optimizeOptions,optimizeDefaults,optimizeResult}=globalThis.IVPvP;
const data=db.data,m=evolutionModel(data);let checks=0;
function eq(actual,expected){assert.deepEqual(actual,expected);checks++}
function ok(value){assert.ok(value);checks++}
const ids=(id,ivs)=>m.reachable(id,ivs).map(x=>x.id).sort();
const stages=id=>m.reachable(id).map(x=>[x.id,x.stage]);
// Actual C5 snapshot; checks cover the new app engine, not repeated C projection tests.
eq(m.identities.size,1560);
eq(stages('frigibax'),[['frigibax',0],['arctibax',1],['baxcalibur',2]]);
eq(stages('arctibax'),[['arctibax',1],['baxcalibur',2]]);
eq(stages('baxcalibur'),[['baxcalibur',2]]);
eq(ids('rockruff'),['lycanroc_midday','lycanroc_midnight','rockruff']);
eq(ids('rockruff_dusk_eligible'),['lycanroc_dusk','rockruff_dusk_eligible']);
eq(ids('tyrogue'),['hitmonchan','hitmonlee','hitmontop','tyrogue']);
eq(ids('tyrogue',[15,14,13]),['hitmonlee','tyrogue']);
eq(ids('tyrogue',[14,15,13]),['hitmonchan','tyrogue']);
eq(ids('tyrogue',[14,13,15]),['hitmontop','tyrogue']);
eq(ids('tyrogue',[15,15,14]),['hitmonchan','hitmonlee','tyrogue']);
eq(ids('tyrogue',[0,0,0]),['hitmonchan','hitmonlee','hitmontop','tyrogue']);
eq(ids('tandemaus'),['maushold_family_of_four','maushold_family_of_three','tandemaus']);
eq(m.performance('maushold_family_of_four',1500),m.performance('maushold',1500));
eq(m.performance('toxtricity_amped',1500),null);
eq(m.performance('rockruff_dusk_eligible',1500),m.performance('rockruff',1500));
eq(stages('scatterbug'),[['scatterbug',0],['spewpa',1],['vivillon',2]]);
eq(ids('rattata_alolan'),['raticate_alolan','rattata_alolan']);
eq(ids('rattata_shadow'),['raticate_shadow','rattata_shadow']);
eq(stages('electabuzz_shadow'),[['electabuzz_shadow',1],['electivire_shadow',2]]);
eq(stages('kleavor'),[['kleavor',1]]);
eq(stages('wyrdeer'),[['wyrdeer',1]]);
ok(!ids('scyther').includes('kleavor'));
ok(!ids('stantler').includes('wyrdeer'));
eq(ids('eevee').length,9);
ok(m.reachable('kirlia').find(x=>x.id==='gallade').paths[0].some(c=>c.kind==='gender'&&c.value==='male'));
ok(m.reachable('wurmple').find(x=>x.id==='beautifly').paths[0].some(c=>c.kind==='random-or-special'));
eq(m.reachable('not_a_form'),[]);
const blocked=evolutionModel(data,new Map([['form:arctibax','announced'],['form:rockruff','announced']]));
eq(blocked.reachable('frigibax').map(x=>x.id),['frigibax']);
ok(!blocked.identities.has('rockruff_dusk_eligible'));
eq(blocked.reachable('rockruff'),[]);
eq(m.eligible('bulbasaur',500),true);
eq(m.eligible('ivysaur',500),false);
eq(m.eligible('meltan',500),false);
eq(m.eligible('cosmog',500),true);
eq(m.eligible('spewpa',500),false);
eq(m.performance('cosmog',500),null);
eq(m.performance('frigibax',Infinity),data.evolutionIntelligence.ranking['10000'].find(x=>x.id==='frigibax')??null);
// Optimize thresholds, true zero/unknown, equality, OR, Master no CP criterion.
eq(optimizeOptions(),optimizeDefaults);
eq(optimizeOptions({list:'hard',check:'off',score:0,cp:100}),{list:'hard',check:'off',score:0,cp:100});
eq(optimizeOptions({list:'bad',check:null,score:'75',cp:101}),optimizeDefaults);
for(const [score,cp,expectedRelevant,expectedExcluded] of [[75,1400,true,false],[74,1425,true,false],[74,1424,false,true],[null,1000,false,false],[0,1000,false,true],[100,1500,true,false]]){
 const status=optimizeResult({cp},score===null?null:{score,rank:1},1500,optimizeDefaults);
 eq([status.relevant,status.excluded],[expectedRelevant,expectedExcluded]);
 eq(status.scoreWarning,score===null||score<75);
}
eq(optimizeResult({cp:5000},{score:74,rank:1},Infinity,optimizeDefaults).excluded,true);
eq(optimizeResult({cp:5000},null,Infinity,optimizeDefaults).excluded,false);
eq(optimizeResult({cp:5000},{score:75,rank:1},Infinity,optimizeDefaults).cpUtilization,null);
eq(optimizeResult({cp:1},null,500,optimizeDefaults).rankWarning,true);
const soft=m.compare('frigibax',1500),off=m.compare('frigibax',1500,{settings:{list:'off'}}),hard=m.compare('frigibax',1500,{settings:{list:'hard'}});
eq(soft.stages.map(x=>x.id),['arctibax','baxcalibur','frigibax']);
eq(hard.stages.map(x=>x.id),['arctibax','baxcalibur']);
eq(off.stages.map(x=>x.id),['frigibax']);
const frag=soft.stages[2];eq(frag.row.cp,1410);eq(frag.row.level,50);eq(frag.row.ivs,[15,15,15]);
eq(frag.row,rank(frag.form.stats,data.cpms,1500)[0]);
eq(frag.rows.slice(0,3),rank(frag.form.stats,data.cpms,1500).slice(0,3));
const checked=m.compare('frigibax',1500,{tab:'check',ivs:[12,10,9],settings:{list:'hard',check:'soft'}});
eq(checked.mode,'soft');eq(checked.stages.length,3);
for(const stage of checked.stages){eq(stage.row.ivs,[12,10,9]);eq(stage.row,rank(stage.form.stats,data.cpms,1500).find(x=>x.id===12*256+10*16+9))}
const tied=m.compare('tyrogue',1500,{tab:'check',ivs:[15,15,0]});ok(!tied.stages.some(x=>x.id==='hitmontop'));
const maushold=m.compare('tandemaus',1500);const aliases=maushold.stages.filter(x=>x.ivId==='maushold');eq(aliases.length,2);ok(aliases[0].rows===aliases[1].rows);
const strict={list:'hard',score:100,cp:100};
// Force all candidates to be known, below threshold, using a single actual Frigibax stage.
const one={...data,evolutionIntelligence:{...data.evolutionIntelligence,edges:data.evolutionIntelligence.edges.filter(x=>x.from!=='frigibax')}};
const singleton=evolutionModel(one);
const empty=singleton.compare('frigibax',1500,{settings:strict});eq(empty.stages.length,0);eq(empty.canShowUnoptimized,true);
const fallback=singleton.compare('frigibax',1500,{settings:strict,unoptimized:true});eq(fallback.stages.map(x=>x.id),['frigibax']);eq(fallback.mode,'hard');
eq(singleton.compare('frigibax',1500,{settings:strict}).stages.length,0);
eq(m.compare('ivysaur',500,{settings:strict}).canShowUnoptimized,false);
const unknown=m.compare('cosmog',500,{settings:strict});eq(unknown.stages.map(x=>x.id),['cosmog']);eq(unknown.stages[0].score,null);
eq(m.compare('cosmog',500,{settings:{list:'off'}}).stages[0].pvpRank,null);
const master=m.compare('frigibax','master');ok(master.stages.every(x=>x.row.level<=50&&x.cpUtilization===null));
// No full-catalog rank pass: the model indexes identities and metadata only.
const matchesBefore=matches(data,[0,15,15]);m.compare('frigibax',1500);eq(matches(data,[0,15,15]),matchesBefore);
if(legacy){const lm=evolutionModel(legacy.data);eq(lm.hasExtension,false);eq(lm.compare('frigibax',1500).stages.map(x=>x.id),['frigibax']);eq(lm.compare('frigibax',1500).stages[0].score,null);eq(lm.compare('frigibax',1500).stages[0].stage,null);}
// Check absolute stage traversal across all approved identities without calculating all IVs.
ok([...m.identities.keys()].every(id=>m.reachable(id).every(x=>x.stage>=0&&x.stage<=2)));
// Known pre-existing upstream defect, not silently corrected by the app engine.
const sourceDefect=data.evolutionIntelligence.edges.some(e=>e.from==='sinistcha'&&e.to==='poltchageist');
console.log(`${checks}/${checks} targeted D1 assertions passed`);
if(sourceDefect)console.log('OPEN C-source defect: reversed Sinistcha -> Poltchageist; correction/approval required before release.');
