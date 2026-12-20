// D9.1 bridge to exact approved IV B10 and XP C9 contracts, synthetic only.
import {canonical,sha256,isReviewedIntake} from './registry.mjs';
import {verifyPinnedSnapshot} from '../iv-maintenance/pinned-source.mjs';
import {candidate as ivCandidate} from '../iv-maintenance/core.mjs';
import {reviewedPolicy, candidate as xpCandidate, conditions} from '../xp-maintenance/evidence.mjs';
import {validateValue,values} from '../xp-maintenance/contract.mjs';
const required=(ok,message)=>{if(!ok)throw Error(message)};
const binding=s=>({commit:s.commit,gameMasterBlob:s.gameMasterBlob,cpmsBlob:s.cpmsBlob});
const releaseCondition=s=>({...binding(s),availability:'actually-released'});
const cpmCondition=s=>({...binding(s),unit:'cp-multiplier',levels:'1–50-half-levels'});
const originCondition={repository:'https://github.com/pvpoke/pvpoke.git'};
export function ivPolicy(intake,s,artifacts,clock=Date.now){
 required(isReviewedIntake(intake)&&intake.mode==='synthetic'&&verifyPinnedSnapshot(s),'Unverified local pinned snapshot');
 const primary=()=>{
  const rows=intake.observations('iv-primary','iv-snapshot',originCondition);
  required(rows.length===1&&rows[0].eligible&&rows[0].organization==='pvpoke'&&canonical(rows[0].value)===canonical(binding(s)),'IV origin not reviewed or pinned');
  const o=rows[0];intake.bindArtifact(o,artifacts.get(o.artifactSha256));return o;
 };
 primary();
 const policy={
  get sourceRightsVerified(){primary();return true},
  verifyPinnedSnapshot(other){primary();return other===s&&verifyPinnedSnapshot(s)},
  verifyRelease(id,other){
   if(other!==s||!verifyPinnedSnapshot(s))return false;
   const o=primary(),r=intake.decide('iv-release',id,releaseCondition(s),{officialOrganization:'pokemon-go',excludeLineage:o.lineage,artifacts});
   // Exact official after-release evidence is mandatory, not a future announcement.
   return r.status==='verified'&&r.value?.status==='released'&&typeof r.value.region==='string'&&r.value.region.trim().length>0&&r.support.some(x=>x.organization==='pokemon-go');
  },
  verifyCpm(other,values){
   if(other!==s||!verifyPinnedSnapshot(s))return false;
   const o=primary(),r=intake.decide('iv-cpm','cpm',cpmCondition(s),{officialOrganization:'pokemon-go',excludeLineage:o.lineage,artifacts});
   return r.status==='verified'&&Array.isArray(values)&&values.length===99&&r.value===sha256(JSON.stringify(values));
  },
  now:clock()
 };
 return Object.freeze(policy);
}
export function candidateIV(old,intake,snapshot,artifacts,clock=Date.now){
 const result=ivCandidate(old,snapshot,ivPolicy(intake,snapshot,artifacts,clock));
 intake.assertCurrent();return result;
}
export function candidateXP(old,intake,artifacts,{clock=Date.now,quarantine=[]}={}){
 required(isReviewedIntake(intake)&&intake.mode==='synthetic','Only isolated synthetic XP');
 const observations=[];
 const known=new Set(Object.keys(values(old)));
 for(const r of intake.allObservations('xp')){required(known.has(r.subject),'Unsupported XP identifier; client compatibility review required');validateValue(r.subject,r.value);intake.bindArtifact(r,artifacts.get(r.artifactSha256));}
 for(const id of Object.keys(values(old))){
  const cond=conditions(id);
  const rows=intake.allObservations('xp').filter(r=>r.subject===id);
  for(const r of rows){
   validateValue(id,r.value);intake.bindArtifact(r,artifacts.get(r.artifactSha256));
  }
  if(!rows.length)continue;
  const decision=intake.decide('xp',id,cond,{officialOrganization:'pokemon-go',artifacts});
  // Preserve the approved C9 quarantine/conflict/partial/coupled-group handling.
  // Nonverified facts are deliberately marked unverified, not silently discarded.
  for(const r of rows){
   const accepted=decision.status==='verified'&&decision.support.some(s=>s.sourceId===r.sourceId&&s.url===r.url);
   observations.push({id,value:r.value,conditions:r.conditions,source:r.url,lineage:r.lineage,
    note:'Synthetic reviewed source evidence; artifact '+r.artifactSha256,rights:accepted?'reviewed':'unverified',effectiveAt:r.effectiveAt,reviewedAt:r.reviewedAt});
  }
 }
 const bytes=Buffer.from(JSON.stringify({schema:1,synthetic:true,checkedAt:intake.checkedAt,observations}));
 const result=xpCandidate(old,reviewedPolicy(bytes,{trustedSha256:sha256(bytes),clock}),{quarantine});
 intake.assertCurrent();return result;
}
