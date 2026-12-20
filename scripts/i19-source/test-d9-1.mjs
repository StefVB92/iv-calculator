import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {canonical,sha256,openIntake,MAX_AGE} from './registry.mjs';
import {ivPolicy,candidateIV,candidateXP} from './adapters.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {gitBlob} from '../iv-maintenance/core.mjs';
import {baseline} from '../xp-maintenance/contract.mjs';
import {conditions} from '../xp-maintenance/evidence.mjs';
let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};const fails=(f,p)=>{assert.throws(f,p);n++};
const review=JSON.parse(fs.readFileSync(new URL('./source-registry-review.json',import.meta.url)));
eq(review.mode,'review-only');eq(review.activationApproved,false);eq(review.sources.length,8);eq(review.sources.every(s=>s.enabled===false),true);
const now=Date.parse('2026-12-20T12:00:00Z'),time=new Date(now).toISOString(),past=new Date(now-60_000).toISOString(),future=new Date(now+60_000).toISOString();
const makeSource=(id,organization,role,lineage,url,extra={})=>({id,organization,role,lineage,enabled:true,rights:'reviewed',thirdPartyCleared:true,attribution:'Synthetic attribution',scopes:['retrieve','redistribute','offline','history'],urls:[url],reviewedAt:past,expiresAt:future,...extra});
const sources=[
 makeSource('official','pokemon-go','xp','official-original','https://pokemongo.com/news/synthetic-xp'),
 makeSource('news','leekduck','xp','official-original','https://leekduck.com/posts/synthetic-xp'),
 makeSource('hub','gohub','xp','official-original','https://pokemongohub.net/post/synthetic-xp'),
 makeSource('independent','serebii','xp','direct-observation-a','https://www.serebii.net/pokemongo/synthetic-xp'),
 makeSource('independent2','bulbapedia','xp','direct-observation-b','https://bulbapedia.bulbagarden.net/wiki/Synthetic_xp'),
 makeSource('primary','pvpoke','iv-primary','upstream-gm','https://github.com/pvpoke/pvpoke'),
 makeSource('release','pokemon-go','iv-release','official-original','https://pokemongo.com/news/synthetic-iv'),
 makeSource('release-copy','leekduck','iv-release','official-original','https://leekduck.com/posts/synthetic-iv'),
 makeSource('cpm','pokemon-go','iv-cpm','official-original','https://pokemongo.com/news/synthetic-cpm'),
 makeSource('cpm-copy','gohub','iv-cpm','upstream-gm','https://pokemongohub.net/post/synthetic-cpm')
];
const reg={schema:1,mode:'synthetic',epoch:7,reviewedAt:past,expiresAt:future,sources};
const artifacts=new Map();
function obs(sourceId,subject,cond,value,extra={}){
 const b=Buffer.from(canonical({fictional:true,subject,cond,value})),h=sha256(b);artifacts.set(h,b);
 return {sourceId,url:sources.find(s=>s.id===sourceId).urls[0],subject,conditions:cond,value,artifactSha256:h,observedAt:past,effectiveAt:past,reviewedAt:time,...extra};
}
function open(rows,registry=reg,{clock=()=>now,min=7,modifyTrust=()=>{},docExtra={}}={}){
 const doc={schema:1,mode:'synthetic',epoch:registry.epoch,checkedAt:time,observations:rows,...docExtra},rb=Buffer.from(canonical(registry)),eb=Buffer.from(canonical(doc));
 let trust={registrySha256:sha256(rb),evidenceSha256:sha256(eb),epoch:registry.epoch};
 modifyTrust(trust);
 const intake=openIntake({registryBytes:rb,evidenceBytes:eb,readTrust:()=>trust,minimumEpoch:min,clock});
 return {intake,revoke:()=>{trust={...trust,epoch:trust.epoch+1}}};
}
const old=baseline(),id='action:Collector (bonus)',cond=conditions(id),value={xp:old.actions[id.slice(7)].xp+1,egg:old.actions[id.slice(7)].egg,unconfirmed:false};
const a=obs('official',id,cond,value),b=obs('news',id,cond,value),c=obs('hub',id,cond,value),d=obs('independent',id,cond,value),e=obs('independent2',id,cond,value);
const xp=(rows,registry=reg,opts={})=>candidateXP(old,open(rows,registry,opts).intake,artifacts,{clock:()=>now});
const altered=(sourceId,p)=>({...reg,sources:sources.map(s=>s.id===sourceId?{...s,...p}:s)});
eq(xp([a]).status,'candidate');eq(xp([a]).database.actions[id.slice(7)].xp,value.xp);
eq(xp([b,c]).status,'blocked'); // derivative reports are not independent
eq(xp([d,e]).status,'candidate');
eq(xp([d]).status,'blocked');
eq(xp([d,e],altered('independent2',{lineage:d.sourceId==='independent'?'direct-observation-a':'unused'})).status,'blocked');
eq(xp([a,obs('news',id,cond,{...value,xp:value.xp+1})]).status,'blocked');
eq(xp([a,obs('news',id,cond,{...value,xp:value.xp+1})],altered('news',{enabled:false,rights:'pending'})).status,'blocked');
eq(xp([a],altered('official',{enabled:false,rights:'revoked'})).status,'blocked');
eq(xp([obs('official',id,{...cond,eventBonus:true},value)]).status,'blocked');
eq(xp([]).status,'unchanged');
eq(old.actions[id.slice(7)].xp,value.xp-1);
fails(()=>xp([obs('official','action:unknown',cond,value)]),/Unsupported XP/);
fails(()=>xp([obs('official',id,cond,{...value,xp:-1})]),/Invalid reward/);
fails(()=>xp([a,a]),/Duplicate/);
fails(()=>xp([{...a,url:'https://pokemongo.com.evil.invalid/news/synthetic-xp'}]),/unregistered/);
fails(()=>xp([a],altered('official',{urls:['https://leekduck.com/posts/synthetic-xp']})),/Malformed/);
fails(()=>xp([a],altered('official',{scopes:['retrieve']})),/lacks rights/);
fails(()=>xp([a],altered('official',{thirdPartyCleared:false})),/lacks rights/);
fails(()=>xp([a],altered('official',{attribution:''})),/lacks rights/);
fails(()=>xp([a],{...reg,mode:'real'}),/Only current isolated/);
fails(()=>xp([a],reg,{min:8}),/rolled-back/);
fails(()=>xp([a],reg,{modifyTrust:t=>t.evidenceSha256='0'.repeat(64)}),/Untrusted/);
fails(()=>xp([{...a,effectiveAt:future}]),/Malformed/);
fails(()=>xp([{...a,artifactSha256:'0'.repeat(64)}]),/artifact mismatch/);
fails(()=>xp([a],reg,{docExtra:{checkedAt:new Date(now-MAX_AGE-1).toISOString()}}),/stale/);
let clock=now;const opened=open([a],reg,{clock:()=>clock});
clock=now+120_000;fails(()=>candidateXP(old,opened.intake,artifacts,{clock:()=>clock}),/Expired/);
const revoked=open([a]);revoked.revoke();fails(()=>candidateXP(old,revoked.intake,artifacts,{clock:()=>now}),/revoked/);
fails(()=>candidateXP(old,{mode:'synthetic'},artifacts),/Only isolated/);
const officialLevels=[10,20,30,40,50,60,70,80].map(i=>old.levels[i-1]);
eq(officialLevels,[48000,258000,1083000,3953000,12753000,34353000,85853000,203353000]); // spot check existing public baseline against official published milestones, not full table
// Exact existing public IV baseline is read-only; generated upstream and new form fictional.
const raw=fs.readFileSync(process.argv[2],'utf8'),base=JSON.parse(raw);
eq(gitBlob(raw),'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab');
const gm={timestamp:'2026-12-20 11:00:00',pokemon:base.data.groups.flatMap(g=>g.forms.map(f=>({speciesId:f.id,speciesName:f.name,dex:g.dex,baseStats:{atk:f.stats[0],def:f.stats[1],hp:f.stats[2]},types:f.types,released:true}))),shadowPokemon:base.data.groups.flatMap(g=>g.forms.filter(f=>f.shadow).map(f=>f.id))};
for(const f of base.megaForms){const g=base.data.groups.find(g=>g.dex===f.dex);const suffix=f.kind==='primal'?'Primal':f.id.endsWith('_x')?'Mega X':f.id.endsWith('_y')?'Mega Y':f.id.endsWith('_z')?'Mega Z':'Mega';gm.pokemon.push({speciesId:f.id,speciesName:g.name+' ('+suffix+')',dex:f.dex,types:f.types,released:true,tags:['mega']})}
const root=fs.mkdtempSync(path.join(os.tmpdir(),'i19-d91-'));const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
try{
 git('init','-q');git('config','user.name','Synthetic fixture');git('config','user.email','fixture@example.invalid');
 fs.mkdirSync(path.join(root,'src/data'),{recursive:true});fs.mkdirSync(path.join(root,'src/js/pokemon'),{recursive:true});
 fs.writeFileSync(path.join(root,'LICENSE'),'MIT License synthetic fixture only');
 fs.writeFileSync(path.join(root,'src/js/pokemon/Pokemon.js'),'var cpms = '+JSON.stringify(base.data.cpms)+';');
 gm.pokemon.push({speciesId:'fixture_new',speciesName:'Fixture',dex:9999,baseStats:{atk:100,def:100,hp:100},types:['normal'],released:true});
 fs.writeFileSync(path.join(root,'src/data/gamemaster.min.json'),JSON.stringify(gm));git('add','.');git('commit','-qm','Synthetic source fixture');
 const s=pinnedSource(root,git('rev-parse','HEAD'),now),bind={commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob};
 const source=obs('primary','iv-snapshot',{repository:'https://github.com/pvpoke/pvpoke.git'},bind);
 const rid='form:fixture_new',rc={...bind,availability:'actually-released'},rv={status:'released',region:'Synthetic test region'},release=obs('release',rid,rc,rv);
 const cpcond={...bind,unit:'cp-multiplier',levels:'1–50-half-levels'},cp=obs('cpm','cpm',cpcond,sha256(JSON.stringify(base.data.cpms)));
 const pol=(rows,registry=reg)=>ivPolicy(open(rows,registry).intake,s,artifacts,()=>now);
 eq(pol([source,release]).verifyRelease(rid,s),true);
 eq(pol([source,release]).verifyRelease('shadow:fixture_new',s),false);
 eq(pol([source,release]).verifyRelease(rid,{...s}),false);
 eq(pol([source,obs('release',rid,rc,{...rv,status:'announced'})]).verifyRelease(rid,s),false);
 eq(pol([source,obs('release-copy',rid,rc,rv)]).verifyRelease(rid,s),false);
 eq(pol([source,release,obs('release-copy',rid,rc,{...rv,status:'cancelled'})]).verifyRelease(rid,s),false);
 eq(pol([source,cp]).verifyCpm(s,base.data.cpms),true);
 eq(pol([source,cp]).verifyCpm(s,base.data.cpms.map(x=>x*.999)),false);
 eq(pol([source,obs('cpm-copy','cpm',cpcond,cp.value)]).verifyCpm(s,base.data.cpms),false);
 fails(()=>pol([source],altered('primary',{enabled:false,rights:'pending'})),/origin not reviewed/);
 fails(()=>pol([obs('primary','iv-snapshot',{repository:'https://github.com/pvpoke/pvpoke.git'},{...bind,commit:'a'.repeat(40)})]),/origin not reviewed/);
 fails(()=>candidateIV(base,open([source]).intake,s,artifacts,()=>now),/Unverified release/);
 const good=candidateIV(base,open([source,release]).intake,s,artifacts,()=>now);
 eq(good.status,'candidate');eq(good.delta.additions,[rid]);eq(base.version,4);
 const rev=open([source,release]),p=ivPolicy(rev.intake,s,artifacts,()=>now);rev.revoke();fails(()=>p.verifyRelease(rid,s),/revoked/);
 s.gm[0]^=1;fails(()=>ivPolicy(open([source,release]).intake,s,artifacts,()=>now),/Unverified local pinned snapshot/);
}finally{fs.rmSync(root,{recursive:true,force:true})}
console.log(JSON.stringify({checks:n,synthetic:true,production:false,remoteWrites:0}));
