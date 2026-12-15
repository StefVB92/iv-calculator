// Isolated orchestration. The store is local-only; there is no production entry point.
import {candidate,plan,verify,dailyDue,sha256} from './core.mjs';
export class SourceUnavailable extends Error{}
export async function runCycle({store,key,request,now,activationApproved=false,readGate,readSource,policy}){
 if(activationApproved!==true||typeof readGate!=='function')throw Error('Isolated activation not authorized');
 const head=store.head(),files=store.read(head),{record,database}=verify(files,key);
 const initialGate=readGate()===true;let sourceResult;
 if(['manual','daily'].includes(request.kind)&&initialGate&&record.enabled&&!record.stopped&&(request.kind==='manual'||dailyDue(record,now))){
  let snapshot;try{snapshot=await readSource();sourceResult=candidate(database,snapshot,{...policy,now})}catch(e){if(e instanceof SourceUnavailable)sourceResult={status:'temporary-failure'};else sourceResult={status:'blocked',eventHash:sha256('iv-blocked:'+String(e?.message??'Unknown error'))}}
 }
 const p=plan({files,key,request,now,activationApproved,globalStop:!initialGate,sourceResult});
 if(Object.keys(p.files).length){const publication=['manual','daily','recover','enable'].includes(request.kind);store.commit(head,p.files,{activationApproved,gate:()=>!publication||readGate()===true})}
 return {status:p.status,published:p.published===true};
}
