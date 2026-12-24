// Shared isolated manual-correction proof and persistent semantic locks.
// Source verification is done by the respective IV/XP adapter BEFORE
// creating the proposal. A digest from an operator/test trust reader is
// independent of source bytes; this API never grants production authority.
import {createHash} from 'node:crypto';
const need=(v,m)=>{if(!v)throw Error(m)};
const hash=b=>createHash('sha256').update(b).digest('hex');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const own=(o,k)=>Object.hasOwn(o,k);
const normalized=x=>Array.isArray(x)?x.map(normalized):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,normalized(x[k])])):x;
export const canonicalManual=x=>JSON.stringify(normalized(x));
const equal=(a,b)=>canonicalManual(a)===canonicalManual(b);
const time=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s?Date.parse(s):NaN;
const shape=(o,k)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k;
function valueAt(map,id){return own(map,id)?map[id]:null;}
export function manualEdits(before,after){
 const edits=[];
 for(const id of [...new Set([...Object.keys(before),...Object.keys(after)])].sort()){
  const a=valueAt(before,id),b=valueAt(after,id);
  if(!equal(a,b))edits.push({id,before:a,after:b});
 }
 return edits;
}
export function manualProposal({database,beforeRaw,afterRaw,before,after,sourceProof,reason,preparedAt,now}){
 need(['iv','xp'].includes(database)&&typeof beforeRaw==='string'&&typeof afterRaw==='string'&&typeof reason==='string'&&reason.trim()===reason&&reason.length>=12&&reason.length<=500&&Number.isFinite(preparedAt)&&Number.isFinite(now)&&preparedAt<=now&&now-preparedAt<=15*60*1000,'Invalid or stale manual review');
 need(sourceProof!==null&&typeof sourceProof==='object'&&!Array.isArray(sourceProof)&&Object.keys(sourceProof).length>0,'Missing independently reviewed manual source proof');
 const edits=manualEdits(before,after);
 need(edits.length>0&&edits.length<=100&&edits.every(e=>e.before!==null&&e.after!==null),'Manual correction requires compatible existing values');
 return {schema:1,mode:'isolated-manual',database,beforeHash:hash(beforeRaw),afterHash:hash(afterRaw),
  reason,preparedAt:new Date(preparedAt).toISOString(),edits,sourceProof:structuredClone(sourceProof)};
}
export function approveManual(proposal,approvalBytes,trustedApprovalSha256){
 need(Buffer.isBuffer(approvalBytes)&&approvalBytes.length>0&&approvalBytes.length<=256000&&hex(trustedApprovalSha256)&&hash(approvalBytes)===trustedApprovalSha256,'Untrusted manual approval digest');
 need(approvalBytes.toString('utf8')===canonicalManual(proposal),'Manual approval does not bind exact proposal');
 return {approval:JSON.parse(approvalBytes),approvalSha256:trustedApprovalSha256};
}
export function verifyManualProof(proof,{database,beforeRaw,afterRaw,before,after,now}){
 need(shape(proof,'approval,approvalSha256')&&hex(proof.approvalSha256)&&hash(canonicalManual(proof.approval))===proof.approvalSha256,'Manual proof integrity mismatch');
 const p=proof.approval;
 need(shape(p,'afterHash,beforeHash,database,edits,mode,preparedAt,reason,schema,sourceProof')&&p.schema===1&&p.mode==='isolated-manual'&&p.database===database&&p.beforeHash===hash(beforeRaw)&&p.afterHash===hash(afterRaw)&&time(p.preparedAt)<=now&&typeof p.reason==='string'&&p.reason.trim()===p.reason&&p.reason.length>=12&&p.reason.length<=500&&p.sourceProof&&typeof p.sourceProof==='object'&&!Array.isArray(p.sourceProof)&&Object.keys(p.sourceProof).length>0,'Manual proof does not bind revision');
 const expected=manualEdits(before,after);
 need(expected.length>0&&expected.length<=100&&expected.every(e=>e.before!==null&&e.after!==null)&&equal(expected,p.edits),'Manual proof does not bind exact edited values');
 return p.edits;
}
export function retainLocks(locks,after){
 const conflicts=[];
 for(const [id,value] of locks)if(!equal(value,valueAt(after,id)))conflicts.push({id,protected:structuredClone(value),proposed:structuredClone(valueAt(after,id))});
 if(conflicts.length){const e=Error('Manual correction conflict: '+conflicts.map(c=>c.id).join(', '));e.conflicts=conflicts;throw e;}
}
export function applyLocks(locks,edits,after){
 const proposed=new Map(locks);for(const r of edits)proposed.set(r.id,structuredClone(r.after));
 retainLocks(proposed,after);return proposed;
}

// A correction is provisional. Independent automatic evidence may confirm it
// (same effective epoch or newer) or replace it (strictly newer effective
// epoch). Re-fetching an old fact never establishes a newer effective epoch.
export function manualEffectiveFloor(proof,id){
 const p=proof.approval.sourceProof;
 const observations=p.mode==='reviewed-manual-intake'?p.support.find(x=>x.id===id)?.observations:
  p.rows.filter(x=>x.id===id).flatMap(x=>x.evidence??[]);
 need(Array.isArray(observations)&&observations.length&&observations.every(o=>Number.isFinite(time(o.effectiveAt))),'Missing manual effective evidence');
 return Math.max(...observations.map(o=>time(o.effectiveAt)));
}
export function automaticResolution({id,locks,floors,after,observations,checkedAt,now,source}){
 if(!locks.has(id)||!own(after,id)||!Array.isArray(observations)||!observations.length)return null;
 const before=locks.get(id),proposed=after[id],floor=floors.get(id),same=equal(before,proposed);
 if(!Number.isFinite(floor)||!Number.isFinite(time(checkedAt))||time(checkedAt)>now||now-time(checkedAt)>900000||
  !observations.every(o=>equal(o.value,proposed)&&Number.isFinite(time(o.effectiveAt))&&time(o.effectiveAt)<=time(checkedAt)&&
   (same?time(o.effectiveAt)>=floor:time(o.effectiveAt)>floor)))return null;
 return {id,before:structuredClone(before),after:structuredClone(proposed),kind:same?'confirmed':'superseded',checkedAt,source:structuredClone(source),observations:structuredClone(observations)};
}
export function replayResolutions(locks,floors,after,resolutions,now){
 need(Array.isArray(resolutions)&&resolutions.length<=locks.size,'Invalid automatic resolution list');
 const next=new Map(locks),nf=new Map(floors);
 for(const r of resolutions){
  const expected=automaticResolution({id:r.id,locks:next,floors:nf,after,observations:r.observations,checkedAt:r.checkedAt,now,source:r.source});
  need(expected&&equal(expected,r),'Automatic resolution not bound to active correction and newer evidence');
  next.delete(r.id);nf.delete(r.id);
 }
 retainLocks(next,after);
 return {locks:next,floors:nf};
}
