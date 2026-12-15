// Isolated synthetic policy and interruption checks on the exact historical Rev4 baseline.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {candidate,diff,gitBlob,migrate,verify,plan,sourceFresh,dailyDue,LEGACY,STATUS,RETRY_MS,MAX_SOURCE_AGE_MS} from './core.mjs';
import {runCycle,SourceUnavailable} from './cycle.mjs';
const raw=fs.readFileSync(process.argv[2],'utf8'),base=JSON.parse(raw),key=Buffer.alloc(32,23),start=Date.parse('2026-12-15T04:17:00Z');let n=0;
const eq=(a,b)=>{assert.deepEqual(a,b);n++};const ok=a=>{assert.ok(a);n++};const throws=(f,p)=>{assert.throws(f,p);n++};const rejects=async(f,p)=>{await assert.rejects(f,p);n++};
eq(gitBlob(raw),'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab');
eq(sourceFresh(start,start+MAX_SOURCE_AGE_MS),true);eq(sourceFresh(start,start+MAX_SOURCE_AGE_MS+1),false);eq(sourceFresh(start+1,start),false);eq(sourceFresh(NaN,start),false);
const altered=structuredClone(base),f=altered.data.groups[0].forms[0],original=f.stats[0];f.stats[0]=original*1.25;eq(diff(base,altered).anomalies,[]);f.stats[0]=original*1.25+.01;eq(diff(base,altered).anomalies,['stats:'+f.id]);
// Synthetic exact-data-derived source; no independent release evidence is asserted.
const gm={timestamp:'2026-12-15 01:00:00',pokemon:base.data.groups.flatMap(g=>g.forms.map(f=>({speciesId:f.id,speciesName:f.name,dex:g.dex,baseStats:{atk:f.stats[0],def:f.stats[1],hp:f.stats[2]},types:f.types,released:true}))),shadowPokemon:base.data.groups.flatMap(g=>g.forms.filter(f=>f.shadow).map(f=>f.id))};
for(const f of base.megaForms){const g=base.data.groups.find(g=>g.dex===f.dex);const suffix=f.kind==='primal'?'Primal':f.id.endsWith('_x')?'Mega X':f.id.endsWith('_y')?'Mega Y':f.id.endsWith('_z')?'Mega Z':'Mega';gm.pokemon.push({speciesId:f.id,speciesName:`${g.name} (${suffix})`,dex:f.dex,types:f.types,released:true,tags:['mega']})}
gm.pokemon.find(p=>p.speciesId==='bulbasaur').baseStats.atk++;
const snapshot=(cpms=base.data.cpms)=>{const a=Buffer.from(JSON.stringify(gm)),b=Buffer.from('var cpms = '+JSON.stringify(cpms)+';');return {commit:'a'.repeat(40),gm:a,cpms:b,gameMasterBlob:gitBlob(a),cpmsBlob:gitBlob(b),checkedAt:start}};
const policy={now:start,sourceRightsVerified:true,verifyPinnedSnapshot:()=>true,verifyRelease:()=>false};
const changed=candidate(base,snapshot(),policy);eq(changed.status,'candidate');
let files=migrate(raw,key,{expectedBlob:gitBlob(raw),now:start,activationApproved:true}),head=0;
const store={head:()=>head,read:()=>files,commit:(expected,writes,{gate})=>{assert.equal(expected,head);if(!gate())throw Error('Gate rejected write');files={...files,...writes};head++;return head}};
const execute=(kind,now,extra={},sourceResult)=>{const p=plan({files,key,request:{kind,...extra},now,activationApproved:true,globalStop:false,sourceResult});files={...files,...p.files};return p};
execute('enable',start,{enableApproved:true});
throws(()=>execute('manual',start+MAX_SOURCE_AGE_MS+1,{},changed),/Stale source at publication/);
throws(()=>execute('daily',start,{}, {status:'unchanged'}),/Unreserved/);
let clock=start,reads=0;const args={store,key,request:{kind:'daily'},now:start,clock:()=>clock,activationApproved:true,readGate:()=>true,policy,readSource:async()=>{reads++;const state=verify(files,key).record;ok(state.daily.pending);throw new SourceUnavailable('synthetic')}};
// Simulate hard termination after reservation is durably stored but before source starts.
const cut={...store,commit(...args){store.commit(...args);throw Error('Process terminated after reservation')}};
for(let i=0;i<4;i++){clock=start+i*RETRY_MS;await rejects(runCycle({...args,store:cut,now:clock}),/terminated/);const s=verify(files,key).record;eq(s.daily.attempts,i+1);ok(s.daily.pending);eq(dailyDue(s,clock+RETRY_MS-1),false);eq((await runCycle({...args,now:clock})).status,'not-due');eq(reads,0);eq(files[LEGACY],raw)}
clock=start+4*RETRY_MS;eq((await runCycle({...args,now:clock})).status,'attempts-exhausted');let s=verify(files,key).record;eq(s.daily.attempts,4);eq(s.daily.complete,true);eq(s.daily.pending,undefined);eq(s.notices.filter(n=>n.id==='failure:2026-12-15').length,1);eq((await runCycle({...args,now:clock})).status,'not-due');eq(reads,0);
// Next local day creates a new attempt; stale/superseded reservation cannot finish.
clock=start+86400000;let p=execute('begin-daily',clock);const first=p.record.daily.pending;eq(p.record.daily.attempts,1);clock+=RETRY_MS;p=execute('begin-daily',clock);eq(p.record.daily.attempts,2);throws(()=>execute('daily',clock,{attemptId:first},{status:'unchanged'}),/superseded/);execute('daily',clock,{attemptId:p.record.daily.pending},{status:'unchanged'});eq(verify(files,key).record.daily.complete,true);eq(dailyDue(verify(files,key).record,clock+RETRY_MS),false);
// Stop or source age crossing the limit during the final commit gate cannot publish.
clock=start;let calls=0;const priorHead=head;await rejects(runCycle({...args,request:{kind:'manual'},now:start,clock:()=>calls++<2?start:start+MAX_SOURCE_AGE_MS+1,readSource:async()=>snapshot()}),/Gate rejected/);eq(head,priorHead);eq(files[LEGACY],raw);
// CPM policy must reject without independent evidence (synthetic callback only).
throws(()=>candidate(base,snapshot(base.data.cpms.map(x=>x*.999)),{...policy,verifyCpm:()=>false}),/Unverified CPM change/);
console.log(JSON.stringify({assertions:n,actualProduction:false,simulatedInterruptedAttempts:4,policy:'B9.2/B9.3'}));
