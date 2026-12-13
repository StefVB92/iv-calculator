// One-shot read-only E2 test. No payload logs, artifacts, credentials or writes.
import {createHash} from 'node:crypto';
import {inspectSource,SOURCE} from './engine.mjs';
import {usableEvidence} from './freshness.mjs';
import {verifyReviewedWorkflow} from './freshness-proof.mjs';
const IV='https://raw.githubusercontent.com/StefVB92/iv-calculator/1096d2273bc919d7d11f9025c1b4c2946e2b138d/pokemon-database-v1.json';
const sha=b=>createHash('sha256').update(b).digest('hex');
async function read(url,max,redirect='error'){
 const res=await fetch(url,{redirect,cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Accept:'application/json','User-Agent':'IV-Calculator-E2-validation'}});
 if(!res.ok||!res.body)throw Error('HTTP '+res.status);
 const reader=res.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error('Response too large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
 const bytes=Buffer.concat(chunks);
 return {bytes,size,text:new TextDecoder('utf-8',{fatal:true}).decode(bytes)};
}
let result;
try{
 const iv=JSON.parse((await read(IV,2_000_000)).text);
 result=await inspectSource((name,max)=>read(new URL(name,SOURCE),max),body=>sha(body.bytes),iv);
 console.log(JSON.stringify({check:'source-http-integrity-normalization',status:'passed',ivRevision:iv.version,sourceHash:result.sourceHash,sourceChangedAt:result.changedAt,members:result.data.members.length,slots:result.data.members.reduce((n,m)=>n+m.slots.length,0),options:result.data.members.reduce((n,m)=>n+m.slots.reduce((a,s)=>a+s.options.length,0),0)}));
}catch(e){console.log(JSON.stringify({check:'source-http-integrity-normalization',status:'failed',reason:/^HTTP \d+$/.test(e.message)?e.message:(e.cause?.code||'network-or-validation')}));process.exitCode=1}
try{
 const now=new Date().toISOString();
 const verification=await verifyReviewedWorkflow(async(url,max)=>{
  try{return (await read(url,max,'follow')).text}
  catch(e){console.log(JSON.stringify({check:'upstream-http',endpoint:new URL(url).pathname,status:'failed',reason:/^HTTP \d+$/.test(e.message)?e.message:(e.cause?.code||'network-or-validation')}));throw e}
 },now);
 if(!result||!usableEvidence(verification,result.changedAt,now))throw Error('Unusable source evidence');
 console.log(JSON.stringify({check:'reviewed-workflow-freshness',status:'passed',...verification}));
}catch{console.log(JSON.stringify({check:'source-freshness',status:'failed'}));process.exitCode=1}
