// Isolated orchestration; the injected store must enforce an atomic exact lease.
import {candidate,plan,verify,dailyDue,sha256,sourceFresh} from './core.mjs';
export class SourceUnavailable extends Error{}
export async function runCycle({store,key,request,now,clock=Date.now,activationApproved=false,readGate,readSource,policy}){
 if(activationApproved!==true||typeof readGate!=='function')throw Error('Isolated activation not authorized');
 let head=store.head(),files=store.read(head),{record,database}=verify(files,key);
 const initialGate=readGate()===true;let sourceResult;
 if(request.kind==='daily'&&initialGate&&record.enabled&&!record.stopped){
  const reserve=plan({files,key,request:{kind:'begin-daily'},now,activationApproved,globalStop:false});
  if(Object.keys(reserve.files).length){store.commit(head,reserve.files,{activationApproved,gate:()=>readGate()===true});head=store.head();files=store.read(head);const verified=verify(files,key);record=verified.record;database=verified.database;
   if(reserve.status==='reserved'&&record.daily?.pending!==reserve.record.daily.pending)throw Error('Attempt reservation superseded');}
  if(reserve.status!=='reserved')return {status:reserve.status,published:false};
  request={...request,attemptId:reserve.record.daily.pending};
 }
 if(['manual','daily'].includes(request.kind)&&initialGate&&record.enabled&&!record.stopped){
  try{const snapshot=await readSource();sourceResult=candidate(database,snapshot,{...policy,now:clock()})}catch(e){if(e instanceof SourceUnavailable)sourceResult={status:'temporary-failure'};else sourceResult={status:'blocked',eventHash:sha256('iv-blocked:'+String(e?.message??'Unknown error'))}}
 }
 const p=plan({files,key,request,now:['manual','daily'].includes(request.kind)?clock():now,activationApproved,globalStop:!initialGate,sourceResult});
 if(Object.keys(p.files).length){const publication=['manual','daily','recover','enable'].includes(request.kind);store.commit(head,p.files,{activationApproved,gate:()=>!publication||(readGate()===true&&(!p.published||request.kind==='recover'||sourceFresh(Date.parse(sourceResult.provenance.checkedAt),clock())))})}
 return {status:p.status,published:p.published===true};
}
