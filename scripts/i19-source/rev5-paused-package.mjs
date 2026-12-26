// I19 D9.1 isolated schema-2 transaction draft. Never activates the legacy
// updater, writes a production ref or grants source/release authorization.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {LEGACY,MANIFEST,STATE,STATUS,sha256,gitBlob,validateStrict,diff,semantic,recoveryTarget,sourceFresh,verifyRanks} from '../iv-maintenance/core.mjs';
import {verifyPinnedSnapshot} from '../iv-maintenance/pinned-source.mjs';
import {PIN,reconcile} from './rev5-reconciliation.mjs';
import {previewAvailability,validateAvailabilityMetadata,formFingerprint} from './announced-availability.mjs';
import {reviewIntegratedIV} from './integrated-iv-preparation.mjs';
import {isReviewedIntake} from './registry.mjs';
import {localClock,eligible,RETRY_MS,MAX_ATTEMPTS} from '../i19-maintenance/schedule-policy.mjs';
import {manualProposal,approveManual,verifyManualProof,retainLocks,applyLocks,canonicalManual,manualEffectiveFloor,automaticResolution,replayResolutions} from './manual-protection.mjs';

export const AVAILABILITY='availability.json';
export const MODE='isolated-rev5-paused';
import {historicalAdditions} from '../i21-data/evolution-projection.mjs';
import {evolutionContent} from '../i21-data/maintenance-projection.mjs';
const aad=Buffer.from('iv-calculator/i19/isolated-rev5-paused/v2');
const need=(v,m)=>{if(!v)throw Error(m)};
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const keys=(o,k)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k;
const obj=o=>JSON.stringify(o);
const same=(a,b)=>obj(a)===obj(b);
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>same(canonical(a),canonical(b));
const time=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s?Date.parse(s):NaN;
const current=n=>Number.isFinite(n)&&n>=0;
const keyOK=k=>need(Buffer.isBuffer(k)&&k.length===32,'Invalid isolated state key');
const historical=(n,h)=>`availability-revisions/${n}-${h}.json`;
const legacyFile=(n,h)=>`revisions/${n}-${h}.json`;
const parsed=(s,max=256000)=>{need(typeof s==='string'&&Buffer.byteLength(s)>0&&Buffer.byteLength(s)<=max,'Invalid package bytes');const o=JSON.parse(s);need(obj(o)===s,'Noncanonical package JSON');return o;};
const receiptFor=files=>sha256(obj(Object.keys(files).sort().map(p=>[p,sha256(files[p])])));
const pinnedSource={commit:PIN.newSource,gameMasterBlob:PIN.newGM,cpmsBlob:PIN.newCPM};
const sourceShape=s=>keys(s,'commit,cpmsBlob,gameMasterBlob')&&oid(s.commit)&&oid(s.cpmsBlob)&&oid(s.gameMasterBlob);
const substantive=({reviewedAt,...record})=>record;
const rows=db=>new Map([...db.data.groups.flatMap(g=>g.forms.map(f=>['form:'+f.id,{...f,dex:g.dex}])),...db.megaForms.map(f=>['mega:'+f.id,f])]);
const ivValues=db=>Object.fromEntries(rows(db));
function changes(previous,next,kind){
 const a=new Map((previous?.entries??[]).map(r=>[r.id,r])),b=new Map(next.entries.map(r=>[r.id,r]));
 if(previous&&kind==='metadata')need(a.size===b.size&&[...a.keys()].every(id=>b.has(id)),'Tracked availability identity changed');
 if(previous&&kind==='content')need([...a.keys()].every(id=>b.has(id)),'Tracked availability cannot disappear');
 const delta=[];
 for(const id of [...new Set([...a.keys(),...b.keys()])].sort()){
  const p=a.get(id),r=b.get(id);
  if(!r)need(kind==='recovery'&&p.status==='announced','Available or unreviewed disappearance requires review');
  if(p&&r){need(p.status!=='available'||r.status==='available','Available cannot regress');need(time(r.reviewedAt)>=time(p.reviewedAt),'Availability review regressed');}
  const before=p?substantive(p):null,after=r?substantive(r):null;
  if(!equal(before,after))delta.push({id,before,after});
 }
 return delta;
}
function contentReport(old,next){
 const a=rows(old),b=rows(next),forms=[];
 for(const id of [...new Set([...a.keys(),...b.keys()])].sort()){
  const before=a.get(id)??null,after=b.get(id)??null;
  if(!equal(before,after))forms.push({id,before,after});
 }
 const prior=evolutionContent(old),after=evolutionContent(next);
 const changedRows=(a,b,key)=>{const x=new Map(a.map(r=>[key(r),r])),y=new Map(b.map(r=>[key(r),r]));return [...new Set([...x.keys(),...y.keys()])].sort().flatMap(id=>equal(x.get(id)??null,y.get(id)??null)?[]:[{id,before:x.get(id)??null,after:y.get(id)??null}]);};
 const counts=e=>e?{identities:e.identities.length,edges:e.edges.length,rankings:Object.fromEntries(Object.entries(e.ranking).map(([cap,rows])=>[cap,rows.length]))}:null;
 const evolution=equal(prior,after)?{}:{evolution:{before:prior?sha256(obj(prior)):null,after:after?sha256(obj(after)):null,countsBefore:counts(prior),countsAfter:counts(after),
 ...(prior&&after?{edges:changedRows(prior.edges,after.edges,e=>e.from+'>'+e.to),identities:changedRows(prior.identities,after.identities,id=>id),variants:changedRows(prior.variants,after.variants,v=>v.id),reviewedReleases:changedRows(prior.reviewedReleases,after.reviewedReleases,r=>r.id),rankings:Object.fromEntries(Object.keys(after.ranking).map(cap=>[cap,changedRows(prior.ranking[cap],after.ranking[cap],r=>r.id)]))}:{})}};
 return {...evolution,delta:diff(old,next),forms,cpms:equal(old.data.cpms,next.data.cpms)?null:{before:old.data.cpms,after:next.data.cpms}};
}
function encrypted(s,key){keyOK(key);const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(aad);const data=Buffer.concat([c.update(obj(s)),c.final()]);return obj({schema:2,iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:data.toString('base64')});}
function decrypt(raw,key){keyOK(key);const e=parsed(raw);need(keys(e,'data,iv,schema,tag')&&e.schema===2&&[e.iv,e.tag,e.data].every(x=>typeof x==='string'),'Invalid isolated state envelope');const iv=Buffer.from(e.iv,'base64'),tag=Buffer.from(e.tag,'base64'),data=Buffer.from(e.data,'base64');need(iv.length===12&&tag.length===16&&data.length>0&&[iv,tag,data].every((x,i)=>x.toString('base64')===[e.iv,e.tag,e.data][i]),'Invalid state authentication bytes');const d=createDecipheriv('aes-256-gcm',key,iv);d.setAAD(aad);d.setAuthTag(tag);return parsed(Buffer.concat([d.update(data),d.final()]).toString('utf8'));}
function verifyBootstrap(m,meta){
 need(meta.entries.length===1&&meta.entries[0].id==='mega:froslass_mega'&&meta.entries[0].status==='announced'&&meta.entries[0].announcement===PIN.officialAnnouncement&&meta.entries[0].scheduledAt==='2027-01-09T13:00:00.000Z','Inherited Rev5 announcement mismatch');
 need(keys(m.provenance,'legacyBlob,legacyCommit,mode,previousLegacyBlob,reviewProof')&&m.provenance.mode===MODE&&m.provenance.legacyBlob===PIN.newDBBlob&&m.provenance.previousLegacyBlob===PIN.oldDBBlob&&m.provenance.legacyCommit===PIN.newDB&&['historical-pins','authenticated-git-review'].includes(m.provenance.reviewProof),'Invalid Rev5 migration provenance');
}
function stateFor(m,manifestRaw){
 const last=m.availabilityHistory.at(-1),content=m.contentHistory;
 const genuineChanges=content.filter(c=>c.kind==='content').length;
 const notices=m.availabilityHistory.slice(1).map(e=>({id:['metadata','confirmation'].includes(e.kind)?'availability:'+e.revision:e.kind+':'+e.databaseVersion,kind:e.kind==='recovery'?'recovery':'review',ack:false}));
 return {schema:2,mode:MODE,enabled:false,stopped:false,revision:m.version,hash:m.sha256,availabilityRevision:last.revision,availabilityHash:last.sha256,manifestHash:sha256(manifestRaw),genuineChanges,notices,quarantine:content.filter(c=>c.kind==='recovery').map(c=>c.quarantineHash),daily:null,manual:{failures:0,episode:null}};
}
const runtimeNotice=id=>/^(?:blocked:[a-f0-9]{64}|manual-failure:[a-f0-9]{32}|failure:\d{4}-\d{2}-\d{2})$/.test(id);
function runtimeState(base,prior){
 if(!prior)return base;
 return {...base,enabled:prior.enabled,stopped:prior.stopped,daily:prior.daily,manual:prior.manual,notices:[...base.notices,...prior.notices.filter(n=>runtimeNotice(n.id))]};
}
function verifyRuntime(s,base){
 const d=s.daily,m=s.manual;
 need(typeof s.enabled==='boolean'&&typeof s.stopped==='boolean'&&!(s.enabled&&s.stopped),'Invalid IV runtime mode');
 need(d===null||d&&/^\d{4}-\d{2}-\d{2}$/.test(d.day)&&Number.isInteger(d.attempts)&&d.attempts>=1&&d.attempts<=MAX_ATTEMPTS&&typeof d.complete==='boolean'&&Number.isFinite(d.nextAt)&&(!d.pending||!d.complete&&/^[a-f0-9]{32}$/.test(d.pending)),'Invalid IV attempt state');
 need(m&&Number.isInteger(m.failures)&&m.failures>=0&&m.failures<=4&&(m.failures===0?m.episode===null:/^[a-f0-9]{32}$/.test(m.episode)),'Invalid IV manual state');
 const runtime=s.notices.filter(n=>runtimeNotice(n.id));
 need(new Set(runtime.map(n=>n.id)).size===runtime.length&&runtime.every(n=>n.ack===false&&n.kind===(n.id.startsWith('blocked:')?'blocked':'source-failure')),'Invalid IV operational notice');
 need(same(s,runtimeState(base,s)),'State/manifest mismatch');
}
const statusFor=s=>obj({schema:2,database:'iv',revision:s.revision,availabilityRevision:s.availabilityRevision,notices:s.notices});
export function verifyPausedPackage(files,key,{now=Date.now(),expectedReceipt=null}={}){
 need(current(now)&&files&&typeof files==='object'&&!Array.isArray(files),'Invalid verification input');
 const raw=files[LEGACY];need(typeof raw==='string'&&Buffer.byteLength(raw)<=4000000,'Exact legacy bytes required');
 const m=parsed(files[MANIFEST],4000000);
 need(keys(m,'availabilityHistory,contentHistory,file,kind,mode,provenance,publishedAt,recoveredFrom,schema,sha256,version')&&m.schema===2&&m.mode===MODE&&Number.isSafeInteger(m.version)&&m.version>=5&&m.publishedAt===null&&m.sha256===sha256(raw)&&m.file===legacyFile(m.version,m.sha256)&&files[m.file]===raw,'Invalid migration manifest or immutable legacy copy');
 need(Array.isArray(m.availabilityHistory)&&m.availabilityHistory.length>0&&m.availabilityHistory.length<=1000&&Array.isArray(m.contentHistory)&&m.contentHistory.length===m.version-4,'Invalid availability/content history');
 const s=decrypt(files[STATE],key);
 verifyRuntime(s,stateFor(m,files[MANIFEST]));
 need(files[STATUS]===statusFor(s),'Status/state mismatch');
 const expected=new Set([LEGACY,MANIFEST,STATE,STATUS,AVAILABILITY]),dbs=new Map(),entries=new Map();
 let prevDb=null,prevRaw=null,manualLocks=new Map(),manualFloors=new Map();
 for(let i=0;i<m.contentHistory.length;i++){
  const c=m.contentHistory[i],version=i+5;
  need(keys(c,'availabilityRevision,file,kind,manualProof,origin,quarantineHash,rankChecks,recoveredFrom,recoveryProof,report,sha256,version')&&c.version===version&&hex(c.sha256)&&c.file===legacyFile(version,c.sha256)&&Number.isSafeInteger(c.rankChecks)&&c.rankChecks>=0&&Number.isSafeInteger(c.availabilityRevision)&&c.availabilityRevision>=1,'Invalid immutable content history');
  const dbRaw=files[c.file];need(typeof dbRaw==='string'&&Buffer.byteLength(dbRaw)<=4000000&&sha256(dbRaw)===c.sha256,'Immutable IV bytes mismatch');
  const db=validateStrict(JSON.parse(dbRaw),prevDb??JSON.parse(dbRaw));need(db.version===version,'Invalid database revision');
  if(i===0)need(gitBlob(dbRaw)===PIN.newDBBlob&&c.kind==='migration'&&c.origin==='migration'&&c.manualProof===null&&c.availabilityRevision===1&&c.report===null&&c.rankChecks===0&&c.recoveredFrom===null&&c.recoveryProof===null&&c.quarantineHash===null,'Exact Rev5 bootstrap expected');
  else {
   need(['content','recovery'].includes(c.kind)&&c.availabilityRevision>m.contentHistory[i-1].availabilityRevision&&semantic(prevDb)!==semantic(db)&&equal(c.report,contentReport(prevDb,db)),'Invalid content change report');
   if(c.origin==='manual'){
    need(c.kind==='content'&&c.manualProof!==null&&equal(prevDb.data.source,db.data.source),'Invalid manual content provenance');
    const edits=verifyManualProof(c.manualProof,{database:'iv',beforeRaw:prevRaw,afterRaw:dbRaw,before:ivValues(prevDb),after:ivValues(db),now});
    manualLocks=applyLocks(manualLocks,edits,ivValues(db));
    for(const edit of edits)manualFloors.set(edit.id,manualEffectiveFloor(c.manualProof,edit.id));
   }else{
    need(c.manualProof===null&&c.origin===(c.kind==='content'?'automatic':'recovery'),'Invalid automatic/recovery origin');
    if(c.kind==='recovery')retainLocks(manualLocks,ivValues(db));
   }

   if(c.kind==='content')need(c.recoveredFrom===null&&c.recoveryProof===null&&c.quarantineHash===null&&!c.report.delta.removals.length&&!c.report.delta.anomalies.length&&!c.report.delta.shadow.length&&!c.report.delta.cpmChanged&&!m.contentHistory.slice(0,i).some(e=>e.quarantineHash===sha256(semantic(db))),'Unexpected content alteration or quarantined replay');
   else{
    const target=dbs.get(c.recoveredFrom),p=c.recoveryProof;
    need(target&&semantic(target.db)===semantic(db)&&c.quarantineHash===sha256(semantic(prevDb))&&keys(p,'approval,preview,rocket')&&keys(p.approval,'historicalHash,previewHash,revision')&&hex(p.approval.previewHash)&&p.approval.revision===c.recoveredFrom&&p.approval.historicalHash===sha256(target.raw)&&p.rocket&&Number.isSafeInteger(p.rocket.revision)&&hex(p.rocket.sha256)&&hex(p.rocket.manifestHash),'Invalid semantic recovery proof');
    const q=p.preview;
    need(q&&sha256(obj(q))===p.approval.previewHash&&q.current?.revision===version-1&&q.current.sha256===m.contentHistory[i-1].sha256&&q.historical?.revision===c.recoveredFrom&&q.historical.sha256===p.approval.historicalHash&&q.proposed?.revision===version&&q.proposed.sha256===c.sha256&&q.rankChecks===c.rankChecks&&equal(q.delta,c.report.delta)&&same(q.rocket,p.rocket)&&hex(q.currentReceipt)&&hex(q.rocketBinding),'Recovery preview integrity mismatch');
   }
  }
  const events=m.availabilityHistory.filter(h=>h.databaseVersion===version);
  for(const h of events){
   const resolutions=h.manualResolutions??[];
   need(Array.isArray(resolutions),'Invalid manual resolution history');
   need(!resolutions.length||((h.kind==='content'&&c.origin==='automatic')||['metadata','confirmation'].includes(h.kind)),'Resolution cannot bypass manual or recovery gate');
   if(resolutions.length){
    need(resolutions.every(r=>equal(r.source.upstream,h.source)&&r.source.reviewSha256===h.reviewSha256&&r.source.evidenceSha256===h.evidenceSha256),'Resolution upstream proof mismatch');
    ({locks:manualLocks,floors:manualFloors}=replayResolutions(manualLocks,manualFloors,ivValues(db),resolutions,time(h.recordedAt)));
   }else retainLocks(manualLocks,ivValues(db));
  }
  prevDb=db;prevRaw=dbRaw;dbs.set(version,{db,raw:dbRaw});entries.set(c.availabilityRevision,c);expected.add(c.file);
 }
 const lastContent=m.contentHistory.at(-1);need(lastContent.file===m.file&&lastContent.sha256===m.sha256&&lastContent.kind===m.kind&&lastContent.recoveredFrom===m.recoveredFrom,'Current content pointer mismatch');
 let previous=null,lastRaw=null,lastAt=-Infinity,lastVersion=4;
 for(let i=0;i<m.availabilityHistory.length;i++){
  const h=m.availabilityHistory[i],c=entries.get(i+1);
  need((keys(h,'changes,databaseVersion,evidenceSha256,file,kind,recordedAt,reviewSha256,revision,sha256,source')||keys(h,'changes,databaseVersion,evidenceSha256,file,kind,manualResolutions,recordedAt,reviewSha256,revision,sha256,source'))&&h.revision===i+1&&hex(h.sha256)&&h.file===historical(h.revision,h.sha256)&&hex(h.reviewSha256)&&sourceShape(h.source)&&time(h.recordedAt)<=now&&time(h.recordedAt)>=lastAt,'Invalid immutable availability history');
  need(c?(h.kind===c.kind&&h.databaseVersion===c.version&&h.databaseVersion===lastVersion+1):(['metadata','confirmation'].includes(h.kind)&&h.databaseVersion===lastVersion),'Metadata and content sequence mismatch');
  need(i>0?hex(h.evidenceSha256):((m.provenance.reviewProof==='historical-pins'&&h.evidenceSha256===null)||(m.provenance.reviewProof==='authenticated-git-review'&&hex(h.evidenceSha256))),'Missing review evidence binding');
  const data=files[h.file];need(typeof data==='string'&&sha256(data)===h.sha256,'Immutable metadata bytes mismatch');
  parsed(data);const dbRaw=dbs.get(h.databaseVersion)?.raw;need(typeof dbRaw==='string','Missing historical IV snapshot');
  const meta=validateAvailabilityMetadata(Buffer.from(data),Buffer.from(dbRaw),time(h.recordedAt));
  if(i===0){verifyBootstrap(m,meta);need(same(h.source,pinnedSource),'Migration source pin mismatch');}
  const delta=changes(previous,meta,h.kind==='confirmation'?'metadata':h.kind);need((h.kind!=='metadata'||delta.length>0)&&(h.kind!=='confirmation'||(!delta.length&&h.manualResolutions?.length>0))&&same(delta,h.changes),'Invalid availability change report');
  if(h.kind==='content'){
   const src=dbs.get(h.databaseVersion).db.data.source;
   if(c.origin==='manual'){
    const previousContent=m.contentHistory[c.version-6];
    need(previousContent&&same(h.source,m.availabilityHistory[previousContent.availabilityRevision-1].source)&&h.reviewSha256===c.manualProof.approvalSha256&&h.evidenceSha256===sha256(canonicalManual(c.manualProof.approval.sourceProof)),'Manual review provenance mismatch');
   }else need(h.source.commit===src.commit&&h.source.gameMasterBlob===src.gameMasterBlob&&h.source.cpmsBlob===src.cpmsBlob,'Content provenance mismatch');
   need(equal(h.changes.filter(x=>x.before===null).map(x=>x.id).sort(),c.report.delta.additions.filter(id=>!historicalAdditions(dbs.get(h.databaseVersion).db).includes(id)).sort()),'New content identity without exact availability review');
  }
  if(h.kind==='recovery'){
   const target=m.contentHistory[c.recoveredFrom-5];
   need(h.reviewSha256===c.recoveryProof.approval.previewHash&&h.evidenceSha256===c.recoveryProof.rocket.sha256&&same(h.source,m.availabilityHistory[target.availabilityRevision-1].source)&&c.recoveryProof.preview.metadataSha256===h.sha256&&same(c.recoveryProof.preview.availabilityChanges,h.changes),'Recovery metadata proof mismatch');
   need(h.changes.filter(x=>x.after===null).every(x=>c.report.delta.removals.includes(x.id)),'Recovery dropped retained availability record');
  }
  previous=meta;lastRaw=data;lastAt=time(h.recordedAt);lastVersion=h.databaseVersion;expected.add(h.file);
 }
 need(lastVersion===m.version&&files[AVAILABILITY]===lastRaw,'Current metadata/immutable history mismatch');
 need(Object.keys(files).length===expected.size&&Object.keys(files).every(p=>expected.has(p)),'Unexpected or missing package files');
 const receipt=receiptFor(files);
 if(expectedReceipt!==null)need(hex(expectedReceipt)&&receipt===expectedReceipt,'Trusted package receipt mismatch');
 return {manifest:m,record:s,metadata:previous,raw,metadataRaw:lastRaw,receipt,availabilityRevision:s.availabilityRevision,manualLocks,manualFloors};
}
const prepared=new WeakMap();
function mark(files,key,now,previousReceipt=null,fence=null){const v=verifyPausedPackage(files,key,{now});prepared.set(files,{receipt:v.receipt,previousReceipt,fence});return files;}
export function checkPreparedFiles(files,key,now,previousReceipt=null){const p=prepared.get(files),v=verifyPausedPackage(files,key,{now});need(p&&p.receipt===v.receipt&&p.previousReceipt===previousReceipt,'Unverified or stale package plan');need(!p.fence||p.fence(now)===true,'Source/recovery write fence refused');return v;}
// State-only action or atomically complete a reviewed change with its run state.
// This does not grant source admission or switch on a production workflow.
export function prepareIVRuntime({files,key,request,now=Date.now(),activationApproved=false,proposal=null,result=null}){
 need(activationApproved===true,'IV runtime not authorized');
 const v=verifyPausedPackage(files,key,{now}),prior=v.record,kind=request.kind,{day}=localClock(now);
 const notice=(s,id)=>{if(!s.notices.some(n=>n.id===id))s.notices.push({id,kind:id.startsWith('blocked:')?'blocked':'source-failure',ack:false});};
 let status=kind,base=files,s=structuredClone(prior),fence=null;
 if(kind==='enable'){need(request.enableApproved===true,'Enable not approved');s.enabled=true;s.stopped=false;}
 else if(kind==='pause'||kind==='stop'){s.enabled=false;s.stopped=kind==='stop';}
 else if(kind==='begin-daily'){
  if(!eligible('iv',s,now))return {status:'not-due',files:null,record:prior};
  if(s.daily?.pending&&s.daily.attempts===MAX_ATTEMPTS){notice(s,'failure:'+s.daily.day);if(s.daily.day===day){s.daily={day,attempts:MAX_ATTEMPTS,complete:true,nextAt:s.daily.nextAt};status='attempts-exhausted';}}
  if(status!=='attempts-exhausted'){s.daily={day,attempts:s.daily?.day===day?s.daily.attempts+1:1,complete:false,nextAt:now+RETRY_MS,pending:randomBytes(16).toString('hex')};status='reserved';}
 }else if(kind==='daily'||kind==='manual'){
  need(prior.enabled&&!prior.stopped,'IV maintenance paused');
  if(kind==='daily')need(prior.daily?.pending&&request.attemptId===prior.daily.pending&&prior.daily.day===day&&now<prior.daily.nextAt,'Expired or superseded IV attempt');
  need(result&&['unchanged','candidate','temporary-failure','blocked'].includes(result.status),'Invalid IV source result');status=result.status;
  if(proposal){need(status==='candidate','Unexpected IV proposal');const p=checkPreparedFiles(proposal,key,now,v.receipt);base=proposal;s=structuredClone(p.record);fence=prepared.get(proposal).fence;}
  else need(status!=='candidate','Missing reviewed IV proposal');
  if(kind==='daily'){const attempts=prior.daily.attempts;s.daily={day,attempts,complete:status!=='temporary-failure'||attempts===MAX_ATTEMPTS,nextAt:Math.max(prior.daily.nextAt,now+RETRY_MS)};if(status==='temporary-failure'&&attempts===MAX_ATTEMPTS)notice(s,'failure:'+day);}
  else if(status==='temporary-failure'){s.manual={failures:Math.min(4,prior.manual.failures+1),episode:prior.manual.episode??randomBytes(16).toString('hex')};if(s.manual.failures===4)notice(s,'manual-failure:'+s.manual.episode);}
  else if(status==='unchanged'||status==='candidate')s.manual={failures:0,episode:null};
  if(status==='blocked'){need(hex(result.eventHash),'Invalid IV blocked identity');notice(s,'blocked:'+result.eventHash);}
 }else throw Error('Unsupported IV runtime request');
 if(base===files&&same(s,prior))return {status,files:null,record:prior};
 const next=mark({...base,[STATE]:encrypted(s,key),[STATUS]:statusFor(s)},key,now,v.receipt,fence);
 return {status,files:next,record:s,published:!!proposal&&s.revision!==prior.revision};
}
function compose(raw,m,files,key,now,previousReceipt=null,fence=null){
 const manifestRaw=obj(m),s=runtimeState(stateFor(m,manifestRaw),files[STATE]?decrypt(files[STATE],key):null),last=m.availabilityHistory.at(-1);
 return mark({...files,[LEGACY]:raw,[m.file]:raw,[MANIFEST]:manifestRaw,[STATE]:encrypted(s,key),[STATUS]:statusFor(s),[AVAILABILITY]:files[last.file]},key,now,previousReceipt,fence);
}
function event(revision,meta,previous,source,reviewSha256,evidenceSha256,now,kind){
 const raw=obj(meta),hash=sha256(raw);
 return {raw,record:{revision,file:historical(revision,hash),sha256:hash,source,reviewSha256,evidenceSha256,recordedAt:new Date(now).toISOString(),kind,databaseVersion:meta.version,changes:changes(previous,meta,kind)}};
}
function contentEntry(raw,kind,availabilityRevision,report=null,rankChecks=0,recoveredFrom=null,recoveryProof=null,quarantineHash=null,origin=kind==='content'?'automatic':kind,manualProof=null){
 const version=JSON.parse(raw).version,hash=sha256(raw);
 return {version,file:legacyFile(version,hash),sha256:hash,kind,availabilityRevision,report,rankChecks,recoveredFrom,recoveryProof,quarantineHash,origin,manualProof};
}
function nextManifest(m,c,e){return {...m,version:c.version,file:c.file,sha256:c.sha256,kind:c.kind,recoveredFrom:c.recoveredFrom,contentHistory:[...m.contentHistory,c],availabilityHistory:[...m.availabilityHistory,e.record]};}
function sourceFence(args){
 const {snapshot,registryBytes,evidenceBytes,trustedSha256,trustedEvidenceSha256}=args;
 return now=>sourceFresh(snapshot.checkedAt,now)&&verifyPinnedSnapshot(snapshot)&&sha256(registryBytes)===trustedSha256&&sha256(evidenceBytes)===trustedEvidenceSha256;
}
// Offline evidence is the seven pinned historical byte objects, NOT new
// source admission. If the real pinned snapshot is supplied, independently
// execute the integrated review too; only an isolated package can result.
export function preparePausedRev5({bytes,registryBytes,trustedSha256,key,clock=Date.now,snapshot=null,evidenceBytes=null,trustedEvidenceSha256=null,isolated=false}){
 need(isolated===true,'Only isolated migration draft allowed');keyOK(key);
 const now=clock();need(current(now),'Invalid review clock');
 const review=reconcile(bytes,{now});need(review.legacyReproduction==='byte-exact'&&review.migrationAuthorized===false,'Historical reconciliation absent');
 const [old,live]=bytes;
 const preview=previewAvailability({priorRaw:old,candidateRaw:live,registryBytes,trustedSha256,now});
 let proof='historical-pins',evidenceHash=null,fence=null;
 if(snapshot!==null){
  const integrated=reviewIntegratedIV({priorRaw:old,legacyRev5Raw:live,snapshot,registryBytes,trustedSha256,evidenceBytes,trustedEvidenceSha256,clock});
  need(integrated.migrationReview?.preserveExactBytes&&integrated.candidateRaw.equals(live)&&same(integrated.availability.metadata,preview.metadata),'Integrated migration review mismatch');
  proof='authenticated-git-review';evidenceHash=trustedEvidenceSha256;fence=sourceFence({snapshot,registryBytes,evidenceBytes,trustedSha256,trustedEvidenceSha256});
 }else need(evidenceBytes===null&&trustedEvidenceSha256===null,'Incomplete exact Git source review');
 const raw=live.toString('utf8'),first=event(1,preview.metadata,null,pinnedSource,trustedSha256,evidenceHash,now,'migration'),c=contentEntry(raw,'migration',1);
 const m={schema:2,mode:MODE,version:5,file:c.file,sha256:c.sha256,kind:'migration',publishedAt:null,recoveredFrom:null,
  provenance:{mode:MODE,legacyBlob:PIN.newDBBlob,legacyCommit:PIN.newDB,previousLegacyBlob:PIN.oldDBBlob,reviewProof:proof},availabilityHistory:[first.record],contentHistory:[c]};
 return compose(raw,m,{[first.record.file]:first.raw},key,now,null,fence);
}
function reviewCurrent(v,reviewArgs,clock){return reviewIntegratedIV({...reviewArgs,priorRaw:Buffer.from(v.raw),legacyRev5Raw:null,priorSidecarBytes:Buffer.from(v.metadataRaw),trustedPriorSha256:v.manifest.availabilityHistory.at(-1).sha256,clock});}
function currentReview({files,key,expectedReceipt,clock,isolated}){need(isolated===true&&hex(expectedReceipt),'Trusted current receipt and isolated mode required');return verifyPausedPackage(files,key,{now:clock(),expectedReceipt});}
// Automatic resolution uses the ordinary full reviewed IV projection plus an
// independent official or two-lineage exact row check. No extra manual approval.
function reviewedResolutions(v,r,reviewArgs,now){
 const after=ivValues(JSON.parse(r.candidateRaw)),extra=reviewArgs.manualResolution;
 const resolutions=[],receipts=[],intake=extra?.intake,artifacts=extra?.artifacts;
 if(extra!==undefined){need(isReviewedIntake(intake),'Reviewed isolated resolution intake required');intake.assertCurrent();
  for(const id of v.manualLocks.keys()){
   const d=intake.decide('iv-primary',id,manualIVConditions(id),{officialOrganization:'pokemon-go',excludeLineage:'pvpoke',artifacts});
   if(d.status!=='verified'||!equal(d.value,after[id]))continue;
   const observations=d.support.map(o=>({source:o.url,organization:o.organization,lineage:o.lineage,attribution:o.attribution,conditions:o.conditions,value:o.value,artifactSha256:o.artifactSha256,effectiveAt:o.effectiveAt,reviewedAt:o.reviewedAt}));
   const resolution=automaticResolution({id,locks:v.manualLocks,floors:v.manualFloors,after,observations,checkedAt:intake.checkedAt,now,source:{upstream:r.source,reviewSha256:reviewArgs.trustedSha256,evidenceSha256:reviewArgs.trustedEvidenceSha256}});
   if(resolution){resolutions.push(resolution);receipts.push(...observations);}
  }
 }
 replayResolutions(v.manualLocks,v.manualFloors,after,resolutions,now);
 const base=sourceFence(reviewArgs);
 return {resolutions,fence:n=>{try{if(!base(n))return false;if(!receipts.length)return true;intake.assertCurrent();return sourceFresh(Date.parse(intake.checkedAt),n)&&receipts.every(o=>Buffer.isBuffer(artifacts.get(o.artifactSha256))&&sha256(artifacts.get(o.artifactSha256))===o.artifactSha256);}catch{return false;}}};
}
// Metadata-only review on the *verified current package*.
export function prepareMetadataUpdate({files,key,expectedReceipt,reviewArgs,clock=Date.now,isolated=false}){
 const now=clock(),v=currentReview({files,key,expectedReceipt,clock,isolated}),r=reviewCurrent(v,reviewArgs,clock);
 need(r.contentChanged===false&&r.candidateRaw.equals(Buffer.from(v.raw)),'Not a metadata-only review');
 const delta=changes(v.metadata,r.availability.metadata,'metadata'),{resolutions,fence}=reviewedResolutions(v,r,reviewArgs,now);
 if(!delta.length&&!resolutions.length)return {status:'unchanged',files:null,availabilityRevision:v.availabilityRevision,changes:[]};
 const e=event(v.availabilityRevision+1,r.availability.metadata,v.metadata,r.source,reviewArgs.trustedSha256,reviewArgs.trustedEvidenceSha256,now,delta.length?'metadata':'confirmation');
 if(resolutions.length)e.record.manualResolutions=resolutions;
 const m={...v.manifest,availabilityHistory:[...v.manifest.availabilityHistory,e.record]};
 const next=compose(v.raw,m,{...files,[e.record.file]:e.raw},key,now,v.receipt,fence);
 return {status:'review-only',files:next,availabilityRevision:e.record.revision,changes:delta,manualResolutions:resolutions};
}
// Content-only or mixed reviewed content preparation from the exact current
// authenticated package. Each content revision binds a new availability
// revision even if the tracked status itself is unchanged.
export function prepareContentUpdate({files,key,expectedReceipt,reviewArgs,clock=Date.now,isolated=false}){
 const now=clock(),v=currentReview({files,key,expectedReceipt,clock,isolated}),r=reviewCurrent(v,reviewArgs,clock);
 need(r.contentChanged===true,'Not a content revision');
 const raw=r.candidateRaw.toString('utf8'),old=JSON.parse(v.raw),db=JSON.parse(raw);
 need(db.version===v.manifest.version+1&&!v.record.quarantine.includes(sha256(semantic(db))),'Nonmonotonic revision or quarantined replay');
 const {resolutions,fence}=reviewedResolutions(v,r,reviewArgs,now);
 const e=event(v.availabilityRevision+1,r.availability.metadata,v.metadata,r.source,reviewArgs.trustedSha256,reviewArgs.trustedEvidenceSha256,now,'content');
 if(resolutions.length)e.record.manualResolutions=resolutions;
 const report=contentReport(old,db),c=contentEntry(raw,'content',e.record.revision,report,r.rankChecks);
 const next=compose(raw,nextManifest(v.manifest,c,e),{...files,[e.record.file]:e.raw},key,now,v.receipt,fence);
 return {status:'review-only',files:next,revision:db.version,availabilityRevision:e.record.revision,report,changes:e.record.changes,rankChecks:r.rankChecks,manualResolutions:resolutions};
}
// Manually reviewed permanent numerical/type correction, independent of
// the PvPoke adapter. Only existing untracked forms, no release/mapping,
// Shadow/CPM/removal bypass. The reviewed intake is the existing D9.1
// synthetic evidence gate, including independent rights and exact artifacts.
export const manualIVConditions=id=>({database:'iv',identity:id,scope:'permanent-base-form',unit:'exact-form-data'});
function manualIVReview({files,key,expectedReceipt,ids,intake,artifacts,reason,preparedAt,clock,isolated}){
 const now=clock(),v=currentReview({files,key,expectedReceipt,clock,isolated});
 need(isReviewedIntake(intake)&&intake.mode==='synthetic'&&artifacts instanceof Map,'Reviewed isolated manual IV intake required');
 need(Array.isArray(ids)&&ids.length>0&&ids.length<=100&&new Set(ids).size===ids.length,'Invalid manual IV identifiers');
 const old=JSON.parse(v.raw),db=structuredClone(old),oldRows=rows(old),support=[];

 for(const id of [...ids].sort()){
  const prior=oldRows.get(id);
  need(!old.data.evolutionIntelligence?.identities.some(x=>x===id.slice(5)||x===id.slice(5)+'_shadow')||!id.startsWith('form:'),'Manual I21 numeric correction requires joint ranking/evolution review');
  need(prior&&!v.metadata.entries.some(r=>r.id===id),'Existing untracked IV identity required; tracked availability needs separate review');
  const decision=intake.decide('iv-primary',id,manualIVConditions(id),{officialOrganization:'pokemon-go',artifacts});
  need(decision.status==='verified','Manual IV source evidence refused: '+id);
  const a=decision.value,allowed=id.startsWith('form:')?['stats','types']:['types'];
  need(a&&keys(a,Object.keys(prior).sort().join(','))&&Object.keys(prior).every(k=>allowed.includes(k)||equal(prior[k],a[k]))&&!equal(a,prior),'Unsupported manual IV correction');
  if(id.startsWith('form:')){
   const f=db.data.groups.find(g=>g.dex===prior.dex).forms.find(f=>f.id===prior.id);
   f.stats=structuredClone(a.stats);f.types=structuredClone(a.types);
   if(!equal(prior.stats,a.stats))for(const cap of [500,1500,2500]){
    const index=db.data.rank1[cap];for(const k of Object.keys(index)){index[k]=index[k].filter(x=>x!==f.id);if(!index[k].length)delete index[k];}
    for(const row of globalThis.IVPvP.rank(f.stats,db.data.cpms,cap).filter(r=>r.rank===1))(index[row.id]??=[]).push(f.id);
   }
  }else db.megaForms.find(f=>f.id===prior.id).types=structuredClone(a.types);
  support.push({id,observations:decision.support.map(o=>({source:o.url,organization:o.organization,lineage:o.lineage,attribution:o.attribution,conditions:o.conditions,value:o.value,artifactSha256:o.artifactSha256,effectiveAt:o.effectiveAt,reviewedAt:o.reviewedAt}))});
 }
 db.version=v.manifest.version+1;validateStrict(db,old);
 const delta=diff(old,db);need(!delta.additions.length&&!delta.removals.length&&!delta.shadow.length&&!delta.anomalies.length&&!delta.cpmChanged,'Manual change outside safe IV correction scope');
 need(!v.record.quarantine.includes(sha256(semantic(db))),'Quarantined manual candidate requires separate recovery review');
 const rankChecks=verifyRanks(old,db),raw=obj(db),meta={...v.metadata,databaseBlob:gitBlob(raw),version:db.version};
 const sourceProof={mode:'reviewed-manual-intake',checkedAt:intake.checkedAt,support};
 const proposal=manualProposal({database:'iv',beforeRaw:v.raw,afterRaw:raw,before:ivValues(old),after:ivValues(db),sourceProof,reason,preparedAt,now});
 intake.assertCurrent();
 return {v,raw,db,old,meta,rankChecks,proposal,now,support};
}
export function previewManualIV(args){return manualIVReview({...args,clock:args.clock??Date.now}).proposal;}
export function prepareManualIV({files,key,expectedReceipt,ids,intake,artifacts,reason,preparedAt,approvalBytes,trustedApprovalSha256,clock=Date.now,isolated=false}){
 const r=manualIVReview({files,key,expectedReceipt,ids,intake,artifacts,reason,preparedAt,clock,isolated}),{v,raw,db,old,meta,rankChecks,now}=r;
 const proof=approveManual(r.proposal,approvalBytes,trustedApprovalSha256);
 const last=v.manifest.contentHistory.at(-1),source=v.manifest.availabilityHistory[last.availabilityRevision-1].source;
 const e=event(v.availabilityRevision+1,meta,v.metadata,source,proof.approvalSha256,sha256(canonicalManual(proof.approval.sourceProof)),now,'content');
 const report=contentReport(old,db),c=contentEntry(raw,'content',e.record.revision,report,rankChecks,null,null,null,'manual',proof);
 const fence=n=>{try{intake.assertCurrent();for(const x of r.support.flatMap(x=>x.observations))if(!Buffer.isBuffer(artifacts.get(x.artifactSha256))||sha256(artifacts.get(x.artifactSha256))!==x.artifactSha256)return false;return n>=preparedAt&&n-preparedAt<=15*60*1000&&sha256(approvalBytes)===trustedApprovalSha256;}catch{return false;}};
 const next=compose(raw,nextManifest(v.manifest,c,e),{...files,[e.record.file]:e.raw},key,now,v.receipt,fence);
 return {status:'review-only',origin:'manual',files:next,revision:db.version,availabilityRevision:e.record.revision,report,changes:e.record.changes,rankChecks};
}
function rocketBinding(rocket){return sha256(obj(rocket));}
function recoveryReview({files,key,expectedReceipt,revision,readRocket,clock,isolated}){
 const now=clock(),v=currentReview({files,key,expectedReceipt,clock,isolated});
 need(typeof readRocket==='function','Current trusted Rocket reader required');const rocket=readRocket();
 const old=JSON.parse(v.raw),target=recoveryTarget(files,revision,{database:old,manifest:v.manifest},rocket);
 const raw=obj(target.database);need(semantic(old)!==semantic(target.database),'Semantic recovery is unchanged');retainLocks(v.manualLocks,ivValues(target.database));
 const targetIds=rows(target.database),retained=v.metadata.entries.filter(r=>targetIds.has(r.id));
 for(const r of retained)need(formFingerprint(Buffer.from(raw),r.id)===r.dataHash,'Recovery changes reviewed form data; fresh review required');
 // An explicit semantic rollback may remove an Announced form; never
 // silently drop an Available or reintroduce a previously removed identity.
 const meta={...v.metadata,databaseBlob:gitBlob(raw),version:target.database.version,entries:retained};
 for(const h of v.manifest.availabilityHistory){const historical=JSON.parse(files[h.file]);for(const r of historical.entries)if(targetIds.has(r.id))need(retained.some(x=>x.id===r.id),'Recovery reintroduces unreviewed tracked identity');}
 const delta=changes(v.metadata,meta,'recovery'),report={...target.preview,currentReceipt:v.receipt,metadataSha256:sha256(obj(meta)),availabilityChanges:delta,rocketBinding:rocketBinding(rocket)};
 const approval={revision,historicalHash:target.preview.approval.historicalHash,previewHash:sha256(obj(report))};
 return {v,raw,meta,report,approval,now,rocketSnapshot:rocketBinding(rocket),rankChecks:target.preview.rankChecks};
}
export function previewSemanticRecovery(args){const r=recoveryReview({...args,clock:args.clock??Date.now});return {...r.report,approval:r.approval};}
export function prepareSemanticRecovery({files,key,expectedReceipt,revision,readRocket,approval,clock=Date.now,isolated=false}){
 const r=recoveryReview({files,key,expectedReceipt,revision,readRocket,clock,isolated});
 need(same(approval,r.approval),'Semantic recovery approval missing or stale');
 const {v,raw,meta,now}=r,db=JSON.parse(raw),old=JSON.parse(v.raw),targetContent=v.manifest.contentHistory.find(c=>c.version===revision),historicalSource=v.manifest.availabilityHistory[targetContent.availabilityRevision-1].source;
 const e=event(v.availabilityRevision+1,meta,v.metadata,historicalSource,approval.previewHash,r.report.rocket.sha256,now,'recovery');
 const proof={approval,preview:r.report,rocket:r.report.rocket},report=contentReport(old,db),c=contentEntry(raw,'recovery',e.record.revision,report,r.rankChecks,revision,proof,sha256(semantic(old)));
 const next=compose(raw,nextManifest(v.manifest,c,e),{...files,[e.record.file]:e.raw},key,now,v.receipt,()=>rocketBinding(readRocket())===r.rocketSnapshot);
 return {status:'review-only',files:next,revision:db.version,availabilityRevision:e.record.revision,report,changes:e.record.changes,recoveredFrom:revision};
}
// Recovery of corruption, NOT rollback to an older semantic revision.
export function previewExactRecovery({backup,key,expectedReceipt,now=Date.now()}){
 need(hex(expectedReceipt),'Trusted current recovery receipt required');
 const v=verifyPausedPackage(backup,key,{expectedReceipt,now});
 return {status:'review-only',revision:v.manifest.version,availabilityRevision:v.availabilityRevision,receipt:v.receipt,files:{...backup},productionWrite:false};
}
