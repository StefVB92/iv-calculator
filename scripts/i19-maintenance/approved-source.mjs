// Native IV source, within the reviewed PvPoke numeric scope. The existing
// package planner remains the authority for release, CPM and manual evidence.
// Nothing here fetches or writes until an eligible cycle explicitly calls it.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gitBlob,sha256,previewPreparedIV} from '../iv-maintenance/core.mjs';
import {pinnedSource} from '../iv-maintenance/pinned-source.mjs';
import {reviewedPolicy} from '../iv-maintenance/reviewed-evidence.mjs';
import {formFingerprint,validateAvailabilityMetadata} from '../i19-source/announced-availability.mjs';
import {PIN} from '../i19-source/rev5-reconciliation.mjs';
import {historicalAdditions} from '../i21-data/evolution-projection.mjs';
import {SourceUnavailable} from './run-cycle.mjs';
const repository='https://github.com/pvpoke/pvpoke.git';
const bytes=x=>Buffer.from(JSON.stringify(x));
const binding=s=>({commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob});
export function readIVSnapshot({clock=Date.now}={}){
 const dir=mkdtempSync(join(tmpdir(),'i19-pvpoke-'));
 const git=args=>execFileSync('git',args,{timeout:90000,maxBuffer:40_000_000,stdio:['ignore','pipe','pipe']}).toString().trim();
 try{
  try{git(['clone','--depth=1','--no-tags','--single-branch','--branch','master',repository,dir]);}
  catch{throw new SourceUnavailable('PvPoke unavailable');}
  const commit=git(['-C',dir,'rev-parse','HEAD']);
  if(git(['-C',dir,'rev-parse','HEAD:LICENSE'])!==PIN.license)throw Error('PvPoke license changed; review required');
  return pinnedSource(dir,commit,clock(),{evolution:true});
 }finally{rmSync(dir,{recursive:true,force:true});}
}
// Prior availability is already verified by the package reader. Carry its
// reviewed facts forward, never infer a release from the upstream flag/date.
// A new identity, Shadow change, removal or CPM change requires more evidence.
export function ivReviewArgs({database,metadata,snapshot,clock=Date.now}){
 if(!snapshot.rankings||!snapshot.license)throw Error('Missing pinned I21 sources');
 const priorRaw=Buffer.from(database),priorSidecarBytes=Buffer.from(metadata);
 const old=JSON.parse(priorRaw),prior=validateAvailabilityMetadata(priorSidecarBytes,priorRaw,clock());
 const source=binding(snapshot);
 const evidenceBytes=bytes({schema:1,primary:{repository,rights:'reviewed',reviewedAt:'2026-12-23T08:00:00.000Z'},releases:prior.entries.filter(r=>r.status==='available').map(r=>({...source,id:r.id,region:'BE',source:r.actualRelease.source,effectiveAt:r.actualRelease.observedAt,reviewedAt:r.reviewedAt,status:'released'})),cpms:[]});
 const trustedEvidenceSha256=sha256(evidenceBytes),policy=reviewedPolicy(evidenceBytes,{trustedSha256:trustedEvidenceSha256,clock});
 const projected=previewPreparedIV(old,snapshot,{...policy,now:clock()},prior.entries.filter(r=>r.status==='announced').map(r=>r.id),prior);
 const historical=new Set(historicalAdditions(projected.database));
 if(projected.delta.additions.some(id=>!historical.has(id))||projected.delta.shadow.length)throw Error('Independent release review required: '+[...projected.delta.additions,...projected.delta.shadow].sort().join(', '));
 const candidateRaw=projected.contentChanged?bytes(projected.database):priorRaw;
 const registryBytes=bytes({schema:1,priorBlob:gitBlob(priorRaw),candidateBlob:gitBlob(candidateRaw),region:'BE',source,records:prior.entries.map(r=>({...r,dataHash:formFingerprint(candidateRaw,r.id)}))});
 return {kind:projected.contentChanged?'content':'metadata',reviewArgs:{snapshot,registryBytes,trustedSha256:sha256(registryBytes),evidenceBytes,trustedEvidenceSha256}};
}
export async function configuration(database){
 if(database==='iv')return {readReviewArgs:inputs=>ivReviewArgs({...inputs,snapshot:readIVSnapshot()})};
 // The 73 action rows are still held. The independent Leek Duck read-only
 // comparison belongs in the private owner workflow, not an XP writer.
 throw Error('XP automatic publication held: no admitted independent source');
}
