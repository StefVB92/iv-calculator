// D9.2 decision-only, synthetic expiry-fence proof. No network, token values,
// signing keys, administration, issuer, ref writes, or opening capability.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const INSTALLATION_TTL_MS=60*60_000;
export const JWT_TAIL_MS=10*60_000;
export const CLOCK_MARGIN_MS=5*60_000;
export const QUARANTINE_MS=INSTALLATION_TTL_MS+JWT_TAIL_MS+CLOCK_MARGIN_MS;
const RECEIPT_MAX_AGE=15*60_000;
const REPO='StefVB92/iv-calculator-security-test',REPO_ID=1504429199;
const OBS_SHA='5d7832fe03b30b4215025e9b9bb07a559e927a9587db53578fa1fc1ab98b3c23';
const refs={
 'refs/heads/main':'cd69cb0227ae5d4f47b74cd49fc36c658cba0b4a',
 'refs/heads/test-gate':'f3068f92edd3a96a5304a8931d24a58629d943f8',
 'refs/heads/test-iv-data':'ed66aec30ae76a6cff1dbdf698da28fc08947db7',
 'refs/heads/test-legacy':'f36dddf4f89060d653e74a1aefee139ca8a3dc5f',
 'refs/heads/test-xp-data':'bf27c5d40d15584a0a20f860501cdc3ebc7e184c'
};
const admin=[{id:5,type:'RepositoryRole',mode:'always'}];
const writerRules={
 30142922:{target:'branch',bypass:admin,include:['refs/heads/test-iv-data'],exclude:[],rules:['update']},
 30142994:{target:'branch',bypass:admin,include:['refs/heads/test-xp-data'],exclude:[],rules:['update']},
 30057306:{target:'branch',bypass:[],include:['~ALL'],exclude:[],rules:['creation','deletion','non_fast_forward']},
 30048855:{target:'branch',bypass:[],include:['refs/heads/test-*-data'],exclude:[],rules:['creation','deletion','non_fast_forward','update']},
 30057367:{target:'branch',bypass:admin,include:['~ALL'],exclude:['refs/heads/test-iv-data','refs/heads/test-xp-data'],rules:['update']},
 30057381:{target:'tag',bypass:[],include:['~ALL'],exclude:[],rules:['creation','deletion','non_fast_forward','update']}
};
const workflowPaths={
 464064817:'closed-revocation-diagnostic.yml',463028321:'closed-token-renewal-probe.yml',461786122:'hard-stop-write-probe.yml',
 461581040:'isolated-token-scope.yml',463042842:'maintenance-readmission-probe.yml',463643281:'readmission-continuation-probe.yml',
 462937777:'ref-boundary-probe.yml',464382160:'revocation-cache-matrix.yml',461753042:'runner-diagnostic.yml',462943953:'stale-lease-probe.yml',462842243:'writer-isolation-probe.yml'
};
const writers={iv:{appId:6313361,installationId:195278313},xp:{appId:6313365,installationId:195278663}};
const statuses=['in_progress','queued','waiting','requested','pending'];
const need=(v,m)=>{if(!v)throw Error(m)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const keys=(x,fields)=>object(x)&&Object.keys(x).sort().join(',')===fields.split(',').sort().join(',');
const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x?Date.parse(x):NaN;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const canonical=x=>JSON.stringify(x===null||typeof x!=='object'?x:Array.isArray(x)?x.map(z=>JSON.parse(canonical(z))):Object.fromEntries(Object.keys(x).sort().map(k=>[k,JSON.parse(canonical(x[k]))])));
const eq=(a,b)=>canonical(a)===canonical(b);
const sorted=x=>Array.isArray(x)?[...x].sort():null;
export const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export const canonicalBytes=x=>Buffer.from(canonical(x));
const flags=()=>({mode:'synthetic-expiry-proof-only',status:'hold-closed',mayOpen:false,mayMint:false,productionWrite:false,realAuthorityEstablished:false});
const fresh=(x,now)=>Number.isFinite(stamp(x))&&Number.isFinite(now)&&stamp(x)<=now&&now-stamp(x)<=RECEIPT_MAX_AGE;
function requireClosure(s){
  need(keys(s,'schema,kind,observedAt,repository,repositoryId,refs,rules,workflows,tags,releases,nonterminalRuns')&&s.schema===1&&['connector-observed-closure-only','synthetic-closure'].includes(s.kind)&&s.repository===REPO&&s.repositoryId===REPO_ID&&Number.isFinite(stamp(s.observedAt)),'Wrong closure identity or shape');
  need(Array.isArray(s.refs)&&s.refs.length===5&&s.refs.every(x=>keys(x,'ref,sha')&&Object.hasOwn(refs,x.ref)&&refs[x.ref]===x.sha)&&new Set(s.refs.map(x=>x.ref)).size===5,'Changed closed ref set');
  need(Array.isArray(s.rules)&&s.rules.length===6&&new Set(s.rules.map(x=>x.id)).size===6,'Missing or duplicate sandbox rules');
  for(const r of s.rules){
    const p=writerRules[r.id];
    need(keys(r,'id,target,source,sourceType,enforcement,bypass,include,exclude,rules')&&p&&r.source===REPO&&r.sourceType==='Repository'&&r.enforcement==='active'&&r.target===p.target&&eq(r.bypass,p.bypass)&&eq(sorted(r.include),sorted(p.include))&&eq(sorted(r.exclude),sorted(p.exclude))&&eq(sorted(r.rules),sorted(p.rules)),'Closed rule configuration mismatch');
  }
  need(Array.isArray(s.workflows)&&s.workflows.length===11&&new Set(s.workflows.map(w=>w.id)).size===11&&s.workflows.every(w=>keys(w,'id,path,state')&&Object.hasOwn(workflowPaths,w.id)&&w.path==='.github/workflows/'+workflowPaths[w.id]&&w.state==='disabled_manually'),'Unexpected or enabled old workflow');
  need(s.tags===0&&s.releases===0&&keys(s.nonterminalRuns,statuses.join(','))&&statuses.every(k=>s.nonterminalRuns[k]===0),'Unexpected tag/release or active/queued job');
  return true;
}
export function inspectObservedClosure(bytes){
  const closed={mode:'observed-closure-only',status:'hold-closed',mayOpen:false,mayMint:false,productionWrite:false,realAuthorityEstablished:false,quarantineStarted:false,issuanceFenceEstablished:false};
  try{
    need(Buffer.isBuffer(bytes)&&sha256(bytes)===OBS_SHA,'Unpinned closure observation');
    const s=JSON.parse(bytes.toString('utf8'));need(s.kind==='connector-observed-closure-only','Wrong observation kind');requireClosure(s);
    return {...closed,closedPostureObserved:true,observedAt:s.observedAt,refs:5,activeRules:6,disabledOldWorkflows:11,nonterminalRuns:0,reason:'Closed rules/workflows do not establish an issuance cutoff'};
  }catch(e){return {...closed,closedPostureObserved:false,reason:e.message};}
}

function signedSynthetic(bytes,digest){
  need(Buffer.isBuffer(bytes)&&bytes.length<=256_000&&hex(digest)&&sha256(bytes)===digest,'Unpinned synthetic fence receipt');
  const v=JSON.parse(bytes.toString('utf8'));need(canonicalBytes(v).equals(bytes),'Noncanonical fence receipt');return v;
}
function identity(row,db){
  need(row?.db===db&&row.appId===writers[db].appId&&row.installationId===writers[db].installationId&&row.repositoryId===REPO_ID,'Wrong writer or installation identity');
}
function two(rows,fn){
  need(Array.isArray(rows)&&rows.length===2&&new Set(rows.map(r=>r?.db)).size===2,'Both distinct writer identities required');
  for(const db of ['iv','xp']){const r=rows.find(x=>x?.db===db);identity(r,db);fn(r);}
}
function startIssuance(r,t){
  need(keys(r,'db,appId,installationId,repositoryId,confirmedAt,providerSuspensionConfirmed,priorMintAuthorityVerified,explicitSuspendedMintDenial,denialStatus,oldGenerationSealed,alternateMintRoutesExcluded,evidenceSha256')&&Number.isFinite(stamp(r.confirmedAt))&&stamp(r.confirmedAt)<=t&&t-stamp(r.confirmedAt)<=RECEIPT_MAX_AGE,'Invalid issuance cutoff receipt');
  // A 401 alone can mean bad JWT, while generic 403 may mean a rule,
  // rate-limit, or another denial. The synthetic witness includes explicit cause.
  need(r.providerSuspensionConfirmed===true&&r.priorMintAuthorityVerified===true&&r.explicitSuspendedMintDenial===true&&r.denialStatus===403&&r.oldGenerationSealed===true&&r.alternateMintRoutesExcluded===true&&hex(r.evidenceSha256),'Issuance barrier not established');
}
function closedContinuity(c,startDigest,start,nowReceipt,phase){
  need(keys(c,'startSha256,from,through,closedThroughout,oldIssuanceBlockedThroughout,alternateRoutesExcluded,oldGenerationPermanentlySealed,providerSuspendedThroughoutQuarantine,liftedForClosedWitnessAt,journalSha256')&&c.startSha256===startDigest&&c.from===start.observedAt&&c.through===nowReceipt.observedAt&&c.closedThroughout===true&&c.oldIssuanceBlockedThroughout===true&&c.alternateRoutesExcluded===true&&c.oldGenerationPermanentlySealed===true&&c.providerSuspendedThroughoutQuarantine===true&&hex(c.journalSha256),'No uninterrupted authority/issuance evidence');
  if(phase==='quarantine')need(c.liftedForClosedWitnessAt===null,'Suspension changed during quarantine');
  else need(Number.isFinite(stamp(c.liftedForClosedWitnessAt))&&stamp(c.liftedForClosedWitnessAt)>=stamp(start.observedAt)+QUARANTINE_MS&&stamp(c.liftedForClosedWitnessAt)<=stamp(nowReceipt.observedAt),'Premature or invalid suspension lift');
}
function witness(r,start,current,deadline,lift){
  need(keys(r,'db,appId,installationId,repositoryId,oldMintAt,oldExpiresAt,oldTokenWitnessSha256,oldReadBefore,oldReadAfter,oldWriteAfter,validDirectSuccessor,oldProbeAt,afterSuspensionLift,refsUnchanged,freshRead,freshClosedWrite,explicitRuleDenial,freshTokenDistinct,freshRevocationStatus,freshProbeAt,evidenceSha256'),'Malformed expiry witness');
  const mint=stamp(r.oldMintAt),exp=stamp(r.oldExpiresAt),post=stamp(r.oldProbeAt),renew=stamp(r.freshProbeAt);
  need(Number.isFinite(mint)&&Number.isFinite(exp)&&mint<=stamp(start.observedAt)&&exp>mint&&exp-mint<=INSTALLATION_TTL_MS&&exp<=deadline-CLOCK_MARGIN_MS&&Number.isFinite(post)&&post>=deadline&&post>=exp+CLOCK_MARGIN_MS&&post>=lift&&post<=stamp(current.observedAt)&&Number.isFinite(renew)&&renew>=post&&renew<=stamp(current.observedAt),'Witness time or expiry not established');
  need(hex(r.oldTokenWitnessSha256)&&hex(r.evidenceSha256)&&r.oldReadBefore===200&&r.oldReadAfter===401&&r.oldWriteAfter===401&&r.validDirectSuccessor===true&&r.afterSuspensionLift===true&&r.refsUnchanged===true,'Old token expiry denial unproven');
  need(r.freshRead===200&&[409,422].includes(r.freshClosedWrite)&&r.explicitRuleDenial===true&&r.freshTokenDistinct===true&&r.freshRevocationStatus===204,'Fresh token closed rule denial/revocation unproven');
}

// AUTHENTICATED HERE MEANS ONLY the injected synthetic trusted-reader model.
// It is not a real GitHub or independently durable operator trust channel.
export function evaluateSyntheticFence({startBytes,currentBytes,readTrust,minimumEpoch,clock=Date.now}){
 const base=flags();
 try{
  need(typeof readTrust==='function'&&int(minimumEpoch)&&minimumEpoch>=1,'Independent synthetic trust floor required');
  const trust=structuredClone(readTrust()),now=clock();
  need(keys(trust,'epoch,startSha256,currentSha256')&&int(trust.epoch)&&trust.epoch>=minimumEpoch&&hex(trust.startSha256)&&hex(trust.currentSha256),'Stale or unauthenticated trust epoch');
  const start=signedSynthetic(startBytes,trust.startSha256),current=signedSynthetic(currentBytes,trust.currentSha256);
  need(keys(start,'schema,mode,epoch,observedAt,closure,issuance')&&start.schema===1&&start.mode==='synthetic-expiry-fence'&&start.epoch===trust.epoch&&Number.isFinite(stamp(start.observedAt))&&stamp(start.observedAt)<=now,'Invalid start fence');
  need(keys(current,'schema,mode,epoch,observedAt,phase,closure,continuity,witnesses')&&current.schema===1&&current.mode==='synthetic-expiry-fence'&&current.epoch===trust.epoch&&['quarantine','post-expiry-witness'].includes(current.phase)&&fresh(current.observedAt,now)&&stamp(current.observedAt)>=stamp(start.observedAt),'Invalid or stale current receipt');
  need(start.closure?.kind==='synthetic-closure'&&current.closure?.kind==='synthetic-closure'&&start.closure.observedAt===start.observedAt&&current.closure.observedAt===current.observedAt,'Unbound synthetic closure timestamps');
  requireClosure(start.closure);requireClosure(current.closure);
  two(start.issuance,r=>startIssuance(r,stamp(start.observedAt)));
  closedContinuity(current.continuity,trust.startSha256,start,current,current.phase);
  const deadline=stamp(start.observedAt)+QUARANTINE_MS;
  const evidenceTime=stamp(current.observedAt);
  let progress='quarantine-waiting';
  if(current.phase==='quarantine'){
    need(Array.isArray(current.witnesses)&&current.witnesses.length===0,'Premature expiry witness');
    if(evidenceTime>=deadline)progress='eligible-for-supervised-closed-expiry-check-only';
  }else{
    need(evidenceTime>=deadline,'Full quarantine not elapsed');
    const lift=stamp(current.continuity.liftedForClosedWitnessAt);
    two(current.witnesses,r=>witness(r,start,current,deadline,lift));
    progress='synthetic-expiry-witness-complete-closed';
  }
  const after=clock();
  need(eq(readTrust(),trust)&&fresh(current.observedAt,after)&&after>=now,'Trust or clock changed during evaluation');
  return {...base,progress,epoch:trust.epoch,quarantineStarted:true,quarantineMinutes:QUARANTINE_MS/60_000,notBefore:new Date(deadline).toISOString(),remainingMs:Math.max(0,deadline-evidenceTime),reason:'Synthetic proof only; actual host and durable authority still required'};
 }catch(e){return {...base,progress:'invalid-hold',quarantineStarted:false,reason:e.message};}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const result=inspectObservedClosure(readFileSync(new URL('./closed-posture-observation.json',import.meta.url)));
 console.log(JSON.stringify(result));if(!result.closedPostureObserved)process.exitCode=2;
}
