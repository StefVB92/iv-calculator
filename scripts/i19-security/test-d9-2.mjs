import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import * as iv from '../iv-maintenance/core.mjs';import * as xp from '../xp-maintenance/core.mjs';
import {runCycle} from '../iv-maintenance/cycle.mjs';import {runReviewedXPCycle} from '../xp-maintenance/cycle.mjs';
import {createLocalAuthority} from './authority.mjs';
const ivRaw=readFileSync(process.argv[2]??'iv-baseline.json','utf8');
const ivBlob=''+iv.gitBlob(ivRaw); // Hosted workflow pins the exact verified production blob below.
assert.equal(ivBlob,'5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab');
const keys={iv:randomBytes(32),xp:randomBytes(32)}, cores={iv,xp}, now=Date.parse('2026-12-20T13:00:00Z');
let count=0;function check(v,m){assert.ok(v,m);count++}function eq(a,b,m){assert.deepEqual(a,b,m);count++}function deny(fn,m){assert.throws(fn,m);count++}async function rejected(fn,m){await assert.rejects(fn,m);count++}
deny(()=>createLocalAuthority({ivRaw,ivBlob,keys:{iv:keys.iv,xp:keys.iv}}),/Distinct/);
const a=createLocalAuthority({ivRaw,ivBlob,now,keys});let {iv:ivToken,xp:xpToken,legacy,reader}=a.credentials;
const o=a.owner,g=()=>a.snapshot().commit,change=(kind,more={})=>a.changeGate(o,g(),{kind,...more}),head=db=>a.head(db);
const patch=(db,kind,key=keys[db])=>{const files=a.read(db),c=cores[db],state=c.verify(files,key).record;return c.plan({files,key,now,request:{kind:kind??(state.enabled?'stop':'enable'),enableApproved:true},activationApproved:true,globalStop:false}).files;};
const prepare=(db,token=db==='iv'?ivToken:xpToken,w=patch(db))=>a.prepare(token,db,head(db),g(),w);
const finish=(db,t)=>a.finish(db==='iv'?ivToken:xpToken,t);
const unchanged=(before)=>eq([head('iv'),head('xp')],before,'No data/control ref mutation');
try{
 const initial=[head('iv'),head('xp')];eq(a.snapshot().gate.mode,'closed');
 for(const [db,t] of [['iv',ivToken],['xp',xpToken]]){deny(()=>prepare(db,t),/Closed/);deny(()=>a.rotate(o,db,g(),head(db),keys[db],randomBytes(32)),/maintenance/)}unchanged(initial);
 deny(()=>a.changeGate(ivToken,g(),{kind:'open'}),/Operator/);deny(()=>a.changeGate(reader,g(),{kind:'open'}),/Operator/);deny(()=>a.changeGate('missing',g(),{kind:'open'}),/Unauthenticated/);deny(()=>change('permit',{db:'iv'}),/No permits/);
 const t0=g();change('trust',{epoch:1,registrySha256:'a'.repeat(64),evidenceSha256:'b'.repeat(64)});eq(a.snapshot().gate.trust.epoch,1);deny(()=>change('trust',{epoch:1,registrySha256:'c'.repeat(64),evidenceSha256:'d'.repeat(64)}),/rollback/);deny(()=>a.changeGate(o,t0,{kind:'open'}),/Stale/);
 change('open');eq(a.snapshot().gate.permitted,{iv:false,xp:false});deny(()=>prepare('iv'),/Closed/);change('permit',{db:'iv'});deny(()=>prepare('xp'),/Closed/);
 deny(()=>prepare('iv',xpToken),/Cross-database/);deny(()=>prepare('iv',legacy),/legacy/);deny(()=>prepare('iv',reader),/legacy/);deny(()=>prepare('iv','fake'),/Unauthenticated/);deny(()=>a.prepare(ivToken,'main',head('iv'),g(),patch('iv')),/Unmanaged/);
 deny(()=>a.prepare(ivToken,'iv',head('iv'),g(),{'evil.js':'no'}),/mismatch|Invalid|Only verified/);deny(()=>a.prepare(ivToken,'iv',head('iv'),g(),{[iv.STATE]:'{}'}),/Invalid/);deny(()=>a.prepare(ivToken,'iv',head('iv'),g(),{[iv.STATE]:a.read('xp')[xp.STATE]}));
 deny(()=>a.finish(ivToken,{}),/Forged/);const good=prepare('iv');deny(()=>a.finish(xpToken,good),/wrong actor/);const goodHead=finish('iv',good);eq(head('iv'),goodHead);eq(head('xp'),initial[1]);deny(()=>finish('iv',good),/Forged/);
 change('permit',{db:'xp'});const x0=head('iv'),y0=head('xp');const x=prepare('iv'),y=prepare('xp');check(finish('iv',x)!==x0);check(finish('xp',y)!==y0);eq(iv.verify(a.read('iv'),keys.iv).record.revision,4);eq(xp.verify(a.read('xp'),keys.xp).record.revision,3);
 const same1=prepare('iv'),same2=prepare('iv');finish('iv',same1);deny(()=>finish('iv',same2),/transaction rejected/);
 for(const [db,t] of [['iv',ivToken],['xp',xpToken]])if(!cores[db].verify(a.read(db),keys[db]).record.enabled)finish(db,prepare(db,t,patch(db,'enable')));
 const beforeStop=[head('iv'),head('xp')],inFlight=prepare('iv'),other=prepare('xp');change('stop');deny(()=>finish('iv',inFlight),/Closed/);deny(()=>finish('xp',other),/Closed/);for(const db of ['iv','xp'])deny(()=>prepare(db),/Closed/);unchanged(beforeStop);
 // Existing cycle pause/stop bypass the client gate; the authoritative store must reject anyway.
 const closedRead=()=>({commit:g(),gate:{schema:1,sequence:1,globalOpen:false,permitted:{iv:false,xp:false,rocket:false}}});
 await rejected(()=>runCycle({store:a.store(ivToken,'iv',g()),key:keys.iv,request:{kind:'pause'},now,activationApproved:true,readGate:()=>false}),/Closed/);
 await rejected(()=>runReviewedXPCycle({store:a.store(xpToken,'xp',g()),key:keys.xp,request:{kind:'stop'},now,activationApproved:true},{readSnapshot:closedRead}),/Closed/);unchanged(beforeStop);
 change('open');change('permit',{db:'iv'});const stale=prepare('iv');change('stop');change('open');change('permit',{db:'iv'});deny(()=>finish('iv',stale),/stale gate/);unchanged(beforeStop);
 // Stop applied AFTER auth/preflight and BEFORE the actual atomic ref transaction.
 const race=prepare('iv');deny(()=>a.finish(ivToken,race,{beforeAtomicTest:()=>change('stop')}),/transaction rejected/);unchanged(beforeStop);
 change('open');change('permit',{db:'iv'});const race2=prepare('iv');deny(()=>a.finish(ivToken,race2,{beforeAtomicTest:()=>{change('stop');change('open');change('permit',{db:'iv'})}}),/transaction rejected/);unchanged(beforeStop);
 const race3=prepare('iv'),winner=prepare('iv');deny(()=>a.finish(ivToken,race3,{beforeAtomicTest:()=>finish('iv',winner)}),/transaction rejected/);check(head('iv')!==beforeStop[0]);eq(head('xp'),beforeStop[1]);
 change('permit',{db:'xp'});const revoke=prepare('xp');change('revoke',{db:'xp'});deny(()=>finish('xp',revoke),/Closed/);deny(()=>prepare('xp'),/Closed/);check(finish('iv',prepare('iv'))===head('iv'));
 change('stop');const oldIvToken=ivToken;ivToken=a.renewWriter(o,'iv',g());deny(()=>a.renewWriter(xpToken,'xp',g()),/Operator/);change('maintenance');deny(()=>prepare('iv'),/Closed/);deny(()=>prepare('xp'),/Closed/);
 const newIV=randomBytes(32),newXP=randomBytes(32),snapIV=iv.verify(a.read('iv'),keys.iv),snapXP=xp.verify(a.read('xp'),keys.xp);
 deny(()=>a.rotate(o,'iv',g(),head('iv'),randomBytes(32),newIV),/Wrong/);deny(()=>a.rotate(o,'iv',g(),head('iv'),keys.iv,keys.xp),/cross-database/);deny(()=>a.rotate(ivToken,'iv',g(),head('iv'),keys.iv,newIV),/Operator/);
 a.rotate(o,'iv',g(),head('iv'),keys.iv,newIV);deny(()=>iv.verify(a.read('iv'),keys.iv));eq(iv.verify(a.read('iv'),newIV).record,snapIV.record);eq(iv.verify(a.read('iv'),newIV).raw,snapIV.raw);eq(xp.verify(a.read('xp'),keys.xp).record,snapXP.record);
 a.rotate(o,'xp',g(),head('xp'),keys.xp,newXP);deny(()=>xp.verify(a.read('xp'),keys.xp));eq(xp.verify(a.read('xp'),newXP).record,snapXP.record);eq(xp.verify(a.read('xp'),newXP).raw,snapXP.raw);deny(()=>xp.verify(a.read('xp'),newIV));deny(()=>iv.verify(a.read('iv'),newXP));
 keys.iv=newIV;keys.xp=newXP;change('open');eq(a.snapshot().gate.permitted,{iv:false,xp:false});change('permit',{db:'iv'});change('permit',{db:'xp'});deny(()=>prepare('iv',oldIvToken),/Unauthenticated/);deny(()=>a.renewWriter(o,'iv',g()),/closed/);
 // Actual core cycles continue to operate through the server-backed store.
 for(const [db,t] of [['iv',ivToken],['xp',xpToken]])if(cores[db].verify(a.read(db),keys[db]).record.enabled)finish(db,prepare(db,t,patch(db,'stop')));
 await runCycle({store:a.store(ivToken,'iv',g()),key:keys.iv,request:{kind:'enable',enableApproved:true},now,activationApproved:true,readGate:()=>true});eq(iv.verify(a.read('iv'),keys.iv).record.enabled,true);
 await runReviewedXPCycle({store:a.store(xpToken,'xp',g()),key:keys.xp,request:{kind:'enable',enableApproved:true},now,activationApproved:true},{readSnapshot:()=>({commit:g(),gate:{schema:1,sequence:3,globalOpen:true,permitted:{iv:true,xp:true,rocket:false}}})});eq(xp.verify(a.read('xp'),keys.xp).record.enabled,true);
 const final=[head('iv'),head('xp')];change('stop');unchanged(final);eq(a.snapshot().gate.permitted,{iv:false,xp:false});eq(iv.verify(a.read('iv'),keys.iv).raw,snapIV.raw);eq(xp.verify(a.read('xp'),keys.xp).raw,snapXP.raw);
 console.log(JSON.stringify({assertions:count,passed:count,localBareGit:true,liveGitHubProof:false,production:false,remoteWrites:0}));
}finally{a.close()}
