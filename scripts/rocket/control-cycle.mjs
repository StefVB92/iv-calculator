// Daily control policy; no timer, network or publication owned here.
import {check,approve,validateState} from './engine.mjs';
export const TIME_ZONE='Europe/Brussels';
export const DAILY_TIME='10:27';
const format=new Intl.DateTimeFormat('en-GB',{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const iso=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
export function localSlot(now){
 if(!iso(now))throw Error('Invalid schedule clock');
 const p=Object.fromEntries(format.formatToParts(new Date(now)).map(x=>[x.type,x.value]));
 return {day:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute};
}
export function dailyDue(state,now){
 const slot=localSlot(now),prior=state.lastDailyAttemptAt??null;
 if(prior!==null&&(!iso(prior)||Date.parse(prior)>Date.parse(now)))throw Error('Invalid daily attempt');
 return slot.time>=DAILY_TIME&&(prior===null||localSlot(prior).day!==slot.day);
}
// A caller must commit the returned state atomically under its existing lock.
// Calendar requests reserved for a future approved integration; disabled now.
export async function controlCycle(state,iv,{trigger='daily',automationApproved=false,...effects}){
 validateState(state,iv);
 const now=effects.now;
 localSlot(now);
 if(!['daily','manual','event'].includes(trigger))throw Error('Unknown control request');
 if(!state.control.enabled)return {state,status:'paused',publication:'none'};
 if(trigger==='event')return {state,status:'event-disabled',publication:'none'};
 if(trigger==='daily'&&automationApproved!==true)return {state,status:'not-authorized',publication:'none'};
 if(trigger==='daily'&&!dailyDue(state,now))return {state,status:'not-due',publication:'none'};
 // The local-day gate replaces the 24-hour interval ONLY for this daily trigger.
 // Manual checks remain explicit; neither changes the recorded daily slot.
 const result=await check(state,iv,{...effects,force:true});
 let next=result.state;
 if(trigger==='daily')next={...next,lastDailyAttemptAt:now};
 let publication='none';
 if(result.status==='unchanged'&&next.current)publication='refresh-metadata';
 if(['baseline-review','change-review','candidate'].includes(result.status))publication='await-review';
 // Every validated change after the approved baseline is automatically authorized.
 // Human review happens after publication; the legacy manifest count stays unchanged.
 if(['change-review','candidate'].includes(result.status)&&next.current&&automationApproved===true){
  next=approve(next,iv,{revision:next.pending.revision,sourceHash:next.pending.sourceHash,now,countHumanReview:false});
  publication='approved-candidate';
 }
 validateState(next,iv);
 return {state:next,status:result.status,publication};
}
