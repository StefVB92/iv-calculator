// Shared private workflow entry point. D9.4 supplies the due day/deadline;
// it reads both databases independently and serializes notice delivery.
import {ownerEvents,ownerWatch} from './owner-reports.mjs';
export async function runOwnerCheck({database,store,key,delivery,now=Date.now(),due,stopped=false,deadlineMinute}){
 let sourceCommit=null,files=null,events=[];
 try{sourceCommit=store.head();files=store.read(sourceCommit);events=ownerEvents(database,files,key,{now});}catch{files=null;}
 const warning=ownerWatch(database,{files,key,now,due,stopped,deadlineMinute});if(warning)events.push(warning);
 const results=[];
 // Never print private report bodies, source details, keys or transport errors.
 for(const event of events){try{const result=await delivery.deliver(event,sourceCommit);results.push({eventId:event.eventId,status:result.status});}catch{results.push({eventId:event.eventId,status:'pending'});}}
 return results;
}
