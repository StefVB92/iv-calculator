// Full CPM recalculation, isolated synthetic multiplier change on exact Rev4 baseline.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {candidate,gitBlob,verifyRanks} from './core.mjs';
const raw=fs.readFileSync(process.argv[2]),base=JSON.parse(raw);
assert.equal(gitBlob(raw),'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab');
const gm={timestamp:'2026-12-15 10:00:00',pokemon:base.data.groups.flatMap(g=>g.forms.map(f=>({speciesId:f.id,speciesName:f.name,dex:g.dex,baseStats:{atk:f.stats[0],def:f.stats[1],hp:f.stats[2]},types:f.types,released:true}))),shadowPokemon:base.data.groups.flatMap(g=>g.forms.filter(f=>f.shadow).map(f=>f.id))};
for(const f of base.megaForms){const g=base.data.groups.find(g=>g.dex===f.dex);const suffix=f.kind==='primal'?'Primal':f.id.endsWith('_x')?'Mega X':f.id.endsWith('_y')?'Mega Y':f.id.endsWith('_z')?'Mega Z':'Mega';gm.pokemon.push({speciesId:f.id,speciesName:`${g.name} (${suffix})`,dex:f.dex,types:f.types,released:true,tags:['mega']})}
const cpms=base.data.cpms.map(c=>c*.999);
const a=Buffer.from(JSON.stringify(gm)),b=Buffer.from('var cpms = '+JSON.stringify(cpms)+';'),now=Date.parse('2026-12-15T12:00:00Z');
const snapshot={commit:'a'.repeat(40),gm:a,cpms:b,gameMasterBlob:gitBlob(a),cpmsBlob:gitBlob(b),checkedAt:now};
const start=performance.now();
const result=candidate(base,snapshot,{now,sourceRightsVerified:true,verifyPinnedSnapshot:()=>true,verifyRelease:()=>false,verifyCpm:()=>true});
assert.equal(result.status,'candidate');assert.equal(result.database.version,5);
assert.deepEqual(result.database.data.cpms,cpms);
const n=base.data.groups.reduce((n,g)=>n+g.forms.length,0);assert.equal(n,1069);
assert.equal(result.rankChecks,n*3);
assert.notDeepEqual(result.database.data.rank1,base.data.rank1);
assert.deepEqual(result.database.data.groups,base.data.groups);
assert.deepEqual(result.database.megaForms,base.megaForms);
const broken=structuredClone(result.database);broken.data.rank1=base.data.rank1;
assert.throws(()=>verifyRanks(base,broken),/Rank-1 mismatch/);
console.log(JSON.stringify({assertions:10,independentFormLeagueChecks:result.rankChecks,forms:n,simulatedSource:true,elapsedSeconds:(performance.now()-start)/1000}));
