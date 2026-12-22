import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {compareIV,comparePinnedBytes,compareGit,PIN} from './iv-source-compare.mjs';
import {gitBlob} from '../iv-maintenance/core.mjs';

// Workflow checks out exact Rev4 separately; local argument via environment.
const raw=readFileSync(process.env.IV_BASELINE_PATH??'iv-baseline.json');
const base=JSON.parse(raw);
const cpm=values=>'var cpms = '+JSON.stringify(values)+';';
const gm=()=>({timestamp:'2026-12-13 21:54:36',
 pokemon:[...base.data.groups.flatMap(g=>g.forms.map(f=>({speciesId:f.id,speciesName:f.name,dex:g.dex,baseStats:{atk:f.stats[0],def:f.stats[1],hp:f.stats[2]},types:[...f.types],released:true}))),
 ...base.megaForms.map(f=>{const g=base.data.groups.find(g=>g.dex===f.dex);const suffix=f.kind==='primal'?'Primal':f.id.endsWith('_x')?'Mega X':f.id.endsWith('_y')?'Mega Y':f.id.endsWith('_z')?'Mega Z':'Mega';return {speciesId:f.id,speciesName:g.name+' ('+suffix+')',dex:f.dex,types:[...f.types],released:true,tags:['mega'],baseStats:{atk:100,def:100,hp:100}}})],
 shadowPokemon:base.data.groups.flatMap(g=>g.forms.filter(f=>f.shadow).map(f=>f.id))});
const review=(edit=()=>{},cpms=base.data.cpms)=>{const s=gm();edit(s);return compareIV(raw,s,cpm(cpms));};
const rejects=(edit,pattern)=>assert.throws(()=>review(edit),pattern);
const fresh=()=>({speciesId:'fixture_new',speciesName:'Fixture',dex:9999,baseStats:{atk:100,def:100,hp:100},types:['normal'],released:true});
const form=base.data.groups[0].forms[0];
const notShadow=base.data.groups.flatMap(g=>g.forms).find(f=>!f.shadow);

test('exact verified baseline blob',()=>assert.equal(gitBlob(raw),PIN.baselineBlob));
test('synthetic unchanged source matches, 955/1069/64 and 99 CPMs',()=>{
 const r=review();assert.equal(r.comparison,'matches-baseline');assert.deepEqual([r.coverage.groups,r.coverage.forms,r.coverage.megaForms,r.coverage.matchingCpmCount],[955,1069,64,99]);
});
test('all authority flags remain false even on match',()=>{
 const r=review();assert.equal(r.status,'hold');for(const k of ['productionWrite','admittedEvidence','releaseVerified','cpmChangeVerified','sourceRightsVerified'])assert.equal(r[k],false);assert.ok(!('database' in r)&&!('candidate' in r));
});
test('cup and format changes ignored by IV semantics',()=>assert.equal(review(s=>{s.cups=[{fictional:true}];s.formats=[]}).comparison,'matches-baseline'));
test('new released form exact report without admission',()=>{
 const r=review(s=>s.pokemon.push(fresh()));assert.equal(r.comparison,'differences-detected');assert.deepEqual(r.requiredReleaseEvidence,['form:fixture_new']);assert.equal(r.details[0].old,null);assert.deepEqual(r.details[0].observed.stats,[100,100,100]);assert.equal(r.admittedEvidence,false);
});
test('unreleased form excluded',()=>assert.equal(review(s=>s.pokemon.push({...fresh(),released:false})).comparison,'matches-baseline'));
test('new Shadow requires exact separate release evidence',()=>{
 const r=review(s=>s.shadowPokemon.push(notShadow.id));assert.ok(r.requiredReleaseEvidence.includes('shadow:'+notShadow.id));assert.deepEqual(r.shadowDetails,[{id:'shadow:'+notShadow.id,old:false,observed:true}]);
});
test('new Mega requires separate release evidence and catch mapping',()=>{
 const mon=base.data.groups.find(g=>!base.megaForms.some(f=>f.dex===g.dex)&&g.forms.some(f=>f.id===g.name.toLowerCase()));
 assert.ok(mon);const f=mon.forms.find(f=>f.id===mon.name.toLowerCase()),id=f.id+'_mega';
 const r=review(s=>s.pokemon.push({speciesId:id,speciesName:mon.name+' (Mega)',dex:mon.dex,types:f.types,released:true,tags:['mega'],baseStats:{atk:100,def:100,hp:100}}));
 assert.ok(r.requiredReleaseEvidence.includes('mega:'+id));assert.equal(r.details.find(x=>x.id==='mega:'+id).observed.catchId,f.id);
});
test('stat change old/new exact',()=>{
 const r=review(s=>s.pokemon.find(p=>p.speciesId===form.id).baseStats.atk++);const d=r.details.find(x=>x.id==='form:'+form.id);assert.equal(d.old.stats[0]+1,d.observed.stats[0]);assert.equal(r.status,'hold');
});
test('CPM change exact level/old/new and independent evidence required',()=>{
 const cpms=[...base.data.cpms];cpms[3]+=.000001;const r=review(()=>{},cpms);assert.equal(r.comparison,'differences-detected');assert.deepEqual(r.cpmDifferences,[{level:2.5,old:base.data.cpms[3],observed:cpms[3]}]);assert.equal(r.requiresIndependentCpmEvidence,true);assert.equal(r.coverage.matchingCpmCount,98);
});
test('duplicate and orphan Shadow IDs visible, no release claim',()=>{
 const id=gm().shadowPokemon[0];const r=review(s=>s.shadowPokemon.push(id,'fixture_orphan'));assert.deepEqual(r.coverage.duplicateShadowIds,[id]);assert.deepEqual(r.coverage.unknownShadowIds,['fixture_orphan']);assert.equal(r.releaseVerified,false);
});
test('removed form fails closed',()=>rejects(s=>s.pokemon=s.pokemon.filter(p=>p.speciesId!==form.id),/disappeared|mapping|Incomplete/));
test('incomplete source fails closed',()=>rejects(s=>s.pokemon=[],/coverage/));
test('duplicate species fails closed',()=>rejects(s=>s.pokemon.push(s.pokemon[0]),/duplicate species/));
test('unknown released state fails closed',()=>rejects(s=>delete s.pokemon[0].released,/identity/));
test('nonboolean released state rejected',()=>rejects(s=>s.pokemon[0].released='true',/identity/));
test('bad species ID rejected',()=>rejects(s=>s.pokemon[0].speciesId='bad id',/identity/));
test('invalid stats rejected',()=>rejects(s=>s.pokemon[0].baseStats.atk=-1,/stats/));
test('invalid type rejected',()=>rejects(s=>s.pokemon[0].types=['invalid'],/types/));
test('none-only types rejected',()=>rejects(s=>s.pokemon[0].types=['none'],/types/));
test('malformed tags rejected',()=>rejects(s=>s.pokemon[0].tags='mega',/tags/));
test('malformed shadow identity rejected',()=>rejects(s=>s.shadowPokemon.push('bad id'),/Shadow/));
test('regressed timestamp rejected',()=>rejects(s=>s.timestamp='2026-12-01 01:00:00',/timestamp/));
test('impossible timestamp rejected',()=>rejects(s=>s.timestamp='2026-12-32 01:00:00',/timestamp/));
test('ambiguous CPM literal rejected',()=>assert.throws(()=>compareIV(raw,gm(),cpm(base.data.cpms)+cpm(base.data.cpms)),/ambiguous/));
test('incomplete CPM table rejected',()=>assert.throws(()=>review(()=>{},base.data.cpms.slice(1)),/CPM table/));
test('nonmonotonic CPM rejected',()=>assert.throws(()=>review(()=>{},base.data.cpms.map((n,i)=>i===8?0.001:n)),/CPM table/));
test('extra CPM beyond app level 50 do not change app',()=>assert.equal(review(()=>{},[...base.data.cpms,.85,.86]).comparison,'matches-baseline'));
test('nonmatching baseline bytes rejected',()=>assert.throws(()=>compareIV(Buffer.concat([raw,Buffer.from(' ')]),gm(),cpm(base.data.cpms)),/baseline mismatch/));
test('untrusted bytes cannot enter actual pinned path',()=>assert.throws(()=>comparePinnedBytes(raw,Buffer.from(JSON.stringify(gm())),Buffer.from(cpm(base.data.cpms)),Buffer.from('MIT License')),/blob mismatch/));
test('untrusted Git origin rejected',()=>{
 const d=mkdtempSync(join(tmpdir(),'i19-iv-source-'));try{execFileSync('git',['init','-q',d]);execFileSync('git',['-C',d,'remote','add','origin','https://example.invalid/repo']);assert.throws(()=>compareGit(raw,d),/origin/);}finally{rmSync(d,{recursive:true,force:true})}
});
test('expected origin with no pinned HEAD rejected',()=>{
 const d=mkdtempSync(join(tmpdir(),'i19-iv-source-'));try{execFileSync('git',['init','-q',d]);execFileSync('git',['-C',d,'remote','add','origin',PIN.repository]);assert.throws(()=>compareGit(raw,d),/Git read failed|checkout head/);}finally{rmSync(d,{recursive:true,force:true})}
});
test('does not mutate source or baseline',()=>{
 const s=gm(),before=JSON.stringify(s),hash=gitBlob(raw);compareIV(raw,s,cpm(base.data.cpms));assert.equal(JSON.stringify(s),before);assert.equal(gitBlob(raw),hash);
});
test('CLI fails closed without valid input',()=>{
 const r=spawnSync(process.execPath,[new URL('./iv-source-compare.mjs',import.meta.url).pathname],{encoding:'utf8'});assert.equal(r.status,2);const v=JSON.parse(r.stdout);assert.equal(v.status,'hold');assert.equal(v.productionWrite,false);
});
