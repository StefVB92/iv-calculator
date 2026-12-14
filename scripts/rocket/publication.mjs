// E2: pure Rocket publication contract. No network, repository writes or scheduler.
import {validateNormalized,canonical} from './core.mjs';
import {validateState} from './engine.mjs';
import {usableEvidence} from './freshness.mjs';
import {createHash} from 'node:crypto';
import {validateManifest,validatePayload} from './contract.mjs';
import {buildRocketCatalog,validateRocketCatalog} from './catalog.mjs';
export const TARGET='rocket-data';
const fail=m=>{throw Error(m)};
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const pos=x=>Number.isSafeInteger(x)&&x>0;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const git=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
const hash=t=>createHash('sha256').update(t,'utf8').digest('hex');
const bytes=t=>Buffer.byteLength(t,'utf8');
const pathFor=(v,h)=>'revisions/'+v+'-'+h+'.json';
export function verifyPackage(manifest,payload,iv){
 validateManifest(manifest,iv);
 if(typeof payload!=='string'||bytes(payload)!==manifest.size||hash(payload)!==manifest.sha256)fail('Payload integrity mismatch');
 return validatePayload(manifest,payload,iv);
}
export function makePackage(state,iv,now,{schema=1,catalog=null}={}){
 validateState(state,iv);
 if(!iso(now)||!state.current||state.pending)fail('No approved clean revision');
 const r=state.current,recovery=r.recoveredFrom!==null;
 if(Date.parse(r.approvedAt)>Date.parse(now))fail('Approval in future');
 let evidence={checkedAt:null,verifiedAt:null,runId:null,jobId:null};
 if(recovery){
  if(state.control.enabled)fail('Pause before recovery publication');
 }else{
  if(state.lastError||!state.control.enabled||!state.lastApiCheck||Date.parse(state.lastApiCheck)>Date.parse(now)||
  Date.parse(now)-Date.parse(state.lastApiCheck)>86400000||!usableEvidence(state.sourceVerification,r.sourceChangedAt,now)||
  canonical(state.lastReviewedSource)!==canonical(r.data))fail('Recent approved source required');
  evidence={checkedAt:state.lastApiCheck,verifiedAt:state.sourceVerification.verifiedAt,runId:state.sourceVerification.runId,jobId:state.sourceVerification.jobId};
 }
 if(![1,2].includes(schema))fail('Unsupported publication schema');
 const data=JSON.parse(canonical(r.data));
 if(schema===2){
  if(!catalog){if(iv.version!==r.ivRevision)fail('Exact revision reference required');catalog=buildRocketCatalog(data,iv)}
  validateRocketCatalog(catalog,data,r.ivRevision);
 }
 const payload=JSON.stringify({schema,version:r.revision,fictional:false,data,...(schema===2?{catalog}:{})});
 const sha256=hash(payload);
 const manifest={schema,version:r.revision,file:pathFor(r.revision,sha256),sha256,size:bytes(payload),minIvSchema:1,minIvVersion:r.ivRevision,
 source:{snapshotHash:r.sourceHash,changedAt:r.sourceChangedAt,approvedAt:r.approvedAt,...evidence},reviewedChanges:state.control.reviewedChanges,recoveredFrom:r.recoveredFrom};
 verifyPackage(manifest,payload,iv);
 return {manifest,payload};
}
// Dry-run planning only. A future writer must enforce the same head lease atomically.
export function planPublication({state,iv,now,previous,expectedHead,actualHead,target,activationApproved=false,revisionApproved=false,recoveryApproved=false,independent=false,historicalCatalog=null}){
 if(target!==TARGET||activationApproved!==true||revisionApproved!==true||!git(expectedHead)||expectedHead!==actualHead)fail('Publication not authorized or head changed');
 const schema=independent?2:1;
 if(previous&&previous.manifest.schema!==schema)fail('Publication schema mismatch');
 const oldPayload=previous?verifyPackage(previous.manifest,previous.payload,iv):null;
 const same=previous&&state.current?.revision===previous.manifest.version;
 const recovered=state.current?.recoveredFrom!==null&&state.current?.recoveredFrom!==undefined;
 if(independent&&recovered&&!same&&!historicalCatalog)fail('Historical catalog required for recovery');
 const catalog=independent?(same?oldPayload.catalog:recovered?historicalCatalog:null):null;
 const next=makePackage(state,iv,now,{schema,catalog}),m=next.manifest;
 let files;
 if(previous===null){
  if(m.version!==1||m.recoveredFrom!==null||m.reviewedChanges!==0)fail('Invalid initial revision');
  files={[m.file]:next.payload,'manifest.json':JSON.stringify(m)};
 }else{
  const old=previous.manifest;
  verifyPackage(old,previous.payload,iv);
  if(m.version===old.version){
   if(m.sha256!==old.sha256||m.minIvVersion!==old.minIvVersion||m.reviewedChanges!==old.reviewedChanges||m.recoveredFrom!==old.recoveredFrom||
   ['snapshotHash','changedAt','approvedAt'].some(k=>m.source[k]!==old.source[k]))fail('Immutable revision changed');
   if(JSON.stringify(m)===JSON.stringify(old))return {status:'unchanged',target,expectedHead,files:{}};
   if(m.recoveredFrom!==null||Date.parse(m.source.verifiedAt)<Date.parse(old.source.verifiedAt)||Date.parse(m.source.checkedAt)<Date.parse(old.source.checkedAt))fail('Verification regressed');
   files={'manifest.json':JSON.stringify(m)};
  }else{
   if(m.version!==old.version+1||m.reviewedChanges<old.reviewedChanges||m.reviewedChanges>Math.min(3,old.reviewedChanges+1))fail('Revision sequence violation');
   const prior=state.history.find(r=>r.revision===old.version);
   if(!prior||prior.ivRevision!==old.minIvVersion||prior.sourceHash!==old.source.snapshotHash||prior.sourceChangedAt!==old.source.changedAt||prior.approvedAt!==old.source.approvedAt||prior.recoveredFrom!==old.recoveredFrom||canonical(prior.data)!==canonical(JSON.parse(previous.payload).data))fail('Published head does not match approved history');
   if(m.recoveredFrom!==null){
    if(recoveryApproved!==true||m.reviewedChanges!==old.reviewedChanges)fail('Recovery not approved');
    const historical=state.history.find(r=>r.revision===m.recoveredFrom);
    if(!historical||canonical(historical.data)!==canonical(state.current.data)||historical.sourceHash!==m.source.snapshotHash||historical.sourceChangedAt!==m.source.changedAt)fail('Recovery provenance mismatch');
   }else if(Date.parse(m.source.changedAt)<Date.parse(old.source.changedAt)&&old.recoveredFrom===null)fail('Source timestamp regressed');
   files={[m.file]:next.payload,'manifest.json':JSON.stringify(m)};
  }
 }
 return {status:'planned',target,expectedHead,files};
}
export function sourceStale(manifest,now){
 const t=manifest?.source?.verifiedAt;
 return !iso(now)||!iso(t)||Date.parse(t)>Date.parse(now)||Date.parse(now)-Date.parse(t)>7*86400000;
}
