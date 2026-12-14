// Shared Rocket manifest/payload contract: browser and server, no I/O.
import {validateNormalized} from './core.mjs';
import {validateRocketCatalog} from './catalog.mjs';
const fail=m=>{throw Error(m)};
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const pos=x=>Number.isSafeInteger(x)&&x>0;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
const pathFor=(v,h)=>'revisions/'+v+'-'+h+'.json';
export function validateManifest(manifest,iv){
 if(!exact(manifest,['schema','version','file','sha256','size','minIvSchema','minIvVersion','source','reviewedChanges','recoveredFrom'])||
 ![1,2].includes(manifest.schema)||!pos(manifest.version)||!hex(manifest.sha256)||manifest.file!==pathFor(manifest.version,manifest.sha256)||
 !pos(manifest.size)||manifest.size>2_000_000||manifest.minIvSchema!==1||!pos(manifest.minIvVersion)||
 (manifest.schema===1&&(iv?.schema!==manifest.minIvSchema||iv.version<manifest.minIvVersion))||
 !Number.isSafeInteger(manifest.reviewedChanges)||manifest.reviewedChanges<0||manifest.reviewedChanges>3||
 !(manifest.recoveredFrom===null||pos(manifest.recoveredFrom)&&manifest.recoveredFrom<manifest.version))fail('Invalid manifest');
 const s=manifest.source;
 if(!exact(s,['snapshotHash','changedAt','approvedAt','checkedAt','verifiedAt','runId','jobId'])||!hex(s.snapshotHash)||!iso(s.changedAt)||!iso(s.approvedAt)||
 Date.parse(s.changedAt)>Date.parse(s.approvedAt))fail('Invalid source provenance');
 if(manifest.recoveredFrom===null){
  if(!iso(s.checkedAt)||!iso(s.verifiedAt)||!pos(s.runId)||!pos(s.jobId)||
  Date.parse(s.verifiedAt)<Date.parse(s.changedAt)||Date.parse(s.verifiedAt)>Date.parse(s.checkedAt)||
  Date.parse(s.checkedAt)-Date.parse(s.verifiedAt)>7*86400000||
  Date.parse(s.approvedAt)>Date.parse(s.checkedAt)+86400000)fail('Invalid verification evidence');
 }else if([s.checkedAt,s.verifiedAt,s.runId,s.jobId].some(v=>v!==null))fail('Recovered snapshot must not claim fresh source');
 return manifest;
}
export function validatePayload(manifest,payload,iv){
 const p=JSON.parse(payload);
 if(!exact(p,manifest.schema===2?['schema','version','fictional','data','catalog']:['schema','version','fictional','data'])||p.schema!==manifest.schema||p.version!==manifest.version||p.fictional!==false)fail('Invalid payload envelope');
 if(manifest.schema===2)validateRocketCatalog(p.catalog,p.data,manifest.minIvVersion);
 else validateNormalized(p.data,iv);
 return p;
}
