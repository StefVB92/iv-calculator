// D9.1 review-only availability projection. No production transport, source
// admission, activation, packaging or authority to publish. Legacy bytes stay intact.
import {diff,gitBlob,sha256,validateStrict} from '../iv-maintenance/core.mjs';
import {PIN} from './rev5-reconciliation.mjs';

import {historicalAdditions} from '../i21-data/evolution-projection.mjs';
import {validateEvolutionIntelligence} from '../i21-data/contract.mjs';
const need=(v,m)=>{if(!v)throw Error(m)};
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const idOK=s=>typeof s==='string'&&/^(form|mega):[a-z0-9_]+$/.test(s);
const keys=(o,k)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k;
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const fingerprint=x=>sha256(JSON.stringify(canonical(x)));
const stamp=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s?Date.parse(s):NaN;
const hosts=new Set(['pokemongo.com','www.pokemongo.com','pokemongolive.com','www.pokemongolive.com']);
function official(s){try{const u=new URL(s);return u.protocol==='https:'&&hosts.has(u.hostname)&&!u.port&&!u.username&&!u.password&&!u.hash&&u.pathname!=='/'}catch{return false}}
function parse(raw,max){need(Buffer.isBuffer(raw)&&raw.length>0&&raw.length<=max,'Invalid byte input');return JSON.parse(raw.toString('utf8'));}
function trusted(raw,digest){need(hash(digest)&&Buffer.isBuffer(raw)&&sha256(raw)===digest,'Untrusted review input');return parse(raw,256000);}
function rows(db){return new Map([...db.data.groups.flatMap(g=>g.forms.map(f=>['form:'+f.id,{...f,dex:g.dex}])),...db.megaForms.map(f=>['mega:'+f.id,f])]);}
function checkRecord(r,records,dbRows,now){
 need(keys(r,'actualRelease,announcement,conditions,dataHash,id,reviewedAt,scheduledAt,status')&&idOK(r.id)&&dbRows.has(r.id)&&!records.has(r.id),'Unknown or duplicate reviewed identity');
 need(hash(r.dataHash)&&r.dataHash===fingerprint(dbRows.get(r.id)),'Reviewed data does not match exact form');
 need(official(r.announcement)&&typeof r.conditions==='string'&&r.conditions.trim()===r.conditions&&r.conditions.length>0&&r.conditions.length<=500&&Number.isFinite(stamp(r.scheduledAt))&&stamp(r.reviewedAt)<=now,'Incomplete announcement review');
 need(['announced','available','cancelled','conflict'].includes(r.status),'Invalid availability status');
 need(!['cancelled','conflict'].includes(r.status),'Cancellation or conflict requires review; keep previous database');
 if(r.status==='announced')need(r.actualRelease===null,'Announced is not actual release');
 else {
  const a=r.actualRelease;
  need(keys(a,'observedAt,source')&&official(a.source)&&a.source!==r.announcement&&stamp(a.observedAt)>=stamp(r.scheduledAt)&&stamp(a.observedAt)<=stamp(r.reviewedAt),'Separate actual-release review missing or out of order');
 }
 records.set(r.id,r);
}
// Verify an already persisted sidecar against exact DB bytes. Authenticity
// (digest/manifest/encrypted state, history and trusted head) is the caller's
// responsibility. This function checks shape, identity and evidence chronology.
export function validateAvailabilityMetadata(raw,dbRaw,now){
 need(Number.isFinite(now),'Invalid review clock');
 const db=validateStrict(parse(dbRaw,4000000)),m=parse(raw,256000);
 need(keys(m,'databaseBlob,entries,region,schema,version')&&m.schema===1&&m.databaseBlob===gitBlob(dbRaw)&&m.version===db.version&&m.region==='BE'&&Array.isArray(m.entries),'Availability metadata mismatch');
 const checked=new Map(),dbRows=rows(db);for(const r of m.entries)checkRecord(r,checked,dbRows,now);
 need([...checked.keys()].join(',')===[...checked.keys()].sort().join(','),'Noncanonical availability identity order');
 validateEvolutionIntelligence(db,m);
 return m;
}
export function formFingerprint(raw,id){const r=rows(validateStrict(parse(raw,4000000))).get(id);need(r,'Unknown database identity');return fingerprint(r);}
export function previewAvailability({priorRaw,candidateRaw,registryBytes,trustedSha256,priorSidecarBytes=null,trustedPriorSha256=null,now,currentSource=null}){
 need(Number.isFinite(now),'Invalid review clock');
 const old=validateStrict(parse(priorRaw,4000000)),next=validateStrict(parse(candidateRaw,4000000),old);
 const priorBlob=gitBlob(priorRaw),candidateBlob=gitBlob(candidateRaw),registry=trusted(registryBytes,trustedSha256);
 need(keys(registry,'candidateBlob,priorBlob,records,region,schema,source')&&registry.schema===1&&registry.priorBlob===priorBlob&&registry.candidateBlob===candidateBlob&&registry.region==='BE','Review baseline or region mismatch');
 // This is an exact-byte review binding, not proof of source rights or the
 // commit/tree relation. Existing pinned-source gate is still mandatory.
 const s=registry.source,p=next.data.source;
 need(keys(s,'commit,cpmsBlob,gameMasterBlob')&&oid(s.commit)&&oid(s.cpmsBlob)&&oid(s.gameMasterBlob),'Source binding mismatch');
 // On a content-unchanged projection the legacy DB retains historical source
 // provenance. Bind an explicitly supplied current snapshot independently;
 // the integration adapter authenticates its bytes and exact Git provenance.
 if(currentSource!==null)need(keys(currentSource,'commit,cpmsBlob,gameMasterBlob')&&s.commit===currentSource.commit&&s.cpmsBlob===currentSource.cpmsBlob&&s.gameMasterBlob===currentSource.gameMasterBlob,'Current review source mismatch');
 if(priorBlob!==candidateBlob||currentSource===null)need(s.cpmsBlob===p.cpmsBlob&&s.gameMasterBlob===p.gameMasterBlob&&(!p.commit||s.commit===p.commit),'Source binding mismatch');
 const d=diff(old,next);
 need(!d.removals.length&&!d.anomalies.length&&!d.shadow.length&&!d.cpmChanged,'Other changes require existing gates');
 need((priorBlob===candidateBlob&&old.version===next.version)||next.version===old.version+1,'Unexpected revision change');
 const previous=new Map(),oldRows=rows(old),newRows=rows(next);
 if(priorSidecarBytes===null){
  // The only allowed bootstrap is the exact reviewed historical Rev4->Rev5
  // delta. An unchanged Rev5 cannot become an untracked bootstrap.
  need(trustedPriorSha256===null&&priorBlob===PIN.oldDBBlob&&candidateBlob===PIN.newDBBlob&&s.commit===PIN.newSource,'Explicit inherited baseline review required');
 }else{
  const sidecar=trusted(priorSidecarBytes,trustedPriorSha256);
  need(keys(sidecar,'databaseBlob,entries,region,schema,version')&&sidecar.schema===1&&sidecar.databaseBlob===priorBlob&&sidecar.version===old.version&&sidecar.region===registry.region&&Array.isArray(sidecar.entries),'Prior availability metadata mismatch');
  for(const r of sidecar.entries)checkRecord(r,previous,oldRows,now);
 }
 need(Array.isArray(registry.records),'Invalid review list');
 const records=new Map();
 for(const r of registry.records)checkRecord(r,records,newRows,now);
 const historical=new Set(historicalAdditions(next));
 const required=new Set([...d.additions.filter(id=>!historical.has(id)),...previous.keys()]);
 need(records.size===required.size&&[...required].every(id=>records.has(id)),'Missing or unexpected inherited/addition review');
 for(const [id,p] of previous){const r=records.get(id);need(p.status!=='available'||r.status==='available','Available cannot silently regress');need(stamp(r.reviewedAt)>=stamp(p.reviewedAt),'Review timestamp regressed');}
 const entries=[...records.values()].sort((a,b)=>a.id.localeCompare(b.id));
 const sidecar={schema:1,databaseBlob:candidateBlob,version:next.version,region:registry.region,entries};
 validateEvolutionIntelligence(next,sidecar);
 const metadataBytes=Buffer.from(JSON.stringify(sidecar));
 return {status:'review-only',productionWrite:false,sourceAdmitted:false,migrationAuthorized:false,
  metadata:sidecar,metadataSha256:sha256(metadataBytes),
  changes:entries.filter(r=>!previous.has(r.id)||fingerprint(previous.get(r.id))!==fingerprint(r)).map(r=>({id:r.id,before:previous.get(r.id)?.status??'unreviewed',after:r.status})),
  legacyUnreviewed:newRows.size-records.size,
  // No date-based promotion of Announced. Even after scheduledAt the
  // separately reviewed actual-release record is mandatory.
  awaitingActualRelease:entries.filter(r=>r.status==='announced').map(r=>({id:r.id,scheduledAt:r.scheduledAt,reviewDue:now>=stamp(r.scheduledAt)})),
  metadataOnly:priorBlob===candidateBlob};
}
// Pinned factual review for Mega Froslass in Belgium. This supplies the
// reviewed availability record; migration requires explicit activation.
export function rev5ReviewedRegistry(priorRaw,candidateRaw){
 need(gitBlob(priorRaw)===PIN.oldDBBlob&&gitBlob(candidateRaw)===PIN.newDBBlob,'Pinned Rev4/Rev5 mismatch');
 return {schema:1,priorBlob:PIN.oldDBBlob,candidateBlob:PIN.newDBBlob,region:'BE',
  source:{commit:PIN.newSource,gameMasterBlob:PIN.newGM,cpmsBlob:PIN.newCPM},
  records:[{id:'mega:froslass_mega',status:'announced',dataHash:formFingerprint(candidateRaw,'mega:froslass_mega'),
   announcement:PIN.officialAnnouncement,scheduledAt:'2027-01-09T13:00:00.000Z',conditions:'Super Mega Raid Day; 14:00 local time in Belgium.',
   reviewedAt:'2026-12-23T08:00:00.000Z',actualRelease:null}]};
}
