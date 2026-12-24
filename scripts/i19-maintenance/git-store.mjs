// Ordinary Git transport for I19. No external authority or writing key.
// A trusted workflow must explicitly approve a run; this module never schedules it.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {verifyPausedPackage,checkPreparedFiles,AVAILABILITY} from '../i19-source/rev5-paused-package.mjs';
import * as iv from '../iv-maintenance/core.mjs';
import * as xp from '../xp-maintenance/core.mjs';
import {encodeFile,decodeFile} from './private-files.mjs';

const need=(ok,message)=>{if(!ok)throw Error(message);};
const history=/^(?:revisions|availability-revisions|reports)\/[1-9]\d*-[0-9a-f]{64}\.json$/;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const oid=s=>/^[0-9a-f]{40}$/.test(s);

export function maintenanceGitStore(dir,database,key,{clock=Date.now}={}){
 const isIV=database==='iv';
 need(isIV||database==='xp','Unknown database');
 const core=isIV?iv:xp;
 const ref=isIV?'refs/heads/pokemon-data':'refs/heads/xp-data';
 const fixed=new Set([core.LEGACY,core.STATE,core.MANIFEST,core.STATUS,isIV?AVAILABILITY:xp.LEGACY1]);
 const managed=p=>fixed.has(p)||history.test(p)&&(isIV?!p.startsWith('reports/'):!p.startsWith('availability-revisions/'));
 const git=(args,input,env={})=>execFileSync('git',['-C',dir,...args],{input,encoding:'utf8',timeout:60000,maxBuffer:40_000_000,env:{...process.env,GIT_TERMINAL_PROMPT:'0',...env},stdio:['pipe','pipe','pipe']});
 const remoteHead=()=>{const line=git(['ls-remote','--refs','origin',ref]).trim().split('\t');need(oid(line[0])&&line[1]===ref,'Missing target branch');return line[0];};
 const head=()=>{git(['fetch','--no-tags','origin',ref]);return git(['rev-parse','FETCH_HEAD']).trim();};
 function read(h=head()){
  need(oid(h),'Expected commit hash');const files={};
  for(const entry of git(['ls-tree','-rz','--full-tree',h]).split('\0').filter(Boolean)){
   const tab=entry.indexOf('\t'),path=entry.slice(tab+1);if(!managed(path))continue;
   const match=entry.slice(0,tab).match(/^100644 blob ([0-9a-f]{40})$/);need(match,'Invalid database file mode');
   files[path]=decodeFile(database,path,git(['cat-file','blob',match[1]]),key);
  }
  return files;
 }
 const verify=(files,now)=>isIV?verifyPausedPackage(files,key,{now}):xp.verify(files,key);
 function commit(expected,writes,{activationApproved=false,gate=()=>false}={}){
  need(activationApproved===true&&gate()===true&&remoteHead()===expected,'Disabled or stale maintenance run');
  const before=read(expected),merged={...before,...writes},now=clock();
  for(const [p,value] of Object.entries(writes))need(managed(p)&&typeof value==='string'&&(!history.test(p)||!Object.hasOwn(before,p)||before[p]===value),'Unexpected or immutable database file');
  const changes=Object.entries(writes).filter(([p,v])=>before[p]!==v);
  if(!changes.length)return expected;
  const prior=before[core.MANIFEST]?verify(before,now):null;
  const next=isIV?checkPreparedFiles(writes,key,now,prior?.receipt??null):verify(merged,now);
  if(!prior){
   need(merged[core.LEGACY]===before[core.LEGACY]&&(isIV?next.manifest.version===5&&next.availabilityRevision===1:next.manifest.kind==='migration'),'Migration must preserve current database');
  }else if(isIV){
   const stateOnly=next.availabilityRevision===prior.availabilityRevision;
   if(stateOnly)need(changes.every(([p])=>p===core.STATE||p===core.STATUS),'Invalid IV state-only update');
   else need(next.availabilityRevision===prior.availabilityRevision+1&&same(next.manifest.availabilityHistory.slice(0,-1),prior.manifest.availabilityHistory),'Invalid availability transition');
   const updated=next.manifest.version!==prior.manifest.version;
   need(updated?next.manifest.version===prior.manifest.version+1&&same(next.manifest.contentHistory.slice(0,-1),prior.manifest.contentHistory):merged[core.LEGACY]===before[core.LEGACY]&&same(next.manifest.contentHistory,prior.manifest.contentHistory),'Invalid IV content transition');
  }else{
   const old=prior.manifest.version,n=next.manifest.version;
   const resolutions=prior.record.manualResolutions??[];
   need(same((next.record.manualResolutions??[]).slice(0,resolutions.length),resolutions),'Manual resolution history changed');
   need(n===old?merged[core.LEGACY]===before[core.LEGACY]&&merged[core.MANIFEST]===before[core.MANIFEST]&&!changes.some(([p])=>history.test(p)):n===old+1&&changes.filter(([p])=>history.test(p)).length===2,'Invalid XP content transition');
  }
  if(!isIV)need(merged[xp.LEGACY1]===before[xp.LEGACY1],'Legacy XP schema changed');
  const temp=mkdtempSync(join(tmpdir(),'i19-index-'));
  const env={GIT_INDEX_FILE:join(temp,'index'),GIT_AUTHOR_NAME:'github-actions[bot]',GIT_AUTHOR_EMAIL:'41898282+github-actions[bot]@users.noreply.github.com',GIT_COMMITTER_NAME:'github-actions[bot]',GIT_COMMITTER_EMAIL:'41898282+github-actions[bot]@users.noreply.github.com'};
  try{
   git(['read-tree',expected],undefined,env);
   for(const [p,v] of changes){const blob=git(['hash-object','-w','--stdin'],encodeFile(database,p,v,key),env).trim();git(['update-index','--add','--cacheinfo',`100644,${blob},${p}`],undefined,env);}
   const tree=git(['write-tree'],undefined,env).trim();
   const commit=git(['commit-tree',tree,'-p',expected,'-m',`Update ${database.toUpperCase()} database`],undefined,env).trim();
   verify(read(commit),now);
   need(gate()===true&&remoteHead()===expected,'Paused or concurrent update');
   if(isIV)checkPreparedFiles(writes,key,clock(),prior?.receipt??null);
   // Ordinary direct fast-forward; a competing successor causes rejection.
   git(['push','origin',`${commit}:${ref}`]);
   const actual=head();need(actual===commit,'Database advanced after push; inspect latest');verify(read(actual),clock());
   return commit;
  }finally{rmSync(temp,{recursive:true,force:true});}
 }
 return {head,read,commit};
}
