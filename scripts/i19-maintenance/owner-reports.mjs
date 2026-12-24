// Build owner reports only from a successfully verified logical package.
import {verifyPausedPackage} from '../i19-source/rev5-paused-package.mjs';
import {verify as verifyXP} from '../xp-maintenance/core.mjs';
import {noticesFor,reportFor} from '../xp-maintenance/report-notices.mjs';
import {sha256} from '../iv-maintenance/core.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rows=db=>new Map([...db.data.groups.flatMap(g=>g.forms.map(f=>['form:'+f.id,{...f,dex:g.dex}])),...db.megaForms.map(f=>['mega:'+f.id,f])]);
// App-relevant raid and max CP points; base stats and complete CPM arrays allow
// all other IV/level combinations to be reconstructed without ambiguity.
function cp(stats,cpms,level,iv){const [a,d,s]=stats.map(n=>n+iv),m=cpms[(level-1)*2];return Math.max(10,Math.floor(a*Math.sqrt(d*s)*m*m/10));}
function rankIndex(db){const result=new Map();for(const cap of [500,1500,2500])for(const [k,ids] of Object.entries(db.data.rank1[cap]))for(const id of ids){const i=result.get(id)??{500:[],1500:[],2500:[]};i[cap].push(Number(k));result.set(id,i);}for(const i of result.values())for(const k of Object.keys(i))i[k].sort((a,b)=>a-b);return result;}
export function derivedIV(before,after){
 const a=rows(before),b=rows(after),ra=rankIndex(before),rb=rankIndex(after);
 const describe=(db,index,f,r,id)=>{
  if(!f)return null;
  const mega=id.startsWith('mega:'),catchForm=f.catchId?index.get('form:'+f.catchId):f;
  if(!catchForm?.stats)throw Error('Missing raid catch stats');
  return {catchId:catchForm.id,raidCP:Object.fromEntries([20,25].map(l=>[l,{min:cp(catchForm.stats,db.data.cpms,l,10),perfect:cp(catchForm.stats,db.data.cpms,l,15),...(catchForm.shadow&&!mega?{shadowMin:cp(catchForm.stats,db.data.cpms,l,6)}:{})}])),perfectCP:mega?null:Object.fromEntries([40,50].map(l=>[l,cp(f.stats,db.data.cpms,l,15)])),rank1:mega?null:(r.get(f.id)??{500:[],1500:[],2500:[]})};
 };
 return [...new Set([...a.keys(),...b.keys()])].sort().flatMap(id=>{const beforeValue=describe(before,a,a.get(id),ra,id),afterValue=describe(after,b,b.get(id),rb,id);return same(beforeValue,afterValue)?[]:[{id,before:beforeValue,after:afterValue}];});
}
function ivReport(files,v,c){
 const previous=v.manifest.contentHistory.find(h=>h.version===c.version-1),metadata=v.manifest.availabilityHistory.find(h=>h.revision===c.availabilityRevision);
 return {schema:1,database:'iv',kind:c.kind,before:{revision:previous.version,sha256:previous.sha256},after:{revision:c.version,sha256:c.sha256},inloop:c.kind==='content'&&v.manifest.contentHistory.filter(h=>h.kind==='content'&&h.version<=c.version).length<=3,report:c.report,derived:derivedIV(JSON.parse(files[previous.file]),JSON.parse(files[c.file])),provenance:metadata,origin:c.origin,manualProof:c.manualProof,recoveredFrom:c.recoveredFrom,recoveryProof:c.recoveryProof};
}
function withReport(event,report){const raw=JSON.stringify(report);return {...event,report:{raw,sha256:sha256(raw)}};}
export function ownerEvents(database,files,key,{now=Date.now()}={}){
 if(database==='xp')return noticesFor(files,key).map(event=>{
  const match=event.eventId.match(/^xp:published:(\d+)$/);if(!match)return event;
  const r=reportFor(files,key,Number(match[1]));return {...event,report:{raw:r.raw,sha256:r.sha256}};
 });
 if(database!=='iv')throw Error('Unknown database');
 const v=verifyPausedPackage(files,key,{now});
 const pending=new Set(v.record.notices.filter(n=>!n.ack).map(n=>n.id));
 const content=v.manifest.contentHistory.filter(c=>c.kind!=='migration'&&pending.has(`${c.kind}:${c.version}`)).map(c=>{
  const report=ivReport(files,v,c),kind=c.kind==='recovery'?'recovery':'published';
  return withReport({eventId:`iv:published:${c.version}`,kind,title:`IV revision ${c.version} ${kind==='recovery'?'recovered':'published'}`,message:report.inloop?'Retrospective review requested; verified revision recorded.':'Verified revision recorded.'},report);
 });
 const availability=v.manifest.availabilityHistory.filter(h=>pending.has(`availability:${h.revision}`)).map(h=>withReport({eventId:`iv:availability:${h.revision}`,kind:'availability',title:`IV availability revision ${h.revision}`,message:'Reviewed availability or manual confirmation changed; no new content revision.'},{schema:1,database:'iv',kind:h.kind,revision:h.databaseVersion,availabilityRevision:h.revision,details:h}));
 const operational=v.record.notices.filter(n=>!n.ack&&['blocked','source-failure'].includes(n.kind)).map(n=>({eventId:'iv:'+n.id,kind:n.kind,title:n.kind==='blocked'?'IV source review required':'IV source checks failed',message:n.kind==='blocked'?'A source change was blocked; the last valid database is retained.':'Failure threshold reached; the last valid database is retained.'}));
 return [...content,...availability,...operational];
}
// Caller supplies the expected due day/deadline from D9.4 and a fresh fetch of
// the database branch. A missing/unverifiable package is not a source failure.
export function ownerWatch(database,{files,key,now=Date.now(),due,stopped=false,deadlineMinute}){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now)).map(x=>[x.type,x.value]));
 const day=`${parts.year}-${parts.month}-${parts.day}`,minute=Number(parts.hour)*60+Number(parts.minute);
 if(!['iv','xp'].includes(database)||!Number.isInteger(deadlineMinute)||deadlineMinute<0||deadlineMinute>=1440)throw Error('Invalid watchdog settings');
 if(!due||minute<deadlineMinute||stopped)return null;
 const event=(kind,title,message)=>({eventId:`${database}:${kind}:${day}`,kind,title:`${database.toUpperCase()} ${title}`,message});
 try{
  const {record}=database==='iv'?verifyPausedPackage(files,key,{now}):verifyXP(files,key);
  if(!record.enabled||record.stopped)return null;
  if(record.daily?.day===day&&record.daily.complete)return null;
  return event('incomplete','check not confirmed','The expected check has not completed by its monitoring deadline. A later retry may still succeed.');
 }catch{return event('monitor-unavailable','monitoring unavailable','The current database state could not be verified. This is not proof of a source failure.');}
}
