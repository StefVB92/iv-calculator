// Isolated private diagnostic projection; never publish this to the public DB.
// The reader must authenticate both the private status and current DB ref/gate
// independently. This module does not implement network access or scheduling.
import {verify,localClock} from './core.mjs';
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k;
function check(s){
 if(!exact(s,'database,day,mode,result,schema,stateCommit')||s.schema!==1||s.database!=='iv'||!oid(s.stateCommit)||!['enabled','paused','stopped'].includes(s.mode)||
 !['none','incomplete','completed'].includes(s.result)||(s.result==='none'?s.day!==null:!validDay(s.day)))throw Error('Invalid private watchdog projection');
 return s;
}
export function privateWatchProjection({files,key,stateCommit}){
 const s=verify(files,key).record;
 return JSON.stringify(check({schema:1,database:'iv',stateCommit,mode:s.stopped?'stopped':s.enabled?'enabled':'paused',day:s.daily?.day??null,result:s.daily?s.daily.complete?'completed':'incomplete':'none'}));
}
// Caller supplies a trusted, freshly read DB head and gate authorization.
// 'completed' means the cycle ended, not that the source succeeded.
export function evaluateWatch({projection,currentHead,gate,now,deadlineMinute=600,deliveredIds=[]}){
 if(!Number.isFinite(now)||!Number.isInteger(deadlineMinute)||deadlineMinute<317||deadlineMinute>=1440||!Array.isArray(deliveredIds)||!deliveredIds.every(x=>typeof x==='string'))throw Error('Invalid watchdog configuration');
 const local=localClock(now);
 const emit=(kind,title,message)=>{
  const eventId='iv:'+kind+':'+local.day;
  return {state:kind,notice:deliveredIds.includes(eventId)?null:{eventId,kind,title,message}};
 };
 if(local.minute<deadlineMinute)return {state:'before-deadline',notice:null};
 if(gate==='closed')return {state:'intentionally-stopped',notice:null};
 let s;
 try{
  if(gate!=='open'||!oid(currentHead))throw Error('Unconfirmed gate or head');
  s=check(JSON.parse(projection));
  if(s.stateCommit!==currentHead||s.day!==null&&s.day>local.day)throw Error('Stale or future projection');
 }catch{
  return emit('monitor-unavailable','IV monitoring unavailable','The daily check cannot be verified from current trusted status. This is not proof of a source failure.');
 }
 if(s.mode!=='enabled')return {state:'intentionally-stopped',notice:null};
 if(s.day===local.day&&s.result==='completed')return {state:'cycle-completed',notice:null};
 return emit('incomplete','IV daily check not confirmed',s.day===local.day?'The automatic check has not completed by the monitoring deadline. A later retry may still succeed.':'No automatic attempt recorded by the monitoring deadline. A later trigger may still arrive.');
}
