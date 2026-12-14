// Private phase A engine. All effects are supplied by the caller.
import {normalizeLeakDuck,validateNormalized,canonical,plan} from './core.mjs';
import {validateEvidence,usableEvidence} from './freshness.mjs';
export const SOURCE='https://pokelitee.github.io/leak-duck/';
const FILE='rocket_lineups.json';
const fail=msg=>{throw Error(msg)};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const iso=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
const signature=d=>JSON.stringify(JSON.parse(canonical(d)).members.map(m=>[m.id,m.slots.map(s=>[s.slot,s.options.map(p=>p.id)])]));
export function lineupChanged(before,after){return !!before&&signature(before)!==signature(after)}
export function manifestEntry(raw){
 const x=raw?.files?.[FILE];
 if(!object(x)||!Number.isSafeInteger(x.size)||x.size<1||x.size>2_000_000||typeof x.sha256!=='string'||!/^[0-9a-f]{64}$/.test(x.sha256)||!iso(x.updated_at))fail('Invalid manifest entry');
 return {size:x.size,sha256:x.sha256,changedAt:x.updated_at};
}
export function initialState(){return {schema:1,control:{enabled:false,reviewedChanges:0},current:null,pending:null,lastAttemptAt:null,lastApiCheck:null,sourceChangedAt:null,sourceVerification:null,lastError:null,consecutiveFailures:0,lastReviewedSource:null,history:[]}}
export function validateState(s,iv){
 if(!object(s)||s.schema!==1||!object(s.control)||typeof s.control.enabled!=='boolean'||!Number.isSafeInteger(s.control.reviewedChanges)||s.control.reviewedChanges<0||s.control.reviewedChanges>3||!Array.isArray(s.history)||!Number.isSafeInteger(s.consecutiveFailures)||s.consecutiveFailures<0)fail('Invalid private state');
 if(![s.lastAttemptAt,s.lastApiCheck,s.sourceChangedAt].every(x=>x===null||iso(x)))fail('Invalid check metadata');
 if(s.lastDailyAttemptAt!==undefined&&s.lastDailyAttemptAt!==null&&(!iso(s.lastDailyAttemptAt)||!s.lastAttemptAt||Date.parse(s.lastDailyAttemptAt)>Date.parse(s.lastAttemptAt)))fail('Invalid daily metadata');
 if(s.sourceVerification!==null)validateEvidence(s.sourceVerification);
 if(s.lastError!==null&&typeof s.lastError!=='string')fail('Invalid error metadata');
 const rev=x=>{if(!object(x)||!Number.isSafeInteger(x.revision)||x.revision<1||!iso(x.approvedAt)||!iso(x.sourceChangedAt)||typeof x.sourceHash!=='string'||!/^[0-9a-f]{64}$/.test(x.sourceHash)||!Number.isSafeInteger(x.ivRevision)||x.ivRevision<1||!(x.recoveredFrom===null||Number.isSafeInteger(x.recoveredFrom)&&x.recoveredFrom>=1&&x.recoveredFrom<x.revision))fail('Invalid revision');validateNormalized(x.data,iv)};
 if(s.current!==null)rev(s.current);
 if(s.lastReviewedSource!==null)validateNormalized(s.lastReviewedSource,iv);
 if((s.current===null)!==(s.lastReviewedSource===null))fail('Missing reviewed baseline');
 let prev=0;for(const h of s.history){rev(h);if(h.revision<=prev)fail('Invalid history order');prev=h.revision}
 if(s.history.length&&(s.current===null||prev>=s.current.revision))fail('Invalid current revision');
 if(s.pending!==null){
  if(!object(s.pending)||!['baseline-review','change-review','candidate'].includes(s.pending.action)||!Number.isSafeInteger(s.pending.revision)||s.pending.revision!==(s.current?s.current.revision+1:1)||!iso(s.pending.observedAt)||!iso(s.pending.sourceChangedAt)||typeof s.pending.sourceHash!=='string'||!/^[0-9a-f]{64}$/.test(s.pending.sourceHash))fail('Invalid pending revision');
  validateNormalized(s.pending.data,iv);
 }
 return s;
}
export async function inspectSource(read,digest,iv){
 const first=manifestEntry(JSON.parse((await read('manifest.json',256000)).text));
 const body=await read(FILE,2_000_000);
 if(body.size!==first.size||await digest(body)!==first.sha256)fail('Source integrity mismatch');
 const second=manifestEntry(JSON.parse((await read('manifest.json',256000)).text));
 if(JSON.stringify(first)!==JSON.stringify(second))fail('Source changed during fetch; retry later');
 return {data:normalizeLeakDuck(JSON.parse(body.text),iv),sourceHash:first.sha256,changedAt:first.changedAt};
}
export async function check(s,iv,{read,digest,verify,now,force=false}){
 validateState(s,iv);if(!iso(now))fail('Invalid clock');
 if(!s.control.enabled)return {state:s,status:'paused'};
 if(s.lastAttemptAt&&Date.parse(now)<Date.parse(s.lastAttemptAt))fail('Clock moved backwards');
 if(!force&&s.lastAttemptAt&&Date.parse(now)-Date.parse(s.lastAttemptAt)<86400000)return {state:s,status:'not-due'};
 try{
  const result=await inspectSource(read,digest,iv);
  if(Date.parse(result.changedAt)>Date.parse(now)+300000)fail('Source timestamp is in future');
  if(s.sourceChangedAt&&Date.parse(result.changedAt)<Date.parse(s.sourceChangedAt))fail('Source timestamp regressed');
  if(s.current&&s.current.data.members.some(m=>!result.data.members.some(n=>n.id===m.id)))fail('Member coverage regressed; investigate manually');
  const verification=validateEvidence(await verify(now));
  if(!usableEvidence(verification,result.changedAt,now)||s.sourceVerification&&Date.parse(verification.verifiedAt)<Date.parse(s.sourceVerification.verifiedAt))fail('Rocket source verification not current');
  const p=plan(s.current,result.data,s.control,iv);
  const pending=p.action==='unchanged'?null:{...p,sourceHash:result.sourceHash,sourceChangedAt:result.changedAt,observedAt:now};
  const next={...s,pending,lastAttemptAt:now,lastApiCheck:now,sourceChangedAt:result.changedAt,sourceVerification:verification,lastError:null,consecutiveFailures:0};
  return {state:validateState(next,iv),status:p.action};
 }catch{
  // Fail closed: previous validated data and pending review retained; no input is logged.
  return {state:{...s,lastAttemptAt:now,lastError:'source-or-validation-failure',consecutiveFailures:Math.min(Number.MAX_SAFE_INTEGER,s.consecutiveFailures+1)},status:'rejected'};
 }
}
export function approve(s,iv,{revision,sourceHash,now,countHumanReview=true}){
 validateState(s,iv);if(!s.control.enabled||s.lastError||!s.pending||!iso(now)||revision!==s.pending.revision||sourceHash!==s.pending.sourceHash)fail('Approval mismatch or paused');
 if(!s.lastApiCheck||Date.parse(now)-Date.parse(s.lastApiCheck)>86400000||Date.parse(now)<Date.parse(s.lastApiCheck))fail('Approval requires recent source check');
 if(!usableEvidence(s.sourceVerification,s.pending.sourceChangedAt,now))fail('Source verification expired');
 const p=s.pending;const actual=countHumanReview===true&&lineupChanged(s.lastReviewedSource,p.data);
 const next={...s,control:{...s.control,reviewedChanges:Math.min(3,s.control.reviewedChanges+(actual?1:0))},lastReviewedSource:p.data,history:s.current?[...s.history,s.current]:s.history,current:{revision:p.revision,data:p.data,approvedAt:now,sourceHash:p.sourceHash,sourceChangedAt:p.sourceChangedAt,ivRevision:iv.version,recoveredFrom:null},pending:null};
 return validateState(next,iv);
}
export function recover(s,iv,{revision,now}){
 validateState(s,iv);if(s.control.enabled||!s.current||!iso(now)||s.current.revision===Number.MAX_SAFE_INTEGER)fail('Pause before recovery');
 const old=s.history.find(x=>x.revision===revision);if(!old)fail('Unknown historical revision');
 const next={...s,history:[...s.history,s.current],current:{revision:s.current.revision+1,data:old.data,approvedAt:now,sourceHash:old.sourceHash,sourceChangedAt:old.sourceChangedAt,ivRevision:iv.version,recoveredFrom:old.revision},pending:null};
 return validateState(next,iv);
}
