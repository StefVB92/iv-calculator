// Wrap the existing read-only combined diagnostic with current source metadata.
// Never transfer authority from transport success to evidence admission.
import {pathToFileURL} from 'node:url';
import {collect,summarize} from './combined-source-review.mjs';
import {probeMetadata,receiptFresh,MAX_AGE} from './source-freshness.mjs';
const PIN='175bbf4794ca925842c0f65d02f71ffd24e22a1d';
const flags=()=>({schema:1,mode:'review-only',status:'hold',productionWrite:false,admittedEvidence:false});
const baseOK=r=>r?.mode==='review-only'&&r.status==='hold'&&r.productionWrite===false&&r.admittedEvidence===false;
const bytesEqual=(metadata,report)=>{
  const p=report?.sourcePin,f=metadata?.files;
  return !!p&&p.commit===PIN&&
    f?.['src/data/gamemaster.min.json']?.reviewedBlob===p.gameMasterBlob&&f['src/data/gamemaster.min.json'].observedBlob===p.gameMasterBlob&&
    f?.['src/js/pokemon/Pokemon.js']?.reviewedBlob===p.cpmsBlob&&f['src/js/pokemon/Pokemon.js'].observedBlob===p.cpmsBlob&&
    f?.LICENSE?.reviewedBlob===p.licenseBlob&&f.LICENSE.observedBlob===p.licenseBlob;
};
function fresh(m,now){
  const t=Date.parse(m?.checkedAt),g=Date.parse(m?.gitObservation?.checkedAt),start=Date.parse(m?.startedAt);
  return baseOK(m)&&m.metadataComplete===true&&m.sourceRightsVerified===false&&m.independentLineageVerified===false&&m.automaticRepin===false&&m.reviewedHead===PIN&&
    m.gitObservation?.head===m.observedHead&&['same-commit','forward'].includes(m.continuity)&&
    Number.isFinite(t)&&Number.isFinite(g)&&Number.isFinite(start)&&start<=g&&g<=t&&t<=now&&now-start<=MAX_AGE&&Array.isArray(m.receipts)&&m.receipts.length>=5&&m.receipts.every(r=>receiptFresh(r,now));
}
export function attachFreshness(metadata,combined,now=Date.now()){
  const comparison=baseOK(combined)&&combined.transport==='live-pinned'&&Array.isArray(combined.checks)?combined:null;
  const iv=comparison?.checks.find(c=>c.key==='iv'),xp=comparison?.databases?.xp;
  const m=baseOK(metadata)?metadata:null;
  let state='source-error',currentComparisonComplete=false,reason='IV metadata unavailable or expired';
  const metadataFresh=fresh(m,now);
  if(metadataFresh&&m.state==='new-source-content-review'&&Array.isArray(m.differences)&&m.differences.length>0){
    state='source-refresh-required';reason='Relevant upstream blob changed; previous snapshot comparison is historical only';
  }else if(metadataFresh&&m.state==='same-reviewed-bytes'&&Array.isArray(m.differences)&&!m.differences.length){
    if(iv?.comparisonComplete===true&&['matches-baseline','review-required'].includes(iv.state)&&bytesEqual(m,iv.report)){
      state=iv.state;currentComparisonComplete=true;reason='Current observed GitHub metadata agrees with compared reviewed bytes';
    }else reason='Pinned IV comparison unavailable or does not bind to observed metadata';
  }
  return {...flags(),transport:'current-metadata-plus-pinned-review',
    executionComplete:comparison?.executionComplete===true&&currentComparisonComplete,
    currentIV:{state,currentComparisonComplete,admission:'hold',reason,observedHead:m?.observedHead??null,comparedHead:iv?.report?.sourcePin?.commit??null,metadataFresh},
    currentXP:{state:xp?.comparisonState??'incomplete',admission:'hold',actionFreshness:'pinned-manual-review-not-live',levelTransport:'https-reference-retrieval-not-independent-origin'},
    metadata:m,combined:comparison};
}
export async function collectFresh(paths,{probe=probeMetadata,compare=collect,clock=Date.now}={}){
  if(!Array.isArray(paths)||paths.length!==3||!paths.every(x=>typeof x==='string'&&x.length>0))throw Error('Invalid diagnostic arguments');
  // A metadata failure is separate from compare results; preserve XP independently.
  const [a,b]=await Promise.allSettled([Promise.resolve().then(()=>probe({clock})),Promise.resolve().then(()=>compare('live-pinned',paths))]);
  return attachFreshness(a.status==='fulfilled'?a.value:null,b.status==='fulfilled'?b.value:null,clock());
}
export function summarizeFresh(r){
  return {...r,combined:r.combined?summarize(r.combined):null};
}
async function main(){
  try{
    const r=await collectFresh(process.argv.slice(2));
    console.log(JSON.stringify(r));return r.executionComplete?0:2;
  }catch{
    console.log(JSON.stringify({...flags(),executionComplete:false,reason:'Invalid diagnostic arguments'}));return 2;
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)process.exitCode=await main();
