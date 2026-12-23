// Reviewed, hash-pinned synthetic intake only. Actual authenticated remote intake,
// licensing, parser coverage and freshness verification remain Phase D gates.
import {assert,sha256,canonical,equal,hex,exact,values,validateValue,validateStrict,setValue,semantic,baseline,diff,actionKeys,quarantineKeys,coherentRewardTotals,normalizedValue,sameValue} from './contract.mjs';
export const MAX_SOURCE_AGE_MS=15*60*1000;
export const sourceFresh=(t,now)=>Number.isFinite(t)&&Number.isFinite(now)&&t<=now&&now-t<=MAX_SOURCE_AGE_MS;
const official=new Set(['pokemongo.com','www.pokemongo.com','pokemongolive.com','www.pokemongolive.com','niantic.helpshift.com']);
const reliable=new Map([['leekduck.com','leekduck'],['www.serebii.net','serebii'],['serebii.net','serebii'],['bulbapedia.bulbagarden.net','bulbapedia'],['pokemongohub.net','gohub']]);
const sourceType=s=>{let u;try{u=new URL(s)}catch{return null}if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.pathname==='/')return null;return official.has(u.hostname)?'official':reliable.get(u.hostname)||null};
export function conditions(id){
 const k=id.startsWith('action:')?id.slice(7):'';
 return {subject:id,unit:id==='levels'?'cumulative-xp':id.startsWith('tasks:')?'complete-level-task-set':k.includes('(bonus)')?'bonus-component':k.includes('(total)')||k.includes('(base + bonus)')||/catch$/.test(k)?'total-xp':'standard-action-xp',
  scope:'all-applicable-modes',luckyEggApplied:false,eventBonus:false,ticketBonus:false,optionalDoubling:false,permanent:true};
}
// Preserve potentially coupled catch/spin/evolution reward totals as groups.
const families=[actionKeys.filter(k=>/catch$|catch \/ GO Plus catch$/.test(k)),['Evolve a Pokémon','New Pokédex entry through evolution (total)','New Pokédex entry (bonus)'],['Spin a PokéStop','New PokéStop (base + bonus)','Spin with 6+ items (base + bonus)']];
const verified=new WeakMap(), reviewedFacts=new WeakMap(), policies=new WeakSet();
const tstamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))?Date.parse(s):NaN;
export function reviewedPolicy(bytes,{trustedSha256,clock=Date.now}={}){
 assert(Buffer.isBuffer(bytes)&&bytes.length<=2_000_000&&hex(trustedSha256)&&sha256(bytes)===trustedSha256,'Untrusted reviewed XP registry');
 const doc=JSON.parse(bytes.toString('utf8')), now=clock();
 assert(exact(doc,'checkedAt,observations,schema,synthetic')&&doc.schema===1&&doc.synthetic===true&&sourceFresh(tstamp(doc.checkedAt),now)&&Array.isArray(doc.observations),'Invalid or stale synthetic registry');
 const records=doc.observations;
 for(const r of records){
  assert(exact(r,'conditions,effectiveAt,id,lineage,note,reviewedAt,rights,source,value')&&typeof r.id==='string'&&typeof r.source==='string'&&typeof r.lineage==='string'&&r.lineage.trim()&&typeof r.note==='string'&&r.note.trim().length>=12&&r.note.length<=1000&&['reviewed','unverified'].includes(r.rights)&&Number.isFinite(tstamp(r.reviewedAt))&&tstamp(r.reviewedAt)<=now&&Number.isFinite(tstamp(r.effectiveAt)),'Malformed source evidence');
  validateValue(r.id,r.value); // unknown keys or invalid structural data block whole candidate
 }
 const snapshot=structuredClone(doc);
 const policy=Object.freeze({read:()=>structuredClone(snapshot),digest:trustedSha256,now:clock});policies.add(policy);return policy;
}
function decide(id,observations,now){
 const relevant=observations.filter(r=>r.id===id);
 const applicable=relevant.filter(r=>sourceType(r.source)&&equal(r.conditions,conditions(id))&&tstamp(r.effectiveAt)<=now&&tstamp(r.effectiveAt)<=tstamp(r.reviewedAt));
 if(!relevant.length)return {status:'missing'};
 // A conflicting applicable reliable source is not ignored merely because its redistribution review is pending.
 const unique=new Set(applicable.map(r=>canonical(normalizedValue(id,r.value))));
 if(unique.size>1)return {status:'blocked',reason:'conflicting matching permanent observations'};
 const eligible=applicable.filter(r=>r.rights==='reviewed'&&!(id.startsWith('action:')&&r.value.unconfirmed));
 const officialEvidence=eligible.find(r=>sourceType(r.source)==='official');
 let support=officialEvidence?[officialEvidence]:null;
 if(!support)for(const a of eligible)for(const b of eligible){
  if(sourceType(a.source)!==sourceType(b.source)&&a.lineage!==b.lineage){support=[a,b];break;}
 }
 if(!support)return {status:'blocked',reason:'insufficient independent rights-reviewed evidence with matching permanent conditions'};
 return {status:'verified',value:structuredClone(support[0].value),approvalReason:officialEvidence?'exact official permanent evidence':'two independently reviewed matching permanent sources',evidence:support.map(r=>({source:r.source,lineage:r.lineage,conditions:r.conditions,effectiveAt:r.effectiveAt,reviewedAt:r.reviewedAt,note:r.note,observedValue:r.value,observationSha256:sha256(canonical(r))}))};
}
export function candidate(old,policy,{quarantine=[]}={}){
 assert(policies.has(policy),'Unverified policy object');
 const now=policy.now(),snapshot=policy.read();
 assert(snapshot.synthetic===true&&sha256(Buffer.from(JSON.stringify(snapshot)))===policy.digest,'Registry bytes must be canonical reviewed JSON'); 
 assert(sourceFresh(tstamp(snapshot.checkedAt),now),'Stale evidence at validation');
 validateStrict(old,baseline(),now);
 const oldValues=values(old),decisions=new Map(Object.keys(oldValues).map(id=>[id,decide(id,snapshot.observations,now)]));
 const blocked=[];
 for(const [id,d] of decisions)if(d.status==='blocked')blocked.push({id,reason:d.reason});
 // No partial update of dependent totals: require coherent reviewed values for every member if any member changes.
 for(const group of families.map(g=>g.map(k=>'action:'+k))){
  if(group.some(id=>decisions.get(id).status==='verified'&&!sameValue(id,oldValues[id],decisions.get(id).value))&&group.some(id=>decisions.get(id).status!=='verified')){
   for(const id of group)if(decisions.get(id).status==='verified'&&!sameValue(id,oldValues[id],decisions.get(id).value)){decisions.set(id,{status:'blocked'});blocked.push({id,reason:'coupled reward group not completely verified'});}
  }
 }
 const next=structuredClone(old),proofs={};
 for(const [id,d] of decisions){
  if(d.status!=='verified'||sameValue(id,oldValues[id],d.value))continue;
  if(quarantineKeys(id,oldValues[id],d.value).some(h=>quarantine.includes(h))){blocked.push({id,reason:'rejected value quarantined after recovery'});continue;}
  proofs[id]={approvalReason:d.approvalReason,evidence:d.evidence};
  setValue(next,id,d.value,{source:d.evidence[0].source,note:'Reviewed permanent XP evidence; '+d.approvalReason+'.'});
 }
 // If a member was quarantined, revert every changed member of that family.
 for(const group of families.map(g=>g.map(k=>'action:'+k))){
  if(group.some(id=>blocked.some(b=>b.id===id))){
   for(const id of group)if(proofs[id]){next.actions[id.slice(7)]=structuredClone(old.actions[id.slice(7)]);delete proofs[id];blocked.push({id,reason:'coupled reward group retained'});}
  }
 }
 assert(coherentRewardTotals(next),'Incoherent coupled XP totals; aggregate review required');
 // Preserve independently reviewed matching observations, including a
 // no-content-change result. Only complete, unblocked reward families qualify.
 function remember(result){
  const facts={},nextValues=values(next);
  for(const [id,d] of decisions){
   const group=families.map(g=>g.map(k=>'action:'+k)).find(g=>g.includes(id));
   if(d.status!=='verified'||blocked.some(b=>b.id===id)||!sameValue(id,nextValues[id],d.value)||
     group&&group.some(k=>decisions.get(k).status!=='verified'||blocked.some(b=>b.id===k)))continue;
   facts[id]=d.evidence.map(o=>({...o,value:normalizedValue(id,o.observedValue)}));
  }
  reviewedFacts.set(result,{baseline:sha256(JSON.stringify(old)),digest:sha256(JSON.stringify(result)),checkedAt:snapshot.checkedAt,registrySha256:policy.digest,facts});
  return result;
 }
 if(semantic(next)===semantic(old)){
  return remember(blocked.length?{status:'blocked',eventHash:sha256(canonical(blocked)),blocked}:{status:'unchanged'});
 }
 next.version=old.version+1;next.updatedAt=new Date(now).toISOString();
 validateStrict(next,old,now);
 const reportRows=diff(old,next).map(row=>({...row,...proofs[row.id]}));
 assert(reportRows.length&&reportRows.every(r=>r.evidence?.length),'Incomplete change report');
 const result={status:'candidate',database:next,rows:reportRows,blocked,provenance:{registrySha256:policy.digest,checkedAt:snapshot.checkedAt,synthetic:true}};
 verified.set(result,{baseline:sha256(JSON.stringify(old)),digest:sha256(JSON.stringify(result))});
 return remember(result);
}
export function verifiedCandidate(result,old,now){
 const p=verified.get(result);
 return p?.baseline===sha256(JSON.stringify(old))&&p.digest===sha256(JSON.stringify(result))&&sourceFresh(tstamp(result.provenance.checkedAt),now);
}

export function verifiedFacts(result,old,now){
 const p=reviewedFacts.get(result);
 return p?.baseline===sha256(JSON.stringify(old))&&p.digest===sha256(JSON.stringify(result))&&sourceFresh(tstamp(p.checkedAt),now)?structuredClone(p):null;
}
