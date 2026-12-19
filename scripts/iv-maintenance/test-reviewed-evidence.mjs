import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {candidate,gitBlob,sha256,migrate,plan,verify,LEGACY} from './core.mjs';
import {pinnedSource} from './pinned-source.mjs';
import {reviewedPolicy,runReviewedIVCycle} from './reviewed-evidence.mjs';
const raw=fs.readFileSync(process.argv[2],'utf8'),base=JSON.parse(raw);
assert.equal(gitBlob(raw),'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab');
const now=Date.parse('2026-12-19T10:00:00Z'), time=new Date(now).toISOString(),past=new Date(now-86400000).toISOString(),future=new Date(now+86400000).toISOString();
let checks=1;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const throws=(f,p)=>{assert.throws(f,p);checks++};
const gm={timestamp:'2026-12-19 09:00:00',pokemon:base.data.groups.flatMap(g=>g.forms.map(f=>({speciesId:f.id,speciesName:f.name,dex:g.dex,baseStats:{atk:f.stats[0],def:f.stats[1],hp:f.stats[2]},types:f.types,released:true}))),shadowPokemon:base.data.groups.flatMap(g=>g.forms.filter(f=>f.shadow).map(f=>f.id))};
for(const f of base.megaForms){const g=base.data.groups.find(g=>g.dex===f.dex);const suffix=f.kind==='primal'?'Primal':f.id.endsWith('_x')?'Mega X':f.id.endsWith('_y')?'Mega Y':f.id.endsWith('_z')?'Mega Z':'Mega';gm.pokemon.push({speciesId:f.id,speciesName:`${g.name} (${suffix})`,dex:f.dex,types:f.types,released:true,tags:['mega']})}
const root=fs.mkdtempSync(path.join(os.tmpdir(),'iv-evidence-'));
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
try{
 git('init','-q');git('config','user.name','Synthetic fixture');git('config','user.email','fixture@example.invalid');
 fs.mkdirSync(path.join(root,'src/data'),{recursive:true});fs.mkdirSync(path.join(root,'src/js/pokemon'),{recursive:true});
 fs.writeFileSync(path.join(root,'LICENSE'),'MIT License (synthetic fixture only)');
 fs.writeFileSync(path.join(root,'src/js/pokemon/Pokemon.js'),'var cpms = '+JSON.stringify(base.data.cpms)+';');
 const snapshot=()=>{fs.writeFileSync(path.join(root,'src/data/gamemaster.min.json'),JSON.stringify(gm));git('add','.');git('commit','--allow-empty','-qm','Synthetic source fixture');return pinnedSource(root,git('rev-parse','HEAD'),now)};
 const regular={...gm.pokemon[0],speciesId:'bulbasaur_fixture',speciesName:'Bulbasaur (Fixture)'};
 const shadow=base.data.groups.flatMap(g=>g.forms).find(f=>!f.shadow).id;
 const group=base.data.groups.find(g=>!base.megaForms.some(f=>f.dex===g.dex)&&g.forms.some(f=>!f.id.includes('_')));
 const megaBase=group.forms.find(f=>!f.id.includes('_'));
 const mega={speciesId:megaBase.id+'_mega',speciesName:group.name+' (Mega)',dex:group.dex,types:megaBase.types,released:true,tags:['mega']};
 gm.pokemon.push(regular,mega);gm.shadowPokemon.push(shadow);
 const s=snapshot(), bind={commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob};
 const ids=['form:'+regular.speciesId,'shadow:'+shadow,'mega:'+mega.speciesId];
 // Deliberately fictional records/URLs; do not treat as real Pokémon evidence.
 const rec=id=>({...bind,id,region:'Synthetic test region',source:'https://pokemongo.com/news/synthetic-test',effectiveAt:past,reviewedAt:time,status:'released'});
 const doc={schema:1,primary:{repository:'https://github.com/pvpoke/pvpoke.git',rights:'reviewed',reviewedAt:past},releases:ids.map(rec),cpms:[]};
 const bytes=d=>Buffer.from(JSON.stringify(d)), make=d=>reviewedPolicy(bytes(d),{trustedSha256:sha256(bytes(d)),clock:()=>now});
 const policy=make(doc);
 for(const id of ids)eq(policy.verifyRelease(id,s),true);
 eq(policy.verifyRelease('form:'+shadow,s),false);eq(policy.verifyRelease(ids[0],{...s}),false);
 const other=snapshot();eq(policy.verifyRelease(ids[0],other),false);
 eq(policy.verifyRelease(ids[0],{...s,gameMasterBlob:'b'.repeat(40)}),false);
 throws(()=>reviewedPolicy(bytes(doc),{trustedSha256:'0'.repeat(64),clock:()=>now}),/Untrusted/);
 const tampered=structuredClone(doc);tampered.releases[0].region='Changed';
 throws(()=>reviewedPolicy(bytes(tampered),{trustedSha256:sha256(bytes(doc)),clock:()=>now}),/Untrusted/);
 for(const status of ['announced','cancelled','conflict']){const d=structuredClone(doc);d.releases[0].status=status;eq(make(d).verifyRelease(ids[0],s),false)}
 for(const [key,value] of [['effectiveAt',future],['reviewedAt',future]]){const d=structuredClone(doc);d.releases[0][key]=value;eq(make(d).verifyRelease(ids[0],s),false)}
 for(const bad of ['https://pokemongo.com.evil.invalid/news/test','http://pokemongo.com/news/test','https://pvpoke.com/test','https://fake@pokemongo.com/news/test']){const d=structuredClone(doc);d.releases[0].source=bad;throws(()=>make(d),/Invalid release/)}
 throws(()=>make({...doc,releases:[...doc.releases,doc.releases[0]]}),/Duplicate/);
 throws(()=>make({...doc,primary:{...doc.primary,rights:'unknown'}}),/Source rights/);
 const good=candidate(base,s,{...policy,now});eq(good.status,'candidate');
 eq([...good.delta.additions,...good.delta.shadow].sort(),ids.sort());
 for(const missing of ids){const d={...doc,releases:doc.releases.filter(r=>r.id!==missing)};throws(()=>candidate(base,s,{...make(d),now}),/Unverified release/)}
 eq(policy.verifyCpm(s,base.data.cpms),false);
 const c={...bind,reviewedAt:time,source:'https://pokemongo.com/news/synthetic-cpm',valuesHash:sha256(JSON.stringify(base.data.cpms))};
 const cpol=make({...doc,cpms:[c]});eq(cpol.verifyCpm(s,base.data.cpms),true);
 eq(cpol.verifyCpm(other,base.data.cpms),false);eq(cpol.verifyCpm(s,base.data.cpms.map(x=>x*.999)),false);
 throws(()=>make({...doc,cpms:[{...c,source:'https://pvpoke.com/cpm'}]}),/Invalid independent/);
 // Actual guarded cycle ignores a supplied permissive policy and writes no content on missing evidence.
 const key=Buffer.alloc(32,23);let files=migrate(raw,key,{expectedBlob:gitBlob(raw),now,activationApproved:true}),head=0;
 const enabled=plan({files,key,request:{kind:'enable',enableApproved:true},now,activationApproved:true,globalStop:false});files={...files,...enabled.files};
 const store={head:()=>head,read:()=>files,commit:(expected,patch,{gate})=>{assert.equal(expected,head);assert.ok(gate());files={...files,...patch};return ++head}};
 const readSnapshot=()=>({commit:'a'.repeat(40),gate:{schema:1,sequence:1,globalOpen:true,permitted:{iv:true,xp:false,rocket:false}}});
 const args={store,key,request:{kind:'manual'},now,clock:()=>now,activationApproved:true,readSource:async()=>s,policy:{verifyRelease:()=>true,sourceRightsVerified:true}};
 const empty=bytes({...doc,releases:[]});
 eq((await runReviewedIVCycle(args,{registryBytes:empty,trustedSha256:sha256(empty),readSnapshot})).status,'blocked');
 eq(files[LEGACY],raw);eq(verify(files,key).manifest.version,4);
 const allowed=bytes(doc);const result=await runReviewedIVCycle(args,{registryBytes:allowed,trustedSha256:sha256(allowed),readSnapshot});
 eq(result.published,true);eq(verify(files,key).manifest.version,5);
 // Ordinary validated stat changes do not need a new release-evidence entry.
 gm.pokemon=gm.pokemon.filter(p=>p.speciesId!==regular.speciesId&&p.speciesId!==mega.speciesId);
 gm.shadowPokemon=gm.shadowPokemon.filter(id=>id!==shadow);
 gm.pokemon.find(p=>p.speciesId==='bulbasaur').baseStats.atk++;
 const ordinary=candidate(base,snapshot(),{...make({...doc,releases:[]}),now});
 eq(ordinary.status,'candidate');eq(ordinary.delta.additions,[]);eq(ordinary.delta.shadow,[]);
 console.log(JSON.stringify({checks,synthetic:true,production:false,remoteWrites:0}));
}finally{fs.rmSync(root,{recursive:true,force:true})}
