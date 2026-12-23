// Isolated evidence adapter. Trusted digest must come from operator-controlled
// configuration, never the source being reviewed. No network or production activation.
import {sha256} from './core.mjs';
import {verifyPinnedSnapshot} from './pinned-source.mjs';
import {runGuardedIVCycle} from './publication-gate.mjs';
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const keys=(o,k)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k;
const require=(v,m)=>{if(!v)throw Error(m)};
const stamp=s=>{
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s))return NaN;
 const t=Date.parse(s);return Number.isFinite(t)&&new Date(t).toISOString()===s?t:NaN;
};
const official=new Set(['pokemongo.com','www.pokemongo.com','pokemongolive.com','www.pokemongolive.com']);
function url(s,hosts){
 try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&hosts.has(u.hostname)&&u.pathname!=='/'}catch{return false}
}
const binding=r=>[r.commit,r.gameMasterBlob,r.cpmsBlob].join(':');
const matches=(r,s)=>r.commit===s.commit&&r.gameMasterBlob===s.gameMasterBlob&&r.cpmsBlob===s.cpmsBlob;
export function reviewedPolicy(bytes,{trustedSha256,clock=Date.now}={}){
 require(Buffer.isBuffer(bytes)&&bytes.length<=256000&&hex(trustedSha256)&&sha256(bytes)===trustedSha256,'Untrusted evidence registry');
 const doc=JSON.parse(bytes.toString('utf8')), now=clock();
 require(keys(doc,'cpms,primary,releases,schema')&&doc.schema===1&&Number.isFinite(now),'Invalid evidence registry');
 const p=doc.primary;
 require(keys(p,'repository,reviewedAt,rights')&&p.repository==='https://github.com/pvpoke/pvpoke.git'&&p.rights==='reviewed'&&stamp(p.reviewedAt)<=now,'Source rights review missing');
 require(Array.isArray(doc.releases)&&Array.isArray(doc.cpms),'Invalid evidence lists');
 const release=new Map(),cpms=new Map();
 for(const r of doc.releases){
  require(keys(r,'commit,cpmsBlob,effectiveAt,gameMasterBlob,id,region,reviewedAt,source,status')&&oid(r.commit)&&oid(r.gameMasterBlob)&&oid(r.cpmsBlob)&&typeof r.id==='string'&&/^(form|shadow|mega):[a-z0-9_]+$/.test(r.id)&&url(r.source,official)&&typeof r.region==='string'&&r.region.trim()===r.region&&r.region.length>0&&r.region.length<=100&&['released','announced','cancelled','conflict'].includes(r.status)&&Number.isFinite(stamp(r.effectiveAt))&&Number.isFinite(stamp(r.reviewedAt)),'Invalid release evidence');
  const k=binding(r)+':'+r.id;require(!release.has(k),'Duplicate release evidence');release.set(k,r);
 }
 for(const r of doc.cpms){
  // Deliberately restricted to a separately reviewed official source. Expand
  // source allowlist only after approval and independent verification.
  require(keys(r,'commit,cpmsBlob,gameMasterBlob,reviewedAt,source,valuesHash')&&oid(r.commit)&&oid(r.gameMasterBlob)&&oid(r.cpmsBlob)&&hex(r.valuesHash)&&url(r.source,official)&&Number.isFinite(stamp(r.reviewedAt)),'Invalid independent CPM evidence');
  const k=binding(r);require(!cpms.has(k),'Duplicate CPM evidence');cpms.set(k,r);
 }
 const safeTime=()=>{const t=clock();return Number.isFinite(t)?t:NaN};
 return Object.freeze({
  sourceRightsVerified:true,
  verifyPinnedSnapshot,
  verifyRelease(id,s,scope=null){
   if(!verifyPinnedSnapshot(s))return false;
   const r=release.get(binding(s)+':'+id), t=safeTime();
   return !!r&&matches(r,s)&&r.status==='released'&&stamp(r.effectiveAt)<=stamp(r.reviewedAt)&&stamp(r.reviewedAt)<=t&&(scope===null||(r.region===scope.region&&r.source===scope.source&&r.effectiveAt===scope.effectiveAt));
  },
  verifyCpm(s,values){
   if(!verifyPinnedSnapshot(s))return false;
   const r=cpms.get(binding(s));
   return !!r&&matches(r,s)&&Array.isArray(values)&&values.length===99&&r.valuesHash===sha256(JSON.stringify(values))&&stamp(r.reviewedAt)<=safeTime();
  }
 });
}
export function runReviewedIVCycle(args,{registryBytes,trustedSha256,readSnapshot}){
 // Ignore any caller-supplied policy; only reviewed evidence may satisfy hooks.
 const policy=reviewedPolicy(registryBytes,{trustedSha256,clock:args.clock??Date.now});
 return runGuardedIVCycle({...args,policy},{readSnapshot});
}
