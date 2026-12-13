// Preserve log-first verification. Only the exact anonymous job-log 403 permits reviewed proof.
import {verifyUpstream} from './freshness.mjs';
import {verifyReviewedWorkflow} from './freshness-proof.mjs';
export async function verifySource(read,now){
 let denied=false;
 try{
  const e=await verifyUpstream(async(url,max)=>{
   try{return await read(url,max)}
   catch(error){
    if(error?.httpStatus===403&&/^https:\/\/api\.github\.com\/repos\/pokelitee\/leak-duck\/actions\/jobs\/[1-9]\d*\/logs$/.test(url))denied=true;
    throw error;
   }
  },now);
  return {...e,method:'rocket-job-log'};
 }catch(error){
  if(!denied)throw error;
  return {...await verifyReviewedWorkflow(read,now),method:'reviewed-workflow'};
 }
}
