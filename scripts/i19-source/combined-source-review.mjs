// D9.1 diagnostic orchestration only. The three adapters are separate processes;
// no candidate construction, admission, writer, current-trust change or schedule.
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {statSync} from 'node:fs';

const here=name=>fileURLToPath(new URL(name,import.meta.url));
const IV_BLOB='5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab';
const XP_BLOB='90da60bac30a2485ddefdf4a8e5d3c42cb576c40';
const IV_COMMIT='175bbf4794ca925842c0f65d02f71ffd24e22a1d';
const GM_BLOB='44ac91a859bf300cbabef8d23b71058adca07ffb';
const CPM_BLOB='2935ecf78fece4e088c1717d730afd2d66145b3c';
const LICENSE_BLOB='19295f2ae4280e78e4ac77cd70cbcb6089dd3f6e';
const REVIEW_SHA='7c207f8c0b6a7e7b756a31c5a0d55deb989a33bbce79eaa23c88261f80c3541d';
const LEV_URL='https://leekduck.com/references/trainer-levels/';
const ACTION_BASELINE_SHA='61e54db73d35c188143444819b8a3add21cf664c0e94b82decce2571e0d5a08b';
const HEX64=/^[a-f0-9]{64}$/;
const maxOutput=512_000;
const maxError=32_000;
const MAX_INPUT=4_000_000;
const need=(v,m)=>{if(!v)throw Error(m)};
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const array=a=>Array.isArray(a);
const sameKeys=(o,ks)=>object(o)&&Object.keys(o).sort().join(',')===[...ks].sort().join(',');
const fail=(key,kind,reason)=>({key,state:'source-error',comparisonComplete:false,admission:'hold',kind,reason});
const safeReason=x=>typeof x==='string'?x.replace(/[\x00-\x1f\x7f]/g,' ').slice(0,240):'adapter did not provide a reason';
const noAuthority=r=>r.mode==='review-only'&&r.productionWrite===false&&r.admittedEvidence===false&&['database','candidate','writes','writerToken'].every(k=>!Object.hasOwn(r,k));
const hash=x=>typeof x==='string'&&HEX64.test(x);
function guardFile(path){const s=statSync(path);need(s.isFile()&&s.size>0&&s.size<=MAX_INPUT,'Missing or invalid input file');}
function guardDir(path){need(statSync(path).isDirectory(),'Missing source checkout');}

export function makePlan(mode,paths){
  need(mode==='live-pinned'||mode==='fixture','Unknown diagnostic mode');
  const required=mode==='live-pinned'?3:6;
  need(array(paths)&&paths.length===required&&paths.every(x=>typeof x==='string'&&x.length>0),'Invalid input arguments');
  const [iv,xp,...rest]=paths.map(x=>resolve(x));
  const live=mode==='live-pinned';
  return [
    {key:'iv',command:process.execPath,args:[here('./iv-source-compare.mjs'),live?'--git':'--files',iv,...rest.slice(0,live?1:3)],files:[iv,...(live?[]:rest.slice(0,3))],dirs:live?[rest[0]]:[],timeout:90000,transport:live?'pinned-git-checkout':'pinned-bytes'},
    {key:'xp-levels',command:'python3',args:[here('./leekduck-levels.py'),'--baseline',xp,...(live?['--live']:['--html',rest[3]])],files:[xp,...(live?[]:[rest[3]])],dirs:[],timeout:45000,transport:live?'https':'local-fixture'},
    {key:'xp-actions',command:process.execPath,args:[here('./xp-action-compare.mjs'),xp],files:[xp],dirs:[],timeout:30000,transport:'pinned-manual-review'}
  ];
}

// Only the fixed commands above enter the real runner. Do not copy secret-bearing
// workflow environment variables to the child. No shell, retry, or shared state.
function childEnv(){
  const env={};
  for(const name of ['PATH','HOME','USERPROFILE','SystemRoot','WINDIR','TEMP','TMP','TMPDIR','LANG','LC_ALL','TZ']) {
    if(typeof process.env[name]==='string')env[name]=process.env[name];
  }
  return {...env,PYTHONDONTWRITEBYTECODE:'1',GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_NOSYSTEM:'1',GIT_NO_REPLACE_OBJECTS:'1'};
}
export function runChild(spec,{launcher=spawn}={}){
  return new Promise(resolveResult=>{
    try{for(const f of spec.files)guardFile(f);for(const d of spec.dirs)guardDir(d);}
    catch{return resolveResult({problem:'input-unavailable'});}
    let proc;
    try{proc=launcher(spec.command,spec.args,{shell:false,stdio:['ignore','pipe','pipe'],env:childEnv()});}
    catch{return resolveResult({problem:'spawn-error'});}
    let finished=false,problem=null,bytes=0,errBytes=0,chunks=[],timer;
    const finish=v=>{if(finished)return;finished=true;clearTimeout(timer);resolveResult(v);};
    const stop=why=>{if(finished)return;problem=why;try{proc.kill('SIGKILL')}catch{};finish({problem:why});};
    timer=setTimeout(()=>stop('timeout'),spec.timeout);
    proc.stdout.on('data',chunk=>{
      if(finished)return;bytes+=chunk.length;
      if(bytes>maxOutput)return stop('output-limit');
      chunks.push(chunk);
    });
    proc.stderr.on('data',chunk=>{if(finished)return;errBytes+=chunk.length;if(errBytes>maxError)stop('stderr-limit');});
    proc.on('error',()=>stop('spawn-error'));
    proc.on('close',(code,signal)=>{
      if(finished)return;
      if(problem||signal||!int(code,0,255))return finish({problem:problem??'process-terminated'});
      // Stderr is intentionally not exposed. Decode stdout strictly; no mixed log text.
      try{finish({code,stdout:new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))});}
      catch{finish({problem:'invalid-encoding'});}
    });
  });
}
function inspectIV(r,spec,code){
  need(r.status==='hold'&&r.transport===spec.transport&&r.baselineRevision===4,'IV mode/baseline');
  need(r.releaseVerified===false&&r.cpmChangeVerified===false&&r.sourceRightsVerified===false,'IV authority assertion');
  const p=r.sourcePin;
  need(p?.repository==='https://github.com/pvpoke/pvpoke'&&p?.commit===IV_COMMIT&&p?.gameMasterBlob===GM_BLOB&&p?.cpmsBlob===CPM_BLOB&&p?.licenseBlob===LICENSE_BLOB&&p?.baselineBlob===IV_BLOB&&p?.baselineCommit==='1096d2273bc919d7d11f9025c1b4c2946e2b138d','IV pin mismatch');
  need(sameKeys(r.artifactSha256,['gameMaster','cpms','license'])&&Object.values(r.artifactSha256).every(hash),'IV receipt');
  const c=r.coverage,d=r.delta,fields=['additions','shadow','changes','removals','anomalies'];
  need(object(c)&&['groups','forms','megaForms'].every(k=>int(c[k],1,10000))&&c.appCpmCount===99&&int(c.matchingCpmCount,0,99),'IV coverage');
  need(object(d)&&fields.every(k=>array(d[k])&&d[k].every(x=>typeof x==='string'))&&typeof d.cpmChanged==='boolean','IV delta');
  need(array(r.details)&&array(r.shadowDetails)&&array(r.cpmDifferences)&&array(r.requiredReleaseEvidence)&&c.matchingCpmCount===99-r.cpmDifferences.length&&r.requiresIndependentCpmEvidence===d.cpmChanged,'IV details');
  need(d.cpmChanged===(r.cpmDifferences.length>0)&&JSON.stringify(r.requiredReleaseEvidence)===JSON.stringify([...d.additions,...d.shadow]),'IV inconsistent release/CPM delta');
  const changed=fields.some(k=>d[k].length>0)||d.cpmChanged||r.details.length>0||r.shadowDetails.length>0;
  if(r.comparison==='matches-baseline'){
    need(code===0&&!changed&&c.groups===955&&c.forms===1069&&c.megaForms===64&&c.matchingCpmCount===99,'IV inconsistent match');
    return 'matches-baseline';
  }
  need(r.comparison==='differences-detected'&&code===2,'IV inconsistent outcome');
  return 'review-required';
}
function inspectLevels(r,spec,code){
  need(r.transport===spec.transport&&r.source===LEV_URL&&r.attribution==='Data provided by Leek Duck'&&r.baselineBlob===XP_BLOB&&hash(r.artifactSha256),'XP level identity');
  need(sameKeys(r.matches,['levels','increments','tasks'])&&int(r.matches.levels,0,80)&&int(r.matches.increments,0,80)&&int(r.matches.tasks,0,40)&&array(r.differences),'XP level coverage');
  const complete=r.matches.levels===80&&r.matches.increments===80&&r.matches.tasks===40;
  if(r.status==='matches-baseline'){
    need(code===0&&complete&&r.differences.length===0,'XP level inconsistent match');return 'matches-baseline';
  }
  need(r.status==='hold'&&code===2&&r.differences.length>0,'XP level inconsistent outcome');
  return 'review-required';
}
function inspectActions(r,spec,code){
  need(code===0&&r.status==='hold'&&r.transport===spec.transport&&r.baselineRevision===3&&r.baselineBlob===XP_BLOB&&r.reviewSha256===REVIEW_SHA,'XP actions identity');
  const counts=r.amountComparison,categories=['multipleAmountMatches','insufficient','conflictOrAmbiguity'];
  need(sameKeys(counts,categories)&&categories.every(k=>int(counts[k],0,73))&&Object.values(counts).reduce((a,b)=>a+b,0)===73,'XP actions counts');
  need(r.reviewedActions===73&&r.heldActions===73&&array(r.rows)&&r.rows.length===73&&new Set(r.rows.map(x=>x.action)).size===73&&r.rows.every(x=>typeof x.action==='string'&&x.admission==='hold'&&categories.includes(x.review)&&object(x.baseline)&&typeof x.baseline.unconfirmed==='boolean'&&x.provisionalUnchanged===x.baseline.unconfirmed),'XP action coverage/admission');
  const baselineDigest=createHash('sha256').update(JSON.stringify(r.rows.map(x=>({action:x.action,baseline:{xp:x.baseline.xp,egg:x.baseline.egg,unconfirmed:x.baseline.unconfirmed}})))).digest('hex');
  need(baselineDigest===ACTION_BASELINE_SHA,'XP action baseline row mismatch');
  need(categories.every(k=>r.rows.filter(x=>x.review===k).length===counts[k]),'XP amount coverage inconsistency');
  need(r.provisionalRetained===7&&r.rows.filter(x=>x.provisionalUnchanged===true).length===7&&array(r.discrepancies)&&array(r.historicalDifferences)&&int(r.completeConditionObservations,0,2000),'XP provisional/evidence inconsistency');
  return 'review-required';
}

export function classify(spec,result){
  if(!object(result))return fail(spec.key,'runner-error','Invalid runner response');
  if(result.problem)return fail(spec.key,'runner-error',safeReason(result.problem));
  if(typeof result.stdout!=='string'||result.stdout.length>maxOutput||!int(result.code,0,255))return fail(spec.key,'runner-error','Invalid bounded process response');
  let r;
  try{r=JSON.parse(result.stdout);}catch{return fail(spec.key,'invalid-report','Invalid JSON from adapter');}
  if(!object(r))return fail(spec.key,'invalid-report','Expected one report object');
  if(r.mode==='review-only'&&r.productionWrite===false&&r.status==='hold'&&typeof r.reason==='string'&&result.code===2&&r.admittedEvidence!==true)return fail(spec.key,'adapter-error',safeReason(r.reason));
  try{
    need(noAuthority(r),'Missing or unsafe review flags');
    const state=spec.key==='iv'?inspectIV(r,spec,result.code):spec.key==='xp-levels'?inspectLevels(r,spec,result.code):spec.key==='xp-actions'?inspectActions(r,spec,result.code):null;
    need(state,'Unknown adapter');
    return {key:spec.key,state,comparisonComplete:true,admission:'hold',report:r};
  }catch(e){return fail(spec.key,'invalid-report',safeReason(e.message));}
}

export async function collect(mode,paths,{runner=runChild}={}){
  const plan=makePlan(mode,paths);
  // Start all independent checks. A rejected/failed child only invalidates its own
  // report; even a shared XP baseline failure cannot suppress the IV result.
  const checks=await Promise.all(plan.map(async spec=>{
    try{return classify(spec,await runner(spec));}
    catch{return fail(spec.key,'runner-error','Adapter runner threw');}
  }));
  const by=Object.fromEntries(checks.map(c=>[c.key,c]));
  const db=(ids)=>{
    const entries=ids.map(id=>by[id]);
    return {comparisonState:entries.some(c=>!c.comparisonComplete)?'incomplete':entries.some(c=>c.state==='review-required')?'review-required':'matches-baseline',admission:'hold',checks:ids};
  };
  return {schema:1,mode:'review-only',transport:mode,status:'hold',executionComplete:checks.every(c=>c.comparisonComplete),productionWrite:false,admittedEvidence:false,
    databases:{iv:db(['iv']),xp:db(['xp-levels','xp-actions'])},checks};
}
function summary(r){
  return {...r,checks:r.checks.map(c=>{
    if(!c.report)return c;
    const {report,...base}=c;
    if(c.key==='xp-actions'){
      const {rows,...rest}=report;return {...base,report:rest};
    }
    return c;
  })};
}
// Compact log-only representation, with exact current discrepancy rows; full
// report remains stdout of the diagnostic and contains the existing review rows.
export {summary as summarize};
async function main(){
  try{
    const [arg,...paths]=process.argv.slice(2);
    const mode=arg==='--live-pinned'?'live-pinned':arg==='--fixture'?'fixture':null;
    const report=await collect(mode,paths);
    console.log(JSON.stringify(report));
    return report.executionComplete?0:2;
  }catch{
    console.log(JSON.stringify({schema:1,mode:'review-only',status:'hold',executionComplete:false,productionWrite:false,admittedEvidence:false,reason:'Invalid diagnostic arguments'}));return 2;
  }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)process.exitCode=await main();
