// D9.1 isolated trust boundary. No default live sources, network or writer.
import {createHash} from 'node:crypto';
export const sha256=b=>createHash('sha256').update(b).digest('hex');
export const MAX_AGE=15*60*1000;
const fail=(ok,message)=>{if(!ok)throw Error(message)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=1000;
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys.split(',').sort().join(',');
const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x?Date.parse(x):NaN;
const fresh=(t,n)=>Number.isFinite(t)&&Number.isFinite(n)&&t<=n&&n-t<=MAX_AGE;
export const canonical=x=>JSON.stringify(x===null||typeof x!=='object'?x:Array.isArray(x)?x.map(y=>JSON.parse(canonical(y))):Object.fromEntries(Object.keys(x).sort().map(k=>[k,JSON.parse(canonical(x[k]))])));
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==='https:'&&u.href===x&&!u.username&&!u.password&&!u.port&&!u.hash&&u.pathname!=='/'&&!u.search}catch{return false}};
const authenticated=new WeakSet();
export const isReviewedIntake=x=>authenticated.has(x);
const hosts={
 'pvpoke':new Set(['github.com','raw.githubusercontent.com']),
 'pokemon-go':new Set(['pokemongo.com','www.pokemongo.com','pokemongolive.com','www.pokemongolive.com','niantic.helpshift.com','scopelyexplore.helpshift.com']),
 'leekduck':new Set(['leekduck.com']), 'serebii':new Set(['serebii.net','www.serebii.net']),
 'bulbapedia':new Set(['bulbapedia.bulbagarden.net']), 'gohub':new Set(['pokemongohub.net'])
};
const types=new Set(['iv-primary','iv-release','iv-cpm','xp']);
const rightsOK=s=>s.rights==='reviewed'&&s.thirdPartyCleared===true&&s.attribution.length>0&&s.scopes.length===4&&['retrieve','redistribute','offline','history'].every(x=>s.scopes.includes(x));
function parse(bytes,digest,max){
 fail(Buffer.isBuffer(bytes)&&bytes.length<=max&&hex(digest)&&sha256(bytes)===digest,'Untrusted intake bytes');
 const x=JSON.parse(bytes.toString('utf8'));
 fail(Buffer.from(canonical(x)).equals(bytes),'Noncanonical or ambiguous reviewed JSON');
 return x;
}
const current=(readTrust,expected)=>{
 const t=readTrust();
 fail(exact(t,'registrySha256,evidenceSha256,epoch')&&canonical(t)===canonical(expected),'Trust changed or revoked');
};
// Trust digests/epoch are supplied by an operator-controlled reader, never upstream.
// Real registry cannot be enabled through this isolated API; future D9.2 must
// establish authenticated current-state read and protect the anti-rollback floor.
export function openIntake({registryBytes,evidenceBytes,readTrust,minimumEpoch,clock=Date.now}){
 fail(typeof readTrust==='function'&&Number.isSafeInteger(minimumEpoch)&&minimumEpoch>=1,'Trusted registry reader and floor required');
 const trust=structuredClone(readTrust());
 fail(exact(trust,'registrySha256,evidenceSha256,epoch')&&Number.isSafeInteger(trust.epoch)&&trust.epoch>=minimumEpoch,'Invalid or rolled-back trust epoch');
 const reg=parse(registryBytes,trust.registrySha256,256000),doc=parse(evidenceBytes,trust.evidenceSha256,2000000);
 const now=clock();
 fail(exact(reg,'schema,mode,epoch,reviewedAt,expiresAt,sources')&&reg.schema===1&&reg.mode==='synthetic'&&reg.epoch===trust.epoch&&stamp(reg.reviewedAt)<=now&&now<stamp(reg.expiresAt)&&Array.isArray(reg.sources),'Only current isolated synthetic registry accepted');
 fail(exact(doc,'schema,mode,epoch,checkedAt,observations')&&doc.schema===1&&doc.mode==='synthetic'&&doc.epoch===trust.epoch&&fresh(stamp(doc.checkedAt),now)&&Array.isArray(doc.observations),'Invalid or stale observations');
 const sources=new Map();
 for(const s of reg.sources){
  fail(exact(s,'id,organization,lineage,role,enabled,rights,thirdPartyCleared,attribution,scopes,urls,reviewedAt,expiresAt')&&text(s.id)&&text(s.organization)&&text(s.lineage)&&types.has(s.role)&&typeof s.enabled==='boolean'&&['reviewed','pending','revoked'].includes(s.rights)&&typeof s.thirdPartyCleared==='boolean'&&typeof s.attribution==='string'&&Array.isArray(s.scopes)&&Array.isArray(s.urls)&&s.urls.length>0&&s.urls.every(u=>safeUrl(u)&&hosts[s.organization]?.has(new URL(u).hostname))&&new Set(s.urls).size===s.urls.length&&stamp(s.reviewedAt)<=now&&now<stamp(s.expiresAt)&&!sources.has(s.id),'Malformed or duplicate source');
  fail(!s.enabled||rightsOK(s),'Enabled source lacks rights or attribution');
  sources.set(s.id,s);
 }
 const observed=new Set();
 for(const o of doc.observations){
  fail(exact(o,'sourceId,url,subject,conditions,value,artifactSha256,observedAt,effectiveAt,reviewedAt')&&text(o.subject)&&safeUrl(o.url)&&hex(o.artifactSha256)&&stamp(o.effectiveAt)<=stamp(o.observedAt)&&stamp(o.observedAt)<=stamp(o.reviewedAt)&&stamp(o.reviewedAt)<=stamp(doc.checkedAt)&&o.conditions!==null&&typeof o.conditions==='object'&&!Array.isArray(o.conditions),'Malformed observation/time or future effective date');
  const s=sources.get(o.sourceId);
  fail(s&&s.urls.includes(o.url),'Unknown source or unregistered exact URL');
  const k=canonical([o.sourceId,o.subject,o.conditions,o.value]);fail(!observed.has(k),'Duplicate observation');observed.add(k);
 }
 function assertCurrent(){
  const n=clock();current(readTrust,trust);
  fail(stamp(reg.reviewedAt)<=n&&n<stamp(reg.expiresAt)&&fresh(stamp(doc.checkedAt),n),'Expired registry/observations');
  for(const s of sources.values())fail(stamp(s.reviewedAt)<=n&&n<stamp(s.expiresAt),'Expired source review');
 }
 function allObservations(role){
  assertCurrent();
  return doc.observations.filter(o=>sources.get(o.sourceId).role===role).map(o=>{
   const s=sources.get(o.sourceId);
   return {...structuredClone(o),organization:s.organization,lineage:s.lineage,eligible:s.enabled&&rightsOK(s),attribution:s.attribution};
  });
 }
 function observations(role,subject,conditions){return allObservations(role).filter(o=>o.subject===subject&&canonical(o.conditions)===canonical(conditions));}
 // Exact byte receipts are required before reviewed source statements can
 // be used. The digest is independently pinned in the observations.
 function bindArtifact(o,bytes){
  assertCurrent();
  fail(Buffer.isBuffer(bytes)&&sha256(bytes)===o.artifactSha256,'Source artifact mismatch');
  return true;
 }
 function decide(role,subject,conditions,{officialOrganization,excludeLineage,artifacts}={}){
  const relevant=observations(role,subject,conditions);
  if(!relevant.length)return {status:'missing'};
  // Check conflicting applicable facts even if the rights review is pending.
  for(const o of relevant)bindArtifact(o,artifacts?.get(o.artifactSha256));
  if(new Set(relevant.map(o=>canonical(o.value))).size!==1)return {status:'blocked',reason:'conflicting applicable evidence'};
  const eligible=relevant.filter(o=>o.eligible&&o.lineage!==excludeLineage);
  let support=officialOrganization?eligible.filter(o=>o.organization===officialOrganization).slice(0,1):[];
  if(!support.length){
   // Neither different URL nor different domain proves independent provenance.
   // The reviewed origin lineage and organization must BOTH differ.
   outer:for(const a of eligible)for(const b of eligible)if(a.organization!==b.organization&&a.lineage!==b.lineage){support=[a,b];break outer}
  }
  return support.length?{status:'verified',value:structuredClone(support[0].value),support}:{status:'blocked',reason:'insufficient independent rights-reviewed evidence'};
 }
 assertCurrent();
 const intake=Object.freeze({assertCurrent,observations,allObservations,bindArtifact,decide,checkedAt:doc.checkedAt,mode:'synthetic'}); authenticated.add(intake);return intake;
}
