// Isolated planner: no transport, credentials, public status changes or auto-ack.
import {localClock} from './core.mjs';
const require=(v,m)=>{if(!v)throw Error(m)};
const dbs=['iv','xp','rocket'];
const keys=(o,k)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k;
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const integer=n=>Number.isSafeInteger(n)&&n>=1;
const rev=id=>/^(published|review):[1-9]\d*$/.test(id)?Number(id.split(':')[1]):null;
const validId=n=>{
 if(['published','recovery','review'].includes(n.kind))return integer(rev(n.id))&&(n.kind==='review'?n.id.startsWith('review:'):n.id.startsWith('published:'));
 if(n.kind==='blocked')return /^blocked:[a-f0-9]{64}$/.test(n.id);
 if(n.kind==='source-failure')return /^manual-failure:[a-f0-9]{32}$/.test(n.id)||n.id.startsWith('failure:')&&day(n.id.slice(8));
 return false;
};
export function planNotices(raw,{database='iv',deliveredIds=[]}={}){
 require(dbs.includes(database)&&Array.isArray(deliveredIds)&&deliveredIds.every(x=>typeof x==='string'),'Invalid notification configuration');
 const s=typeof raw==='string'?JSON.parse(raw):raw;
 require(keys(s,'database,notices,revision,schema')&&s.schema===1&&s.database===database&&integer(s.revision)&&Array.isArray(s.notices),'Invalid notification status');
 const ids=new Map();
 for(const n of s.notices){
  require(keys(n,'ack,id,kind')&&typeof n.ack==='boolean'&&typeof n.id==='string'&&validId(n)&&!ids.has(n.id),'Invalid notification record');
  if(['published','recovery','review'].includes(n.kind))require(rev(n.id)<=s.revision,'Future notice revision');
  ids.set(n.id,n);
 }
 for(const n of ids.values())if(n.kind==='review')require(ids.get('published:'+rev(n.id))?.kind==='published','Orphan review notice');
 const out=new Map(),skip=new Set(deliveredIds);
 for(const n of ids.values()){
  if(n.ack)continue;
  const revision=rev(n.id);
  const eventId=database+':'+(n.kind==='review'?'published:'+revision:n.id);
  if(skip.has(eventId)||out.has(eventId))continue;
  const publication=revision!==null, review=publication&&ids.get('review:'+revision);
  const kind=publication?(ids.get('published:'+revision)?.kind==='recovery'?'recovery':'published'):n.kind;
  const title=publication?`${database.toUpperCase()} revision ${revision} ${kind==='recovery'?'recovered':'published'}`:
   kind==='blocked'?`${database.toUpperCase()} source review required`:`${database.toUpperCase()} source checks failed`;
  const message=publication?(review&&!review.ack?'Retrospective review requested; publication is already complete.':'Verified revision recorded.'):
   kind==='blocked'?'A source change was blocked; the last valid database is retained.':'Failure threshold reached; the last valid database is retained.';
  out.set(eventId,{eventId,kind,title,message});
 }
 return [...out.values()];
}
// Operator-verified state projection; never infer enabled/paused from absent data.
// Later independent watcher must read a protected, sanitized projection of this state.
export function dailyDiagnostic(record,now,{database='iv',deadlineMinute=600,deliveredIds=[]}={}){
 require(dbs.includes(database)&&Number.isFinite(now)&&Number.isInteger(deadlineMinute)&&deadlineMinute>=317&&deadlineMinute<1440&&Array.isArray(deliveredIds),'Invalid diagnostic configuration');
 require(record&&typeof record.enabled==='boolean'&&typeof record.stopped==='boolean'&&!(record.enabled&&record.stopped),'Invalid diagnostic state');
 const d=record.daily;
 require(d===null||d&&day(d.day)&&integer(d.attempts)&&d.attempts<=4&&typeof d.complete==='boolean'&&Number.isFinite(d.nextAt),'Invalid diagnostic daily state');
 const local=localClock(now);
 require(d===null||d.day<=local.day,'Future diagnostic state');
 if(!record.enabled||record.stopped||local.minute<deadlineMinute||d?.day===local.day&&d.complete)return null;
 const eventId=database+':incomplete:'+local.day;
 if(deliveredIds.includes(eventId))return null;
 return {eventId,kind:'incomplete',title:database.toUpperCase()+' daily check not confirmed',
  message:d?.day===local.day?'The automatic check has not completed by the monitoring deadline. A later retry may still succeed.':'No automatic attempt recorded by the monitoring deadline. A later trigger may still arrive.'};
}
