// Adapted from IV core at 4fed41d9c352bfab11bd8d92a35916d3cacf13ec.
// All effects are isolated. XP-specific key domain, version, history and reports.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {assert,sha256,canonical,equal,hex,gitBlob,BASE_BLOB,BASE_RAW,LEGACY1_BLOB,baseline,validateStrict,values,semantic,setValue,diff,quarantineKeys,coherentRewardTotals,normalizedValue} from './contract.mjs';
import {verifiedCandidate,verifiedFacts} from './evidence.mjs';
import {manualProposal,approveManual,verifyManualProof,retainLocks,applyLocks,manualEffectiveFloor,automaticResolution,replayResolutions} from '../i19-source/manual-protection.mjs';
export {sha256,validateStrict} from './contract.mjs';
const xpValues=d=>Object.fromEntries(Object.entries(values(d)).map(([id,v])=>[id,normalizedValue(id,v)]));
export const LEGACY='xp-database-v2.json', LEGACY1='xp-database-v1.json', STATE='control-state.enc.json', MANIFEST='manifest.json', STATUS='status.json';
const aad=Buffer.from('iv-calculator/xp-state/v1'), revPath=(r,h)=>'revisions/'+r+'-'+h+'.json', reportPath=(r,h)=>'reports/'+r+'-'+h+'.json';
const keyCheck=k=>assert(Buffer.isBuffer(k)&&k.length===32,'XP_STATE_KEY unavailable');
export function seal(s,key){keyCheck(key);const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(aad);const data=Buffer.concat([c.update(JSON.stringify(s)),c.final()]);return JSON.stringify({schema:1,iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:data.toString('base64')})}
export function open(raw,key){
 keyCheck(key);const e=JSON.parse(raw);
 assert(e.schema===1&&Object.keys(e).sort().join(',')==='data,iv,schema,tag','Invalid control envelope');
 const iv=Buffer.from(e.iv,'base64'),tag=Buffer.from(e.tag,'base64');assert(iv.length===12&&tag.length===16,'Invalid GCM metadata');
 const d=createDecipheriv('aes-256-gcm',key,iv);d.setAAD(aad);d.setAuthTag(tag);
 const s=JSON.parse(Buffer.concat([d.update(Buffer.from(e.data,'base64')),d.final()]));
 assert(s.schema===1&&s.database==='xp'&&typeof s.enabled==='boolean'&&typeof s.stopped==='boolean'&&!(s.stopped&&s.enabled)&&Number.isSafeInteger(s.revision)&&s.revision>=3&&hex(s.hash)&&hex(s.manifestHash)&&Number.isSafeInteger(s.genuineChanges)&&s.genuineChanges>=0&&Array.isArray(s.history)&&Array.isArray(s.quarantine)&&s.quarantine.every(hex)&&Array.isArray(s.notices),'Invalid XP control state');
 assert(s.history[0]?.hash===sha256(BASE_RAW)&&s.history.length===s.revision-2&&s.history.every((h,i)=>h.revision===i+3&&hex(h.hash)&&(i===0?h.reportHash===null:hex(h.reportHash)))&&s.history.at(-1).hash===s.hash,'Invalid authenticated history');
 assert(s.notices.every(n=>typeof n.id==='string'&&['source-failure','blocked','published','review','recovery'].includes(n.kind)&&typeof n.ack==='boolean')&&new Set(s.notices.map(n=>n.id)).size===s.notices.length,'Invalid notices');
 if(s.daily!==null)assert(/^\d{4}-\d{2}-\d{2}$/.test(s.daily.day)&&Number.isInteger(s.daily.attempts)&&s.daily.attempts>=1&&s.daily.attempts<=4&&typeof s.daily.complete==='boolean'&&Number.isFinite(s.daily.nextAt)&&(s.daily.pending===undefined||!s.daily.complete&&/^[a-f0-9]{32}$/.test(s.daily.pending)),'Invalid retry state');
 assert(s.manual&&Number.isInteger(s.manual.failures)&&s.manual.failures>=0&&s.manual.failures<=4&&(s.manual.failures===0?s.manual.episode===null:/^[a-f0-9]{32}$/.test(s.manual.episode)),'Invalid manual state');
 return s;
}
export function publicStatus(s){return JSON.stringify({schema:1,database:'xp',revision:s.revision,notices:s.notices.map(n=>({id:n.id,kind:n.kind,ack:n.ack}))})}
export function verify(files,key){
 const m=JSON.parse(files[MANIFEST]),s=open(files[STATE],key),raw=files[LEGACY];
 assert(gitBlob(files[LEGACY1])===LEGACY1_BLOB,'Schema 1 legacy changed');
 assert(m.schema===1&&m.database==='xp'&&m.version===s.revision&&m.sha256===s.hash&&m.file===revPath(m.version,m.sha256)&&sha256(files[MANIFEST])===s.manifestHash&&files[m.file]===raw&&sha256(raw)===m.sha256,'Manifest, state or legacy mismatch');
 assert(files[STATUS]===publicStatus(s),'Status mismatch');
 const paths=new Set();let previous=null,previousRaw=null,manualLocks=new Map(),manualFloors=new Map();
 const releaseEvents=s.manualResolutions??[];assert(Array.isArray(releaseEvents)&&releaseEvents.every((e,i)=>Number.isInteger(e.revision)&&e.revision>=4&&e.revision<=s.revision&&(!i||e.revision>=releaseEvents[i-1].revision)&&Array.isArray(e.resolutions)&&e.resolutions.length&&Number.isFinite(Date.parse(e.recordedAt))),'Invalid authenticated manual resolution history');
 for(const h of s.history){
  const p=revPath(h.revision,h.hash),b=files[p];paths.add(p);
  assert(typeof b==='string'&&sha256(b)===h.hash,'Historical bytes mismatch');
  const db=validateStrict(JSON.parse(b),previous??baseline());assert(db.version===h.revision,'Historical revision mismatch');
  if(h.reportHash!==null){
   const rp=reportPath(h.revision,h.reportHash),rr=files[rp];paths.add(rp);
   assert(typeof rr==='string'&&sha256(rr)===h.reportHash,'Historical report mismatch');
   const r=JSON.parse(rr);
   assert(r.database==='xp'&&r.before.revision===h.revision-1&&r.before.sha256===s.history[h.revision-4].hash&&r.after.revision===h.revision&&r.after.sha256===h.hash&&equal(r.rows.map(({evidence,approvalReason,...row})=>row),diff(previous,db)),'Report not bound to exact change');
   if(r.provenance?.manualResolutions!==undefined){
    const e=releaseEvents.find(e=>e.revision===h.revision);
    assert(r.kind==='content'&&r.provenance.origin!=='manual'&&e&&equal(e.resolutions,r.provenance.manualResolutions)&&e.resolutions.every(x=>x.source.registrySha256===r.provenance.registrySha256),'XP content resolution report mismatch');
   }
   if(r.provenance?.origin==='manual'){
    const proof=r.provenance.manualProof,edits=verifyManualProof(proof,{database:'xp',beforeRaw:previousRaw,afterRaw:b,before:xpValues(previous),after:xpValues(db),now:Date.parse(r.provenance.checkedAt)+15*60*1000});
    assert(equal(proof.approval.sourceProof,{mode:'reviewed-xp-candidate',registrySha256:r.provenance.registrySha256,checkedAt:r.provenance.checkedAt,rows:r.rows}),'XP manual evidence proof mismatch');
    manualLocks=applyLocks(manualLocks,edits,xpValues(db));
    for(const edit of edits)manualFloors.set(edit.id,manualEffectiveFloor(proof,edit.id));
   }else{
    assert(r.provenance?.manualProof===undefined&&(r.provenance?.origin===undefined||r.provenance.origin==='automatic'),'Invalid XP correction origin');
    if(r.kind==='recovery')retainLocks(manualLocks,xpValues(db));
   }

  }
  for(const e of releaseEvents.filter(e=>e.revision===h.revision)){
   assert(e.resolutions.every(x=>x.kind!=='superseded'||h.reportHash!==null&&JSON.parse(files[reportPath(h.revision,h.reportHash)]).provenance?.manualResolutions?.some(y=>equal(x,y))),'Missing XP supersession report');
   assert(e.hash===h.hash&&e.resolutions.every(r=>hex(r.source.registrySha256)),'XP resolution database/source binding mismatch');
   ({locks:manualLocks,floors:manualFloors}=replayResolutions(manualLocks,manualFloors,xpValues(db),e.resolutions,Date.parse(e.recordedAt)));
  }
  retainLocks(manualLocks,xpValues(db));
  previous=db;previousRaw=b;
 }
 assert(Object.keys(files).filter(p=>p.startsWith('revisions/')||p.startsWith('reports/')).every(p=>paths.has(p)),'Unrecognized history artifact');
 assert(m.report=== (s.history.at(-1).reportHash===null?null:reportPath(m.version,s.history.at(-1).reportHash)),'Report manifest mismatch');
 assert(m.kind==='migration'?m.version===3&&m.publishedAt===null&&m.recoveredFrom===null:['content','recovery'].includes(m.kind)&&Number.isFinite(Date.parse(m.publishedAt))&&(m.kind==='recovery'?Number.isSafeInteger(m.recoveredFrom)&&m.recoveredFrom<m.version:m.recoveredFrom===null),'Invalid publication type');
 return {manifest:m,record:s,database:JSON.parse(raw),raw,manualLocks,manualFloors};
}
export function migrate(raw,legacy1,key,{activationApproved=false}={}){
 assert(activationApproved===true&&gitBlob(raw)===BASE_BLOB&&gitBlob(legacy1)===LEGACY1_BLOB,'XP migration unauthorized or baseline mismatch');validateStrict(JSON.parse(raw));
 const hash=sha256(raw),m={schema:1,database:'xp',version:3,file:revPath(3,hash),sha256:hash,kind:'migration',publishedAt:null,provenance:{legacyBlob:BASE_BLOB},recoveredFrom:null,report:null};
 const manifest=JSON.stringify(m),s={schema:1,database:'xp',enabled:false,stopped:false,revision:3,hash,manifestHash:sha256(manifest),history:[{revision:3,hash,reportHash:null}],notices:[],quarantine:[],genuineChanges:0,daily:null,manual:{failures:0,episode:null}};
 return {[LEGACY]:raw,[LEGACY1]:legacy1,[m.file]:raw,[MANIFEST]:manifest,[STATE]:seal(s,key),[STATUS]:publicStatus(s)};
}
// B9 daily/retry mechanism reused, XP local schedule 11:37 (697 minutes).
export const RETRY_MS=30*60*1000, SCHEDULE_MINUTE=697;
export function localClock(now){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(now)).map(x=>[x.type,x.value]));return {day:p.year+'-'+p.month+'-'+p.day,minute:Number(p.hour)*60+Number(p.minute)}}
export function dailyDue(s,now){const {day,minute}=localClock(now);return minute>=SCHEDULE_MINUTE&&(s.daily?.day!==day||!s.daily.complete&&(s.daily.attempts<4||!!s.daily.pending)&&now>=s.daily.nextAt)}
const notice=(s,id,kind)=>{if(!s.notices.some(n=>n.id===id))s.notices.push({id,kind,ack:false})};
function recoveryTarget(files,current,revision,now){
 const {record:s,database:old,manifest:m}=current;
 assert(Number.isSafeInteger(revision)&&revision>=3&&revision<m.version,'Unknown recovery target');
 const h=s.history.find(h=>h.revision===revision);assert(h,'Historical revision unavailable');
 const prior=JSON.parse(files[revPath(revision,h.hash)]),db=structuredClone(prior),a=values(old),b=values(prior);
 db.version=m.version+1;db.updatedAt=new Date(now).toISOString();
 // The exact historical data is the recovery authority; this note does not claim new source verification.
 const source=prior.sources[0];
 for(const id of Object.keys(a))if(!equal(a[id],b[id])){
  const existing=id==='levels'?prior.levelEvidence:id.startsWith('tasks:')?prior.taskEvidence:prior.actions[id.slice(7)].evidence;
  setValue(db,id,b[id],existing??{source,note:'Explicit restoration of verified historical XP revision '+revision+'; not a new source claim.'});
 }
 assert(semantic(db)!==semantic(old),'Recovery has no semantic change');
 validateStrict(db,old,now);
 const rows=diff(old,db).map(row=>({...row,approvalReason:'explicit restoration of authenticated historical bytes',evidence:[{source,sourceReferences:prior.sources,historicalRevision:revision,historicalSha256:h.hash}]}));
 const preview={database:'xp',before:{revision:m.version,sha256:m.sha256},historical:{revision,sha256:h.hash},after:{revision:db.version,sha256:sha256(JSON.stringify(db))},rows};
 return {db,preview:{...preview,approval:{revision,previewHash:sha256(canonical(preview)),preparedAt:now}}};
}
export function previewRecovery({files,key,revision,now}){return recoveryTarget(files,verify(files,key),revision,now).preview}
function manualXPProposal(current,sourceResult,{reason,preparedAt,now,isolated}){
 assert(isolated===true&&verifiedCandidate(sourceResult,current.database,now),'Reviewed isolated manual XP candidate required');
 assert(sourceResult.status==='candidate'&&sourceResult.blocked.length===0,'Manual XP corrections require complete uncontested evidence');
 const db=sourceResult.database,old=current.database;
 assert(db.version===old.version+1&&semantic(db)!==semantic(old)&&coherentRewardTotals(db),'Invalid manual XP candidate');
 validateStrict(db,old,now);
 return manualProposal({database:'xp',beforeRaw:current.raw,afterRaw:JSON.stringify(db),before:xpValues(old),after:xpValues(db),reason,preparedAt,now,sourceProof:{mode:'reviewed-xp-candidate',registrySha256:sourceResult.provenance.registrySha256,checkedAt:sourceResult.provenance.checkedAt,rows:sourceResult.rows}});
}
export function previewManualXP({files,key,sourceResult,reason,preparedAt,now,isolated=false}){return manualXPProposal(verify(files,key),sourceResult,{reason,preparedAt,now,isolated});}
function xpResolutions(current,proposed,result,now){
 const proof=verifiedFacts(result,current.database,now),after=xpValues(proposed),resolutions=[];
 if(proof)for(const id of current.manualLocks.keys()){
  const r=automaticResolution({id,locks:current.manualLocks,floors:current.manualFloors,after,observations:proof.facts[id],checkedAt:proof.checkedAt,now,source:{registrySha256:proof.registrySha256}});
  if(r)resolutions.push(r);
 }
 replayResolutions(current.manualLocks,current.manualFloors,after,resolutions,now);
 return resolutions;
}
export function plan({files,key,request,now,activationApproved=false,globalStop=true,sourceResult}){
 assert(activationApproved===true&&Number.isFinite(now),'Isolated activation not authorized');
 const current=verify(files,key),{record:s,manifest:m,database:old}=current,next=structuredClone(s),writes={};
 const {kind}=request;let status=kind,published=false,db,rows,provenance,restored=null,blocked=[],conflicts=[],resolutions=[];
 if(kind==='status')return {status,files:writes,record:s};
 if(kind==='pause')next.enabled=false;
 else if(kind==='stop'){next.enabled=false;next.stopped=true}
 else if(kind==='enable'){assert(!globalStop&&request.enableApproved===true,'Enable not authorized');next.enabled=true;next.stopped=false}
 else if(kind==='ack'){const n=next.notices.find(n=>n.id===request.id);assert(n,'Unknown notice');n.ack=true}
 else if(kind==='event')return {status:'event-disabled',files:writes,record:s};
 else if(kind==='begin-daily'){
  assert(!globalStop&&!s.stopped,'Publication stopped');if(!s.enabled)return {status:'paused',files:writes,record:s};if(!dailyDue(s,now))return {status:'not-due',files:writes,record:s};
  const day=localClock(now).day;
  if(s.daily?.pending&&s.daily.attempts===4){notice(next,'failure:'+s.daily.day,'source-failure');if(s.daily.day===day){next.daily={day,attempts:4,complete:true,nextAt:s.daily.nextAt};status='attempts-exhausted'}}
  if(status!=='attempts-exhausted'){const attempts=s.daily?.day===day?s.daily.attempts+1:1;assert(attempts<=4,'Retry budget exhausted');next.daily={day,attempts,complete:false,nextAt:now+RETRY_MS,pending:randomBytes(16).toString('hex')};status='reserved'}
 }else if(kind==='manual-edit'){
  assert(!globalStop&&!s.stopped,'Publication stopped');
  const proposal=manualXPProposal(current,sourceResult,{reason:request.reason,preparedAt:request.preparedAt,now,isolated:request.isolated});
  const proof=approveManual(proposal,request.approvalBytes,request.trustedApprovalSha256);
  db=sourceResult.database;rows=sourceResult.rows;provenance={...sourceResult.provenance,origin:'manual',manualProof:proof};blocked=[];
  const a=values(old),b=values(db);for(const id of Object.keys(a))if(!equal(a[id],b[id]))assert(!quarantineKeys(id,a[id],b[id]).some(h=>s.quarantine.includes(h)),'Candidate quarantined');
  next.genuineChanges++;
 }else if(['manual','daily','recover'].includes(kind)){
  assert(!globalStop&&!s.stopped,'Publication stopped');
  if(kind!=='recover'&&!s.enabled)return {status:'paused',files:writes,record:s};
  if(kind==='daily')assert(s.daily?.pending&&request.attemptId===s.daily.pending&&now<s.daily.nextAt&&localClock(now).day===s.daily.day,'Unreserved, expired or superseded attempt');
  if(kind==='recover'){
   assert(request.recoveryApproved===true&&Number.isFinite(request.approval?.preparedAt)&&request.approval.preparedAt<=now,'Recovery not approved');
   const target=recoveryTarget(files,current,request.revision,request.approval.preparedAt);
   assert(equal(request.approval,target.preview.approval),'Stale or changed recovery approval');
   db=target.db;retainLocks(current.manualLocks,xpValues(db));rows=target.preview.rows;restored=request.revision;provenance={historical:target.preview.historical,previewHash:target.preview.approval.previewHash};
   const a=values(old),b=values(db);for(const id of Object.keys(a))if(!equal(a[id],b[id])){for(const h of quarantineKeys(id,b[id],a[id]))if(!next.quarantine.includes(h))next.quarantine.push(h)}
  }else{
   assert(sourceResult&&['unchanged','candidate','temporary-failure','blocked'].includes(sourceResult.status),'Missing source result');status=sourceResult.status;
   if(kind==='daily'){const {day,attempts}=s.daily;next.daily={day,attempts,complete:status!=='temporary-failure'||attempts===4,nextAt:Math.max(s.daily.nextAt,now+RETRY_MS)};if(status==='temporary-failure'&&attempts===4)notice(next,'failure:'+day,'source-failure')}
   if(kind==='manual'){
    if(status==='temporary-failure'){const failures=Math.min(4,s.manual.failures+1),episode=s.manual.episode??randomBytes(16).toString('hex');next.manual={failures,episode};if(failures===4)notice(next,'manual-failure:'+episode,'source-failure')}
    else if(status==='unchanged'||status==='candidate')next.manual={failures:0,episode:null};
   }
   if(status==='blocked'){assert(hex(sourceResult.eventHash),'Invalid block identity');notice(next,'blocked:'+sourceResult.eventHash,'blocked')}
   if(status==='unchanged')resolutions=xpResolutions(current,old,sourceResult,now);
   if(status==='candidate'){
    assert(verifiedCandidate(sourceResult,old,now),'Missing, stale or altered candidate proof');
    const proposed=sourceResult.database;
    assert(proposed.version===m.version+1&&semantic(proposed)!==semantic(old),'Not a new semantic revision');validateStrict(proposed,old,now);assert(coherentRewardTotals(proposed),'Incoherent reward totals');
    const a=values(old),b=values(proposed);for(const id of Object.keys(a))if(!equal(a[id],b[id]))assert(!quarantineKeys(id,a[id],b[id]).some(h=>s.quarantine.includes(h)),'Candidate quarantined');
    try{resolutions=xpResolutions(current,proposed,sourceResult,now);}catch(e){if(!Array.isArray(e.conflicts))throw e;conflicts=e.conflicts;status='blocked';notice(next,'blocked:'+sha256(canonical(conflicts)),'blocked');}
    if(!conflicts.length){db=proposed;rows=sourceResult.rows;blocked=sourceResult.blocked;provenance={...sourceResult.provenance,...(resolutions.length?{manualResolutions:resolutions}:{})};
     if(blocked.length)notice(next,'blocked:'+sha256(canonical(blocked)),'blocked');
     next.genuineChanges++;
    }
   }
  }

 }else throw Error('Unsupported request');
  if(db){
   const raw=JSON.stringify(db),hash=sha256(raw),path=revPath(db.version,hash);
   const report={schema:1,database:'xp',kind:restored===null?'content':'recovery',before:{revision:m.version,sha256:m.sha256},after:{revision:db.version,sha256:hash},inloop:restored===null&&next.genuineChanges<=3,rows,blocked,provenance};
   const rr=JSON.stringify(report),rh=sha256(rr),rp=reportPath(db.version,rh);
   const manifest={schema:1,database:'xp',version:db.version,file:path,sha256:hash,kind:report.kind,publishedAt:new Date(now).toISOString(),provenance,recoveredFrom:restored,report:rp};
   assert(!Object.hasOwn(files,path)&&!Object.hasOwn(files,rp),'Immutable artifact exists');
   writes[LEGACY]=raw;writes[path]=raw;writes[rp]=rr;writes[MANIFEST]=JSON.stringify(manifest);
   next.revision=db.version;next.hash=hash;next.manifestHash=sha256(writes[MANIFEST]);next.history.push({revision:db.version,hash,reportHash:rh});
   notice(next,'published:'+db.version,restored===null?'published':'recovery');if(report.inloop)notice(next,'review:'+db.version,'review');
   status='published';published=true;
  }
 if(resolutions.length){
  const checkedAt=new Date(now).toISOString();
  next.manualResolutions=[...(s.manualResolutions??[]),{revision:next.revision,hash:next.hash,recordedAt:checkedAt,resolutions}];
  if(!db)status='confirmed';
 }
 if(!equal(s,next)){writes[STATE]=seal(next,key);if(publicStatus(s)!==publicStatus(next))writes[STATUS]=publicStatus(next)}
 return {status,files:writes,record:next,published,...(conflicts.length?{conflicts}: {}),...(resolutions.length?{manualResolutions:resolutions}: {})};
}
export function timelineEvent(manifest){
 if(manifest.kind==='migration')return null;
 assert(manifest.database==='xp'&&['content','recovery'].includes(manifest.kind)&&Number.isSafeInteger(manifest.version)&&hex(manifest.sha256)&&Number.isFinite(Date.parse(manifest.publishedAt)),'Invalid XP Timeline metadata');
 return {id:'xp-revision-'+manifest.version,database:'xp',revision:manifest.version,kind:manifest.kind,at:manifest.publishedAt,sha256:manifest.sha256,recoveredFrom:manifest.recoveredFrom,provenance:manifest.provenance,report:manifest.report};
}

