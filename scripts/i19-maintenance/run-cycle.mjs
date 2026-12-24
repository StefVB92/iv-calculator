// Normal trusted Actions orchestration. Sources must still pass their existing
// reviewed intake. No synthetic evidence or unapproved source can activate it.
import {prepareIVRuntime,prepareContentUpdate,prepareMetadataUpdate,verifyPausedPackage} from '../i19-source/rev5-paused-package.mjs';
import {runReviewedXPCycle,SourceUnavailable as XPUnavailable} from '../xp-maintenance/cycle.mjs';
import {sha256} from '../iv-maintenance/core.mjs';
export class SourceUnavailable extends Error{}
export async function runIVCycle({store,key,request,now=Date.now(),clock=Date.now,activationApproved=false,readGate,readReviewArgs}){
 if(!activationApproved||typeof readGate!=='function'||!readGate())return {status:'stopped',published:false};
 let head=store.head(),files=store.read(head),v=verifyPausedPackage(files,key,{now});
 const commit=p=>{if(p.files)store.commit(head,p.files,{activationApproved,gate:()=>readGate()===true});};
 if(['enable','pause','stop'].includes(request.kind)){const p=prepareIVRuntime({files,key,request,now,activationApproved});commit(p);return {status:p.status,published:false};}
 if(request.kind==='event')return {status:'event-disabled',published:false};
 if(!v.record.enabled||v.record.stopped)return {status:'paused',published:false};
 if(request.kind==='daily'){
  const p=prepareIVRuntime({files,key,request:{kind:'begin-daily'},now,activationApproved});commit(p);if(p.status!=='reserved')return {status:p.status,published:false};
  head=store.head();files=store.read(head);v=verifyPausedPackage(files,key,{now:clock()});request={kind:'daily',attemptId:p.record.daily.pending};
 }
 let proposal=null,result;
 try{
  const source=await readReviewArgs({database:v.raw,metadata:v.metadataRaw});
  if(!['content','metadata'].includes(source.kind))throw Error('Missing reviewed IV change type');
  const prepare=source.kind==='content'?prepareContentUpdate:prepareMetadataUpdate;
  const p=prepare({files,key,expectedReceipt:v.receipt,reviewArgs:source.reviewArgs,clock,isolated:true});proposal=p.files;
  result={status:proposal?'candidate':'unchanged'};
 }catch(e){result=e instanceof SourceUnavailable?{status:'temporary-failure'}:{status:'blocked',eventHash:sha256('iv-blocked:'+String(e?.message??'Unknown error'))};}
 const p=prepareIVRuntime({files,key,request,now:clock(),activationApproved,proposal,result});commit(p);
 return {status:p.status,published:p.published===true};
}
// Timeline notification is best effort AFTER a verified data commit; the
// independent 12:47 workflow catches up if dispatch or the source job fails.
export async function runMaintenanceCycle(database,options,{readGate,notifyTimeline=async()=>{}}){
 let result;
 if(database==='iv')result=await runIVCycle({...options,readGate});
 else if(database==='xp')result=await runReviewedXPCycle(options,{readGate});
 else throw Error('Unsupported I19 database');
 if(result.published){try{await notifyTimeline(database);}catch{return {...result,timelinePending:true};}}
 return result;
}
export async function dispatchTimeline(database,token,{request=fetch}={}){
 const r=await request('https://api.github.com/repos/StefVB92/iv-calculator/dispatches',{method:'POST',headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:JSON.stringify({event_type:'database-published',client_payload:{database}})});
 if(!r.ok)throw Error('Timeline dispatch unavailable');
}
export {XPUnavailable};
