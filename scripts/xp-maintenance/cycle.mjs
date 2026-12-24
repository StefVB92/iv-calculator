// Adapted B9 orchestration: verified source registry only, isolated gate latch.
import {candidate,reviewedPolicy,sourceFresh} from './evidence.mjs';
import {plan,verify,sha256} from './core.mjs';
import {bindGate} from './publication-gate.mjs';
export class SourceUnavailable extends Error{}
export async function runReviewedXPCycle({store,key,request,now,clock=Date.now,activationApproved=false,readRegistry,trustedSha256},{readSnapshot,readGate:ordinaryGate}){
 if(activationApproved!==true)throw Error('Isolated activation not authorized');
 const readGate=typeof ordinaryGate==='function'?ordinaryGate:bindGate(readSnapshot,'xp');
 let head=store.head(),files=store.read(head),{record,database}=verify(files,key);
 const initialGate=readGate()===true;let sourceResult,registryBytes;
 if(request.kind==='daily'&&initialGate&&record.enabled&&!record.stopped){
  const reserve=plan({files,key,request:{kind:'begin-daily'},now,activationApproved,globalStop:false});
  if(Object.keys(reserve.files).length){store.commit(head,reserve.files,{activationApproved,gate:()=>readGate()===true});head=store.head();files=store.read(head);const verified=verify(files,key);record=verified.record;database=verified.database;
   if(reserve.status==='reserved'&&record.daily?.pending!==reserve.record.daily.pending)throw Error('Attempt reservation superseded');}
  if(reserve.status!=='reserved')return {status:reserve.status,published:false};
  request={...request,attemptId:reserve.record.daily.pending};
 }
 if(['manual','daily','manual-edit'].includes(request.kind)&&initialGate&&(record.enabled||request.kind==='manual-edit')&&!record.stopped){
  try{const bytes=await readRegistry();registryBytes=bytes;const policy=reviewedPolicy(bytes,{trustedSha256,clock});sourceResult=candidate(database,policy,{quarantine:record.quarantine});}
  catch(e){sourceResult=e instanceof SourceUnavailable?{status:'temporary-failure'}:{status:'blocked',eventHash:sha256('xp-blocked:'+String(e?.message??'Unknown error'))}}
 }
 const p=plan({files,key,request,now:['manual','daily','manual-edit'].includes(request.kind)?clock():now,activationApproved,globalStop:!initialGate,sourceResult});
 if(Object.keys(p.files).length){
  const publication=['manual','daily','manual-edit','recover','enable'].includes(request.kind);
  const manual=request.kind==='manual-edit'?{preparedAt:request.preparedAt,approvalBytes:request.approvalBytes,approvalSha256:request.trustedApprovalSha256}:null;
  function gate(){if(!publication)return true;if(readGate()!==true)return false;if((!p.published&&!p.manualResolutions)||request.kind==='recover')return true;const at=clock();return sourceFresh(Date.parse(sourceResult.provenance?.checkedAt??p.manualResolutions?.[0]?.checkedAt),at)&&Buffer.isBuffer(registryBytes)&&sha256(registryBytes)===trustedSha256&&(!manual||at>=manual.preparedAt&&at-manual.preparedAt<=15*60*1000&&Buffer.isBuffer(registryBytes)&&sha256(registryBytes)===trustedSha256&&Buffer.isBuffer(manual.approvalBytes)&&sha256(manual.approvalBytes)===manual.approvalSha256);}
  store.commit(head,p.files,{activationApproved,gate});
 }
 return {status:p.status,published:p.published===true,...(p.conflicts?{conflicts:p.conflicts}:{}),...(p.manualResolutions?{manualResolutions:p.manualResolutions}:{})};
}

