import assert from 'node:assert/strict';
import {projectEvolution} from './evolution-projection.mjs';
import {readFixture} from './fixture-inputs.mjs';
const result=projectEvolution(readFixture(process.argv[2]));
const byFrom=id=>result.edges.filter(e=>e.from===id);
const targets=id=>byFrom(id).map(e=>e.to).sort();
let checks=0;
function check(fn){fn();checks++}
for(const [id,expected] of [
 ['rockruff',['lycanroc_midday','lycanroc_midnight']],
 ['rockruff_dusk_eligible',['lycanroc_dusk']],
 ['tandemaus',['maushold_family_of_four','maushold_family_of_three']],
 ['toxel',['toxtricity_amped','toxtricity_low_key']],
 ['tyrogue',['hitmonchan','hitmonlee','hitmontop']],
 ['eevee',['espeon','flareon','glaceon','jolteon','leafeon','sylveon','umbreon','vaporeon']],
 ['wurmple',['cascoon','silcoon']],['kirlia',['gallade','gardevoir']],
 ['kirlia_shadow',['gallade_shadow','gardevoir_shadow']],
 ['burmy_sandy',['mothim','wormadam_sandy']],
 ['espurr',['meowstic','meowstic_female']],['lechonk',['oinkologne','oinkologne_female']],
 ['goomy',['sliggoo']],['sliggoo_hisuian',['goodra_hisuian']],['sliggoo',['goodra']],
 ['corsola',[]],['corsola_galarian',['cursola']],
 ['scyther',['scizor']],['scyther_shadow',['scizor_shadow']],['stantler',[]],
 ['cubone',['marowak']],['cubone_shadow',['marowak_shadow']],
 ['rattata',['raticate']],['rattata_alolan',['raticate_alolan']],
 ['darumaka',['darmanitan_standard']],['darumaka_galarian',['darmanitan_galarian_standard']],
 ['zorua',['zoroark']],['zorua_hisuian',['zoroark_hisuian']],
 ['rolycoly',['carkol']],['carkol',['coalossal']],['boltund',[]],
 ['scatterbug',['spewpa']],['spewpa',['vivillon']],['cosmog',['cosmoem']],['cosmoem',['lunala','solgaleo']],
 ['basculin',[]],['duraludon',[]],['girafarig',[]],['gulpin',['swalot']]
])check(()=>assert.deepEqual(targets(id),expected.sort(),id));
for(const [id,to,kind,value] of [
 ['tyrogue','hitmonlee','highest-iv','attack'],['tyrogue','hitmonchan','highest-iv','defense'],['tyrogue','hitmontop','highest-iv','hp'],
 ['kirlia_shadow','gallade_shadow','gender','male'],['snorunt','froslass','gender','female'],['combee','vespiquen','gender','female'],
 ['wurmple','cascoon','random-or-special',undefined],['rockruff_dusk_eligible','lycanroc_dusk','time','dusk'],['espurr','meowstic_female','gender','female']
])check(()=>{const e=byFrom(id).find(e=>e.to===to);assert.equal(e.condition.kind,kind);assert.equal(e.condition.value,value)});
check(()=>assert.equal(result.variants.length,5));
check(()=>assert.equal(result.variants.find(x=>x.id==='maushold_family_of_three').rankSource,'maushold'));
check(()=>assert.equal(result.variants.find(x=>x.id==='toxtricity_amped').rankSource,null));
check(()=>assert.deepEqual(result.missingForms.map(x=>x.id),['spewpa','cosmog','cosmoem']));
check(()=>assert(result.missingForms.every(x=>x.rankSource===null)));
check(()=>assert.equal(result.audit.length,63));
check(()=>assert(result.edges.every(e=>e.from.endsWith('_shadow')===e.to.endsWith('_shadow'))));
check(()=>assert.equal(new Set(result.edges.map(e=>e.from+'>'+e.to)).size,result.edges.length));
console.log(JSON.stringify({checks,edges:result.edges.length,conditional:result.edges.filter(e=>e.condition).length,variants:result.variants,missingForms:result.missingForms,audit:result.audit},null,2));
