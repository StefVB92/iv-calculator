import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {TYPES,normalizeLeakDuck,validateNormalized,canonical,plan} from './rocket/core.mjs';
import {manifestEntry,inspectSource,initialState,validateState,check,approve,recover} from './rocket/engine.mjs';
const hash=text=>crypto.createHash('sha256').update(text,'utf8').digest('hex');
const size=text=>Buffer.byteLength(text,'utf8');
let count=0;
function eq(a,b){assert.deepEqual(a,b);count++}
function rejects(fn){assert.throws(fn);count++}
const copy=x=>JSON.parse(JSON.stringify(x));
const forms=['Alpha','Beta','Gamma','Delta','Epsilon'];
const iv={schema:1,version:1,simulated:false,data:{groups:forms.map((name,i)=>({name,dex:i+1,forms:[{id:name.toLowerCase(),name,types:['normal'],shadow:true}]}))}};
const labels=['Giovanni','Arlo','Cliff','Sierra',...TYPES.map(t=>t[0].toUpperCase()+t.slice(1)+'-type Male Grunt')];
const fixture=()=>Object.fromEntries(labels.map(label=>[label,[1,2,3].map(slot=>({slot,is_encounter:slot===1,pokemons:[{name:'Alpha',shiny_available:false,asset_url:'https://example.invalid/fixture.png'}]}))]));
const raw=fixture(),base=normalizeLeakDuck(raw,iv);
eq(base.members.length,22);eq(validateNormalized(base,iv),base);
eq(JSON.stringify(base).includes('asset_url'),false);
eq(JSON.stringify(base).includes('example.invalid'),false);
const reordered=Object.fromEntries(Object.entries(raw).reverse().map(([n,rows])=>[n,[...rows].reverse()]));
eq(canonical(normalizeLeakDuck(reordered,iv)),canonical(base));
for(const mutate of [
 x=>delete x.Giovanni,
 x=>delete x['Normal-type Male Grunt'],
 x=>x.Arlo.pop(),
 x=>x.Arlo[0].pokemons=[],
 x=>x.Arlo[0].pokemons[0].name='Unknown',
 x=>x.Arlo[0].pokemons[0].shiny_available='true',
 x=>x.Arlo[0].pokemons.push(copy(x.Arlo[0].pokemons[0])),
 x=>x.Arlo[0].is_encounter=false,
 x=>x.Arlo[0].slot=2,
 x=>x.Arlo[0].slot='1',
 x=>x['Unknown Grunt']=copy(x.Arlo)
]){const bad=copy(raw);mutate(bad);rejects(()=>normalizeLeakDuck(bad,iv))}
const ivNoShadow=copy(iv);ivNoShadow.data.groups[0].forms[0].shadow=false;
rejects(()=>normalizeLeakDuck(raw,ivNoShadow));
const ivAmbiguous=copy(iv);ivAmbiguous.data.groups[1].forms[0].name='Alpha';
rejects(()=>normalizeLeakDuck(raw,ivAmbiguous));
const extra=copy(base);extra.members[0].slots[0].options[0].asset_url='https://example.invalid/fixture.png';rejects(()=>validateNormalized(extra,iv));
const ivOnlyRegional=copy(iv);ivOnlyRegional.data.groups[0].forms[0].id='alpha_alolan';ivOnlyRegional.data.groups[0].forms[0].name='Alpha (Alolan)';rejects(()=>normalizeLeakDuck(raw,ivOnlyRegional));
const ivRegional=copy(iv);ivRegional.data.groups[0].forms.push({id:'alpha_alolan',name:'Alpha (Alolan)',types:['ice'],shadow:true});
const regional=copy(raw);regional.Arlo[0].pokemons[0].name='Alolan Alpha';
eq(normalizeLeakDuck(regional,ivRegional).members.find(m=>m.id==='arlo').slots[0].options[0].id,'alpha_alolan');
let now='2026-01-01T12:00:00Z';let reads=0;
const input=(data,{badHash=false,race=false}={})=>{
 const text=JSON.stringify(data),digest=hash(text);
 const manifest=JSON.stringify({files:{'rocket_lineups.json':{size:size(text),sha256:badHash?'0'.repeat(64):digest,updated_at:now}}});
 let manifests=0;
 return {read:async name=>{reads++;let value=name==='manifest.json'?manifest:text;if(name==='manifest.json'&&++manifests===2&&race){const m=JSON.parse(value);m.files['rocket_lineups.json'].sha256='1'.repeat(64);value=JSON.stringify(m)}return {text:value,size:size(value)}},digest:b=>hash(b.text),verify:async()=>({verifiedAt:now,runId:1,jobId:2}),now};
};
const initial=initialState();
eq((await check(initial,iv,input(raw))).status,'paused');eq(reads,0);
let s={...initial,control:{enabled:true,reviewedChanges:0}};
let result=await check(s,iv,input(raw));eq(result.status,'baseline-review');s=result.state;eq(s.current,null);eq(s.pending.revision,1);
rejects(()=>approve(s,iv,{revision:1,sourceHash:'0'.repeat(64),now}));
const accept=()=>{s=approve(s,iv,{revision:s.pending.revision,sourceHash:s.pending.sourceHash,now})};
accept();eq(s.current.revision,1);eq(s.control.reviewedChanges,0);eq(s.current.sourceHash,hash(JSON.stringify(raw)));eq(s.current.ivRevision,1);eq(s.current.recoveredFrom,null);
eq(validateState(copy(s),iv).current.revision,1);
eq((await check(s,iv,input(raw))).status,'not-due');
eq(s.sourceVerification.verifiedAt,now);
const old=copy(s);now='2026-01-02T12:00:00Z';
result=await check(s,iv,input(raw));eq(result.status,'unchanged');s=result.state;eq(s.current.revision,1);eq(s.pending,null);
now='2026-01-03T12:00:00Z';
result=await check(s,iv,input(raw,{badHash:true}));eq(result.status,'rejected');s=result.state;eq(s.current,old.current);eq(s.lastApiCheck,'2026-01-02T12:00:00Z');eq(s.consecutiveFailures,1);
eq((await check(s,iv,input(raw))).status,'not-due');
now='2026-01-04T12:00:00Z';
result=await check(s,iv,input(raw,{race:true}));eq(result.status,'rejected');s=result.state;eq(s.consecutiveFailures,2);
now='2026-01-05T12:00:00Z';result=await check(s,iv,input(raw));eq(result.status,'unchanged');s=result.state;eq(s.consecutiveFailures,0);
const shine=copy(raw);shine.Arlo[0].pokemons[0].shiny_available=true;
now='2026-01-06T12:00:00Z';result=await check(s,iv,input(shine));eq(result.status,'change-review');s=result.state;accept();eq(s.control.reviewedChanges,0);eq(s.current.revision,2);
for(let i=0;i<3;i++){const changed=copy(shine);changed.Arlo[0].pokemons[0].name=forms[i+1];now='2026-01-0'+(7+i)+'T12:00:00Z';result=await check(s,iv,input(changed));eq(result.status,'change-review');s=result.state;eq(s.control.reviewedChanges,i);accept();eq(s.control.reviewedChanges,i+1)}
const changed=copy(shine);changed.Arlo[0].pokemons[0].name='Epsilon';now='2026-01-10T12:00:00Z';result=await check(s,iv,input(changed));eq(result.status,'candidate');s=result.state;eq(s.current.revision,5);eq(s.pending.revision,6);eq(s.control.reviewedChanges,3);
s={...s,control:{...s.control,enabled:false}};rejects(()=>approve(s,iv,{revision:6,sourceHash:s.pending.sourceHash,now}));eq((await check(s,iv,input(changed))).status,'paused');
s=recover(s,iv,{revision:1,now});eq(s.current.revision,6);eq(canonical(s.current.data),canonical(base));eq(s.control.reviewedChanges,3);eq(s.pending,null);eq(s.history.length,5);eq(s.current.recoveredFrom,1);eq(s.current.sourceHash,s.history[0].sourceHash);
rejects(()=>recover(s,iv,{revision:999,now}));
const blocked={...s,control:{...s.control,enabled:true}};now='2026-01-11T12:00:00Z';
const rejected=await check(blocked,iv,{...input(raw),verify:async()=>{throw Error('missing evidence')}});eq(rejected.status,'rejected');eq(rejected.state.current,s.current);eq(rejected.state.sourceVerification,s.sourceVerification);
const invalid=copy(s);invalid.current.data.members[0].slots[0].options[0].id='missing';rejects(()=>validateState(invalid,iv));
console.log(JSON.stringify({assertions:count,scope:'synthetic normalization, validation, integrity, private revisions, recovery'}));
