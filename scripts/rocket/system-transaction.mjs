// Transaction planner. One Git commit must contain both sealed state and public files.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {canonical} from './core.mjs';
import {initialState,validateState,approve,recover,lineupChanged} from './engine.mjs';
import {controlCycle,dailyDue} from './control-cycle.mjs';
import {validateReference,updateReference} from './publisher-reference.mjs';
import {verifyPackage,planPublication,TARGET} from './publication.mjs';
const fail=m=>{throw Error(m)};
const AAD=Buffer.from('iv-calculator/rocket-state/v1');
export const STATE_FILE='control-state.enc.json';
const keyOk=k=>Buffer.isBuffer(k)&&k.length===32;
export function sealState(record,key){
 if(!keyOk(key))fail('State key unavailable');
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);
 c.setAAD(AAD);
 const data=Buffer.concat([c.update(JSON.stringify(record),'utf8'),c.final()]);
 return JSON.stringify({schema:1,iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:data.toString('base64')});
}
export function openState(text,key,iv){
 if(!keyOk(key)||typeof text!=='string'||text.length>20_000_000)fail('State unavailable');
 const e=JSON.parse(text);
 if(e.schema!==1||Object.keys(e).sort().join(',')!=='data,iv,schema,tag')fail('Invalid state envelope');
 const nonce=Buffer.from(e.iv,'base64'),tag=Buffer.from(e.tag,'base64');
 if(nonce.length!==12||tag.length!==16)fail('Invalid encryption metadata');
 const d=createDecipheriv('aes-256-gcm',key,nonce);d.setAAD(AAD);d.setAuthTag(tag);
 const record=JSON.parse(Buffer.concat([d.update(Buffer.from(e.data,'base64')),d.final()]).toString('utf8'));
 if(record.reference!==undefined)iv=validateReference(record.reference);
 validateState(record.state,iv);
 if(record.schema!==1||!Array.isArray(record.notices)||record.notices.some(n=>typeof n.id!=='string'||!['review','source-failure','source-recovered','published'].includes(n.kind)||(n.kind==='published'&&(!/^published:[1-9]\d*$/.test(n.id)||typeof n.lineupChange!=='boolean'||(n.acknowledged!==undefined&&typeof n.acknowledged!=='boolean')))))fail('Invalid control record');
 return record;
}
export function initialRecord(){return {schema:1,state:initialState(),notices:[]}}
function match(state,previous,iv){
 if(!previous){if(state.current)fail('Missing published baseline');return}
 const p=verifyPackage(previous.manifest,previous.payload,iv),m=previous.manifest,r=state.current;
 if(!r||r.revision!==m.version||r.sourceHash!==m.source.snapshotHash||r.sourceChangedAt!==m.source.changedAt||r.approvedAt!==m.source.approvedAt||
 r.ivRevision!==m.minIvVersion||r.recoveredFrom!==m.recoveredFrom||state.control.reviewedChanges!==m.reviewedChanges||canonical(r.data)!==canonical(p.data))fail('State and published database disagree');
}
function notice(record,id,kind){
 if(!record.notices.some(n=>n.id===id))record.notices.push({id,kind});
}
export async function planTransaction({record,previous,iv,head,key,request,effects,activationApproved=false,readRevision=null}){
 if(activationApproved!==true)fail('System not activated');
 const old=record.state;
 if(record.reference!==undefined)iv=validateReference(record.reference);
 validateState(old,iv);match(old,previous,iv);
 const next=structuredClone(record);let status=request.kind,publish=false,recoveryApproved=false,historicalCatalog=null;
 const independent=previous?.manifest.schema===2;
 const now=effects.now;
 if(request.kind==='enable'||request.kind==='pause')next.state.control.enabled=request.kind==='enable';
 else if(request.kind==='daily'||request.kind==='manual'||request.kind==='event'){
  let reference=iv,sourceEffects=effects;
  if(record.reference!==undefined&&old.control.enabled&&(request.kind==='manual'||request.kind==='daily'&&dailyDue(old,now))){
   try{
    if(typeof effects.referenceSnapshot!=='function')fail('Reference source unavailable');
    const candidate=updateReference(iv,await effects.referenceSnapshot());
    validateState(old,candidate);reference=candidate;
   }catch{
    sourceEffects={...effects,read:async()=>fail('Rocket reference unavailable')};
   }
  }
  const r=await controlCycle(old,reference,{...sourceEffects,trigger:request.kind,automationApproved:true});
  if(record.reference!==undefined&&!['rejected','paused','not-due','event-disabled'].includes(r.status)){
   next.reference=reference;iv=reference;
  }
  next.state=r.state;status=r.status;publish=['refresh-metadata','approved-candidate'].includes(r.publication);
  if(r.publication==='await-review')notice(next,'review:'+r.state.pending.sourceHash,'review');
  if(r.publication==='approved-candidate'&&r.state.current.revision>old.current.revision){
   status='published';
   const id='published:'+r.state.current.revision;
   if(!next.notices.some(n=>n.id===id))next.notices.push({id,kind:'published',lineupChange:lineupChanged(old.lastReviewedSource,r.state.current.data)});
  }
  if(r.status==='rejected'&&r.state.consecutiveFailures>=3)notice(next,'failure:'+String(old.lastApiCheck??'initial'),'source-failure');
  if(old.consecutiveFailures>=3&&r.state.consecutiveFailures===0)notice(next,'recovered:'+String(old.lastApiCheck??'initial'),'source-recovered');
  // A recovered revision cannot claim fresh evidence until explicitly re-approved.
  if(publish&&next.state.current?.recoveredFrom!==null&&next.state.current?.recoveredFrom!==undefined)publish=false;
 }else if(request.kind==='approve'){
  next.state=approve(old,iv,{revision:request.revision,sourceHash:request.sourceHash,now});publish=true;
 }else if(request.kind==='recover'){
  if(request.recoveryApproved!==true)fail('Recovery not approved');
  next.state=recover(old,iv,{revision:request.revision,now});
  if(independent){
   const historical=old.history.find(r=>r.revision===request.revision);
   const saved=readRevision?.(request.revision);
   if(!historical||!saved||saved.schema!==2||saved.version!==historical.revision||saved.catalog?.version!==historical.ivRevision||canonical(saved.data)!==canonical(historical.data))fail('Historical package mismatch');
   historicalCatalog=saved.catalog;
   next.state.current.ivRevision=historical.ivRevision;
  }
  publish=true;recoveryApproved=true;
 }else if(request.kind==='ack'){
  if(!next.notices.some(n=>n.id===request.id))fail('Unknown notice');
  // Retain stable IDs for deduplication. No notification delivery claimed.
  next.notices=next.notices.map(n=>n.id===request.id?{...n,acknowledged:true}:n);
 }else fail('Unknown request');
 validateState(next.state,iv);
 const files={};
 if(publish){
  const plan=planPublication({state:next.state,iv,now,previous,expectedHead:head,actualHead:head,target:TARGET,activationApproved:true,revisionApproved:true,recoveryApproved,independent,historicalCatalog});
  Object.assign(files,plan.files);
 }
 if(JSON.stringify(next)!==JSON.stringify(record))files[STATE_FILE]=sealState(next,key);
 return {status,files,record:next};
}
