// D9.1: local, manually reviewed evidence comparison only. No transport, writer,
// candidate creation, evidence admission, or authority to clear provisional flags.
import {readFileSync, statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {assert, exact, gitBlob, sha256, BASE_BLOB, BASE_RAW, actionKeys, actionValue, validateStrict} from '../xp-maintenance/contract.mjs';
import {conditions} from '../xp-maintenance/evidence.mjs';

export const REVIEW_SHA = '7c207f8c0b6a7e7b756a31c5a0d55deb989a33bbce79eaa23c88261f80c3541d';
const REVIEW_PATH = new URL('./xp-action-review.json', import.meta.url);
const MAX_BYTES = 250_000;
const maxXP = 1_000_000_000;
const units = new Set(['bonus-component','total-xp','standard-action-xp','ambiguous','replacement-total']);
const scopes = new Set(['unknown','all-applicable-modes','manual-first-throw','manual-first-throw-and-go-plus','max-local-remote-unresolved','local-only','remote-only']);
const flags = ['luckyEggApplied','eventBonus','ticketBonus','optionalDoubling','permanent'];
const tri = v=>v==='unknown'||typeof v==='boolean';
const xpInt = v=>Number.isSafeInteger(v)&&v>0&&v<=maxXP;
const text = (v,max=1000)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v);
const keys = (...v)=>v.sort().join(',');
const has = (o,k)=>Object.hasOwn(o,k);

function numeric(o) {
  if(has(o,'amount')) { assert(xpInt(o.amount),'Invalid amount'); return o.amount; }
  assert(Array.isArray(o.components)&&o.components.length>=2&&o.components.length<=8&&o.components.every(xpInt),'Invalid components');
  const sum=o.components.reduce((a,b)=>a+b,0);
  assert(xpInt(sum),'Invalid derived total');
  return sum;
}

function readBounded(path) {
  const meta=statSync(path);
  assert(meta.isFile()&&meta.size>0&&meta.size<=MAX_BYTES,'Invalid review artifact size');
  const b=readFileSync(path);
  assert(b.length>0&&b.length<=MAX_BYTES,'Invalid review artifact size');
  return b;
}

export function parsePinnedReview(bytes) {
  assert(Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=MAX_BYTES&&sha256(bytes)===REVIEW_SHA,'Unpinned manual review evidence');
  return JSON.parse(bytes.toString('utf8'));
}

function validateReview(doc) {
  assert(exact(doc,keys('schema','kind','reviewDate','reviewCommit','baselineBlob','sources','rows'))&&doc.schema===1&&doc.kind==='manual-review-only'&&doc.baselineBlob===BASE_BLOB,'Invalid review envelope or baseline binding');
  assert(doc.reviewDate==='2026-12-22'&&doc.reviewCommit==='4b5a758b30b35af247a567c7833125a3e149750a','Unexpected manual review checkpoint');
  assert(doc.sources&&typeof doc.sources==='object'&&!Array.isArray(doc.sources)&&Object.keys(doc.sources).length>0&&Object.keys(doc.sources).length<=50,'Invalid source register');
  const seenURLs=new Set();
  for(const [id,s] of Object.entries(doc.sources)) {
    assert(/^[A-Z]{1,6}$/.test(id)&&exact(s,keys('url','organization'))&&text(s.organization,80)&&text(s.url,512),'Invalid source record');
    const url=new URL(s.url);
    assert(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.hash&&url.pathname!=='/'&&!seenURLs.has(s.url),'Invalid or duplicate source URL');
    seenURLs.add(s.url);
  }
  assert(Array.isArray(doc.rows)&&doc.rows.length===actionKeys.length,'Incomplete action coverage');
  const seen=new Set();
  for(const r of doc.rows) {
    assert(exact(r,keys('action','reviewNote','observations'))&&actionKeys.includes(r.action)&&!seen.has(r.action)&&text(r.reviewNote)&&Array.isArray(r.observations)&&r.observations.length<=20,'Unknown, duplicate or invalid action review');
    seen.add(r.action);
    const sources=new Set();
    for(const o of r.observations) {
      const field=has(o??{},'amount')?'amount':'components';
      assert(exact(o,keys('source',field,'unit','context','state','eggEligibility'))&&has(doc.sources,o.source)&&!sources.has(o.source)&&units.has(o.unit)&&['current-review','historical-superseded'].includes(o.state)&&tri(o.eggEligibility),'Invalid or duplicate observation');
      sources.add(o.source);
      numeric(o);
      const c=o.context;
      assert(exact(c,keys('scope',...flags))&&scopes.has(c.scope)&&flags.every(k=>tri(c[k])),'Invalid condition fields');
      // A component sum must explicitly describe a total, never an incremental bonus.
      assert(field!=='components'||o.unit==='total-xp','Component sum requires total unit');
    }
  }
}

function inspectObservation(o, expected, sources) {
  const amount=numeric(o), reasons=[];
  const incompatible=flags.filter(k=>k==='permanent'?o.context[k]===false:o.context[k]===true);
  if(['local-only','remote-only'].includes(o.context.scope)) incompatible.push('scope');
  const unknown=flags.filter(k=>o.context[k]==='unknown');
  if(o.context.scope!==expected.scope) unknown.push('scope');
  if(o.state==='historical-superseded') reasons.push('historical-superseded');
  if(o.unit!==expected.unit) reasons.push('unit-mismatch');
  if(incompatible.length) reasons.push('nonstandard-condition');
  if(unknown.length) reasons.push('condition-incomplete');
  return {
    source:o.source,url:sources[o.source].url,organization:sources[o.source].organization,
    amount, ...(o.components?{components:[...o.components]}:{}),
    unit:o.unit,context:{...o.context},state:o.state,eggEligibility:o.eggEligibility,
    comparableAmount:o.state==='current-review'&&o.unit===expected.unit&&!incompatible.length,
    conditionComplete:o.state==='current-review'&&o.unit===expected.unit&&!incompatible.length&&!unknown.length,
    reasons, incompatible, unknown
  };
}

// Pure comparison; even synthetic fully matching inputs can never admit evidence.
export function compareReviewed(rawBaseline, doc) {
  assert(typeof rawBaseline==='string'&&gitBlob(rawBaseline)===BASE_BLOB,'XP Rev3 baseline digest mismatch');
  const old=validateStrict(JSON.parse(rawBaseline));
  validateReview(doc);
  const counts={multipleAmountMatches:0,insufficient:0,conflictOrAmbiguity:0};
  const discrepancies=[], historicalDifferences=[], rows=[];
  const byKey=new Map(doc.rows.map(r=>[r.action,r]));
  for(const action of actionKeys) {
    const row=byKey.get(action), baseline=actionValue(old.actions[action]), expected=conditions('action:'+action);
    const observations=row.observations.map(o=>inspectObservation(o,expected,doc.sources));
    const numbers=observations.filter(o=>o.comparableAmount);
    const unique=new Set(numbers.map(o=>o.amount));
    const numericDifferences=numbers.filter(o=>o.amount!==baseline.xp);
    const unitDifferences=observations.filter(o=>o.state==='current-review'&&!o.incompatible.length&&o.reasons.includes('unit-mismatch'));
    const eggs=observations.filter(o=>o.state==='current-review'&&!o.incompatible.length&&o.unit===expected.unit&&typeof o.eggEligibility==='boolean');
    const eggDifferences=eggs.filter(o=>o.eggEligibility!==baseline.egg);
    const eggEvidence=eggs.length?eggs.map(o=>({source:o.source,observed:o.eggEligibility,conditionComplete:o.conditionComplete})):[];
    const orgs=new Set(numbers.filter(o=>o.amount===baseline.xp).map(o=>o.organization));
    const excluded=observations.filter(o=>o.reasons.includes('nonstandard-condition'));
    let review='insufficient';
    if(unique.size>1||numericDifferences.length||unitDifferences.length||eggDifferences.length) review='conflictOrAmbiguity';
    else if(orgs.size>=2) review='multipleAmountMatches';
    counts[review]++;
    for(const o of numericDifferences) discrepancies.push({action,field:'xp',old:baseline.xp,observed:o.amount,source:o.source,url:o.url,conditionComplete:o.conditionComplete,meaning:'possible-difference-not-admitted'});
    for(const o of unitDifferences) discrepancies.push({action,field:'unit',old:expected.unit,observed:o.unit,oldXP:baseline.xp,observedXP:o.amount,source:o.source,url:o.url,conditionComplete:false,meaning:'not-normalized'});
    for(const o of eggDifferences) discrepancies.push({action,field:'egg',old:baseline.egg,observed:o.eggEligibility,source:o.source,url:o.url,conditionComplete:o.conditionComplete,meaning:'possible-difference-not-admitted'});
    for(const o of observations.filter(o=>o.state==='historical-superseded'&&o.amount!==baseline.xp)) historicalDifferences.push({action,old:baseline.xp,historical:o.amount,source:o.source,url:o.url});
    rows.push({action,baseline,expected,review,reviewNote:row.reviewNote,observations,eggEvidence,
      completeConditionObservations:observations.filter(o=>o.conditionComplete).length,
      excludedNonstandardObservations:excluded.length,admission:'hold',provisionalUnchanged:baseline.unconfirmed});
  }
  return {
    mode:'review-only',transport:'pinned-manual-review',status:'hold',productionWrite:false,admittedEvidence:false,
    baselineBlob:BASE_BLOB,baselineRevision:old.version,reviewCommit:doc.reviewCommit,reviewDate:doc.reviewDate,
    amountComparison:counts,reviewedActions:rows.length,heldActions:rows.length,provisionalRetained:rows.filter(r=>r.provisionalUnchanged).length,
    completeConditionObservations:rows.reduce((n,r)=>n+r.completeConditionObservations,0),
    discrepancies,historicalDifferences,rows
  };
}

function main() {
  try {
    assert(process.argv.length<=3,'Only optional pinned baseline file accepted');
    const raw=process.argv[2]?readBounded(process.argv[2]).toString('utf8'):BASE_RAW;
    const bytes=readBounded(REVIEW_PATH);
    const output=compareReviewed(raw,parsePinnedReview(bytes));
    console.log(JSON.stringify({...output,reviewSha256:sha256(bytes)}));
    // Successful completion of a diagnostic is not admission. HOLD is expected.
    return 0;
  } catch(e) {
    console.log(JSON.stringify({mode:'review-only',status:'hold',productionWrite:false,admittedEvidence:false,reason:e instanceof Error?e.message.slice(0,200):'Invalid input'}));
    return 2;
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) process.exitCode=main();
