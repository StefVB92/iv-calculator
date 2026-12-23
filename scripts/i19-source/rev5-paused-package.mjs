// I19 D9.1 isolated schema-2 storage draft. Never activates the legacy
// updater, writes a production ref or grants source/release authorization.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {LEGACY,MANIFEST,STATE,STATUS,sha256,gitBlob,validateStrict} from '../iv-maintenance/core.mjs';
import {PIN,reconcile} from './rev5-reconciliation.mjs';
import {previewAvailability,validateAvailabilityMetadata} from './announced-availability.mjs';
import {reviewIntegratedIV} from './integrated-iv-preparation.mjs';

export const AVAILABILITY='availability.json';
export const MODE='isolated-rev5-paused';
const aad=Buffer.from('iv-calculator/i19/isolated-rev5-paused/v2');
const need=(v,m)=>{if(!v)throw Error(m)};
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const keys=(o,k)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k;
const obj=o=>JSON.stringify(o);
const same=(a,b)=>obj(a)===obj(b);
const time=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s?Date.parse(s):NaN;
const current=(n)=>Number.isFinite(n)&&n>=0;
const keyOK=k=>need(Buffer.isBuffer(k)&&k.length===32,'Invalid isolated state key');
const historical=(n,h)=>`availability-revisions/${n}-${h}.json`;
const legacyFile=h=>`revisions/5-${h}.json`;
const parsed=(s,max=256000)=>{need(typeof s==='string'&&Buffer.byteLength(s)>0&&Buffer.byteLength(s)<=max,'Invalid package bytes');const o=JSON.parse(s);need(obj(o)===s,'Noncanonical package JSON');return o;};
const receiptFor=files=>sha256(obj(Object.keys(files).sort().map(p=>[p,sha256(files[p])])));
const pinnedSource={commit:PIN.newSource,gameMasterBlob:PIN.newGM,cpmsBlob:PIN.newCPM};
const sourceShape=s=>keys(s,'commit,cpmsBlob,gameMasterBlob')&&oid(s.commit)&&oid(s.cpmsBlob)&&oid(s.gameMasterBlob);
const substantive=({reviewedAt,...record})=>record;
function changes(previous,next){
 const a=new Map((previous?.entries??[]).map(r=>[r.id,r]));
 const b=new Map(next.entries.map(r=>[r.id,r]));
 if(previous)need(a.size===b.size&&[...a.keys()].every(id=>b.has(id)),'Tracked availability identity changed');
 const delta=[];
 for(const r of next.entries){const p=a.get(r.id);if(p){need(p.status!=='available'||r.status==='available','Available cannot regress');need(time(r.reviewedAt)>=time(p.reviewedAt),'Availability review regressed');}
  const before=p?substantive(p):null,after=substantive(r);
  if(!same(before,after))delta.push({id:r.id,before,after});
 }
 return delta;
}
function encrypted(s,key){keyOK(key);const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(aad);const data=Buffer.concat([c.update(obj(s)),c.final()]);return obj({schema:2,iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:data.toString('base64')});}
function decrypt(raw,key){keyOK(key);const e=parsed(raw);need(keys(e,'data,iv,schema,tag')&&e.schema===2&&[e.iv,e.tag,e.data].every(x=>typeof x==='string'),'Invalid isolated state envelope');const iv=Buffer.from(e.iv,'base64'),tag=Buffer.from(e.tag,'base64'),data=Buffer.from(e.data,'base64');need(iv.length===12&&tag.length===16&&data.length>0&&[iv,tag,data].every((x,i)=>x.toString('base64')===[e.iv,e.tag,e.data][i]),'Invalid state authentication bytes');const d=createDecipheriv('aes-256-gcm',key,iv);d.setAAD(aad);d.setAuthTag(tag);return parsed(Buffer.concat([d.update(data),d.final()]).toString('utf8'));}
function verifyBootstrap(m,meta){
 need(meta.entries.length===1&&meta.entries[0].id==='mega:froslass_mega'&&meta.entries[0].status==='announced'&&meta.entries[0].announcement===PIN.officialAnnouncement&&meta.entries[0].scheduledAt==='2027-01-09T13:00:00.000Z','Inherited Rev5 announcement mismatch');
 need(keys(m.provenance,'legacyBlob,legacyCommit,mode,previousLegacyBlob,reviewProof')&&m.provenance.mode===MODE&&m.provenance.legacyBlob===PIN.newDBBlob&&m.provenance.previousLegacyBlob===PIN.oldDBBlob&&m.provenance.legacyCommit===PIN.newDB&&['historical-pins','authenticated-git-review'].includes(m.provenance.reviewProof),'Invalid Rev5 migration provenance');
}
function stateFor(m,manifestRaw){
 const last=m.availabilityHistory.at(-1);
 return {schema:2,mode:MODE,enabled:false,stopped:false,revision:5,hash:m.sha256,availabilityRevision:last.revision,availabilityHash:last.sha256,manifestHash:sha256(manifestRaw),genuineChanges:0,notices:m.availabilityHistory.slice(1).map(e=>({id:'availability:'+e.revision,kind:'review',ack:false})),quarantine:[],daily:null,manual:{failures:0,episode:null}};
}
const statusFor=s=>obj({schema:2,database:'iv',revision:5,availabilityRevision:s.availabilityRevision,notices:s.notices});
export function verifyPausedPackage(files,key,{now=Date.now(),expectedReceipt=null}={}){
 need(current(now)&&files&&typeof files==='object'&&!Array.isArray(files),'Invalid verification input');
 const raw=files[LEGACY];need(typeof raw==='string'&&gitBlob(raw)===PIN.newDBBlob,'Exact Rev5 legacy bytes required');
 need(validateStrict(JSON.parse(raw)).version===5,'Invalid database revision');
 const m=parsed(files[MANIFEST],2000000);
 need(keys(m,'availabilityHistory,file,kind,mode,provenance,publishedAt,recoveredFrom,schema,sha256,version')&&m.schema===2&&m.mode===MODE&&m.version===5&&m.kind==='migration'&&m.publishedAt===null&&m.recoveredFrom===null&&m.sha256===sha256(raw)&&m.file===legacyFile(m.sha256)&&files[m.file]===raw,'Invalid migration manifest or immutable legacy copy');
 const s=decrypt(files[STATE],key);
 need(same(s,stateFor(m,files[MANIFEST])),'State/manifest mismatch or package not paused');
 need(files[STATUS]===statusFor(s),'Status/state mismatch');
 need(Array.isArray(m.availabilityHistory)&&m.availabilityHistory.length>0&&m.availabilityHistory.length<=1000,'Invalid availability history');
 const expected=new Set([LEGACY,MANIFEST,STATE,STATUS,AVAILABILITY,m.file]);
 let previous=null,lastRaw=null,lastAt=-Infinity;
 for(let i=0;i<m.availabilityHistory.length;i++){
  const h=m.availabilityHistory[i];
  need(keys(h,'changes,evidenceSha256,file,recordedAt,reviewSha256,revision,sha256,source')&&h.revision===i+1&&hex(h.sha256)&&h.file===historical(h.revision,h.sha256)&&hex(h.reviewSha256)&&sourceShape(h.source)&&time(h.recordedAt)<=now&&time(h.recordedAt)>=lastAt,'Invalid immutable availability history');
  need(i>0?hex(h.evidenceSha256):((m.provenance.reviewProof==='historical-pins'&&h.evidenceSha256===null)||(m.provenance.reviewProof==='authenticated-git-review'&&hex(h.evidenceSha256))),'Missing review evidence binding');
  const data=files[h.file];need(typeof data==='string'&&sha256(data)===h.sha256,'Immutable metadata bytes mismatch');
  parsed(data);const meta=validateAvailabilityMetadata(Buffer.from(data),Buffer.from(raw),time(h.recordedAt));
  if(i===0){verifyBootstrap(m,meta);need(same(h.source,pinnedSource),'Migration source pin mismatch');}
  const delta=changes(previous,meta);need(delta.length>0&&same(delta,h.changes),'Invalid availability change report');
  previous=meta;lastRaw=data;lastAt=time(h.recordedAt);expected.add(h.file);
 }
 need(files[AVAILABILITY]===lastRaw,'Current metadata/immutable history mismatch');
 need(Object.keys(files).length===expected.size&&Object.keys(files).every(p=>expected.has(p)),'Unexpected or missing package files');
 const receipt=receiptFor(files);
 if(expectedReceipt!==null)need(hex(expectedReceipt)&&receipt===expectedReceipt,'Trusted package receipt mismatch');
 return {manifest:m,record:s,metadata:previous,raw,metadataRaw:lastRaw,receipt,availabilityRevision:s.availabilityRevision};
}
const prepared=new WeakMap();
function mark(files,key,now,previousReceipt=null){const v=verifyPausedPackage(files,key,{now});prepared.set(files,{receipt:v.receipt,previousReceipt});return files;}
export function checkPreparedFiles(files,key,now,previousReceipt=null){const p=prepared.get(files),v=verifyPausedPackage(files,key,{now});need(p&&p.receipt===v.receipt&&p.previousReceipt===previousReceipt,'Unverified or stale package plan');return v;}
function compose(raw,m,files,key,now,previousReceipt=null){
 const manifestRaw=obj(m),s=stateFor(m,manifestRaw),last=m.availabilityHistory.at(-1);
 return mark({...files,[LEGACY]:raw,[m.file]:raw,[MANIFEST]:manifestRaw,[STATE]:encrypted(s,key),[STATUS]:statusFor(s),[AVAILABILITY]:files[last.file]},key,now,previousReceipt);
}
function event(revision,meta,previous,source,reviewSha256,evidenceSha256,now){
 const raw=obj(meta),hash=sha256(raw);
 return {raw,record:{revision,file:historical(revision,hash),sha256:hash,source,reviewSha256,evidenceSha256,recordedAt:new Date(now).toISOString(),changes:changes(previous,meta)}};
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
 let proof='historical-pins',evidenceHash=null;
 if(snapshot!==null){
  const integrated=reviewIntegratedIV({priorRaw:old,legacyRev5Raw:live,snapshot,registryBytes,trustedSha256,evidenceBytes,trustedEvidenceSha256,clock});
  need(integrated.migrationReview?.preserveExactBytes&&integrated.candidateRaw.equals(live)&&same(integrated.availability.metadata,preview.metadata),'Integrated migration review mismatch');
  proof='authenticated-git-review';evidenceHash=trustedEvidenceSha256;
 }else need(evidenceBytes===null&&trustedEvidenceSha256===null,'Incomplete exact Git source review');
 const raw=live.toString('utf8'),first=event(1,preview.metadata,null,pinnedSource,trustedSha256,evidenceHash,now),hash=sha256(raw);
 const m={schema:2,mode:MODE,version:5,file:legacyFile(hash),sha256:hash,kind:'migration',publishedAt:null,recoveredFrom:null,
  provenance:{mode:MODE,legacyBlob:PIN.newDBBlob,legacyCommit:PIN.newDB,previousLegacyBlob:PIN.oldDBBlob,reviewProof:proof},availabilityHistory:[first.record]};
 return compose(raw,m,{[first.record.file]:first.raw},key,now);
}
// Metadata-only review on the *verified current package*, never a supplied
// replacement baseline. The existing independent actual-release gate is
// used, so neither a scheduled date nor a source flag can promote a form.
export function prepareMetadataUpdate({files,key,expectedReceipt,reviewArgs,clock=Date.now,isolated=false}){
 need(isolated===true&&hex(expectedReceipt),'Trusted current receipt and isolated mode required');
 const now=clock(),v=verifyPausedPackage(files,key,{now,expectedReceipt});
 const r=reviewIntegratedIV({...reviewArgs,priorRaw:Buffer.from(v.raw),legacyRev5Raw:null,priorSidecarBytes:Buffer.from(v.metadataRaw),trustedPriorSha256:v.manifest.availabilityHistory.at(-1).sha256,clock});
 need(r.contentChanged===false&&r.candidateRaw.equals(Buffer.from(v.raw)),'Not a metadata-only review');
 const delta=changes(v.metadata,r.availability.metadata);
 if(!delta.length)return {status:'unchanged',files:null,availabilityRevision:v.availabilityRevision,changes:[]};
 const e=event(v.availabilityRevision+1,r.availability.metadata,v.metadata,r.source,reviewArgs.trustedSha256,reviewArgs.trustedEvidenceSha256,now);
 const m={...v.manifest,availabilityHistory:[...v.manifest.availabilityHistory,e.record]};
 const next=compose(v.raw,m,{...files,[e.record.file]:e.raw},key,now,v.receipt);
 return {status:'review-only',files:next,availabilityRevision:e.record.revision,changes:delta};
}
// Recovery of corruption, NOT rollback to an older semantic revision. An
// externally trusted exact-current receipt is mandatory; an intact but
// older package is rejected. No refs or writes here.
export function previewExactRecovery({backup,key,expectedReceipt,now=Date.now()}){
 need(hex(expectedReceipt),'Trusted current recovery receipt required');
 const v=verifyPausedPackage(backup,key,{expectedReceipt,now});
 return {status:'review-only',revision:5,availabilityRevision:v.availabilityRevision,receipt:v.receipt,files:{...backup},productionWrite:false};
}
