// Brussels-local schedule, shared by maintenance and private watchdog drafts.
export const ZONE='Europe/Brussels',RETRY_MS=30*60*1000,MAX_ATTEMPTS=4;
export const PLANNING={iv:{minute:317,deadline:600,slots:[317,347,377,407,437,497]},xp:{minute:697,deadline:870,slots:[697,727,757,787,817,847]},timeline:{minute:767},rocket:{minute:627,deadline:720}};
export function localClock(now){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now)).map(x=>[x.type,x.value]));
 return {day:`${p.year}-${p.month}-${p.day}`,minute:Number(p.hour)*60+Number(p.minute)};
}
export function due(database,now){return localClock(now).minute>=PLANNING[database].minute;}
export function eligible(database,record,now){
 if(!record.enabled||record.stopped||!due(database,now))return false;
 const {day}=localClock(now),d=record.daily;
 return !d||d.day<day||d.day===day&&!d.complete&&(d.attempts<MAX_ATTEMPTS||!!d.pending)&&now>=d.nextAt;
}
