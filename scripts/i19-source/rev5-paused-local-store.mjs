// Local-only exact-lease storage test. No remote, push, credentials, or
// ability to use any production / normal B9 branch.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,realpathSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {LEGACY,MANIFEST,STATE,STATUS} from '../iv-maintenance/core.mjs';
import {AVAILABILITY,verifyPausedPackage,checkPreparedFiles,previewExactRecovery} from './rev5-paused-package.mjs';

export const TEST_REF='refs/heads/test-i19-rev5-paused-storage';
const allowed=p=>[LEGACY,MANIFEST,STATE,STATUS,AVAILABILITY].includes(p)||/^revisions\/(?:[5-9]|[1-9]\d+)-[a-f0-9]{64}\.json$/.test(p)||/^availability-revisions\/[1-9]\d*-[a-f0-9]{64}\.json$/.test(p);
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const need=(v,m)=>{if(!v)throw Error(m)};
export function pausedLocalStore(dir,key,{clock=Date.now}={}){
 const root=realpathSync(dir);
 const git=(args,input,env={})=>{const r=spawnSync('git',['-C',root,...args],{input,encoding:'utf8',timeout:15000,maxBuffer:40_000_000,env:{...process.env,...env}});need(r.status===0,'Local Git operation failed: '+args[0]);return r.stdout;};
 function noRemote(){need(!git(['remote']).trim(),'Remote forbidden in isolated store');}
 noRemote();
 const head=()=>{noRemote();const h=git(['rev-parse',TEST_REF]).trim();need(oid(h),'Invalid isolated ref');return h;};
 function read(h=head()){noRemote();need(oid(h),'Exact local commit required');const files={};for(const l of git(['ls-tree','-rz','--full-tree',h]).split('\0').filter(Boolean)){const m=l.match(/^100644 blob ([0-9a-f]{40})\t([^\n]+)$/);need(m&&allowed(m[2]),'Unsafe local storage path');files[m[2]]=git(['cat-file','blob',m[1]]);}return files;}
 function commit(expected,files,{gate=()=>false,isolated=false}={}){
  need(isolated===true&&typeof gate==='function'&&head()===expected,'Isolated authorization or lease rejected');
  const before=read(expected),now=clock();
  const prior=Object.hasOwn(before,MANIFEST)?verifyPausedPackage(before,key,{now}):null;
  if(!prior)need(Object.keys(before).length===1&&typeof before[LEGACY]==='string','Expected clean legacy-only migration tree');
  const after=checkPreparedFiles(files,key,now,prior?.receipt??null);
  if(prior){
   need(after.availabilityRevision===prior.availabilityRevision+1,'Nonmonotonic availability transaction');
   need(JSON.stringify(after.manifest.availabilityHistory.slice(0,-1))===JSON.stringify(prior.manifest.availabilityHistory),'Availability history changed');
   const contentChanged=after.manifest.version!==prior.manifest.version;
   if(contentChanged)need(after.manifest.version===prior.manifest.version+1&&JSON.stringify(after.manifest.contentHistory.slice(0,-1))===JSON.stringify(prior.manifest.contentHistory),'Content history or revision changed unexpectedly');
   else need(files[LEGACY]===before[LEGACY]&&JSON.stringify(after.manifest.contentHistory)===JSON.stringify(prior.manifest.contentHistory),'Legacy bytes changed without content revision');
   for(const p of Object.keys(before).filter(p=>p.startsWith('revisions/')||p.startsWith('availability-revisions/')))need(files[p]===before[p],'Immutable history changed');
  }else need(after.availabilityRevision===1&&after.manifest.version===5&&files[LEGACY]===before[LEGACY],'Migration must preserve legacy bytes');
  const tmp=mkdtempSync(join(tmpdir(),'iv-paused-index-')),env={GIT_INDEX_FILE:join(tmp,'index'),GIT_AUTHOR_NAME:'I19 Test',GIT_AUTHOR_EMAIL:'i19-test@example.invalid',GIT_COMMITTER_NAME:'I19 Test',GIT_COMMITTER_EMAIL:'i19-test@example.invalid'};
  try{
   git(['read-tree',expected],undefined,env);
   for(const [p,v] of Object.entries(files)){need(allowed(p)&&typeof v==='string','Invalid transaction path');if(v===before[p])continue;const blob=git(['hash-object','-w','--stdin'],v,env).trim();git(['update-index','--add','--cacheinfo',`100644,${blob},${p}`],undefined,env);}
   const tree=git(['write-tree'],undefined,env).trim(),next=git(['commit-tree',tree,'-p',expected,'-m','I19 isolated paused IV package'],undefined,env).trim();
   verifyPausedPackage(read(next),key,{now,expectedReceipt:after.receipt});
   need(git(['rev-parse',next+'^']).trim()===expected,'Not direct successor');
   need(gate()===true,'Stopped immediately before isolated write');checkPreparedFiles(files,key,clock(),prior?.receipt??null);noRemote();
   git(['update-ref',TEST_REF,next,expected]);
   need(head()===next,'Readback head mismatch');verifyPausedPackage(read(next),key,{now:clock(),expectedReceipt:after.receipt});
   return next;
  }finally{rmSync(tmp,{recursive:true,force:true});}
 }
 // Exact-current corruption recovery only. The caller's trusted receipt
 // must come from outside the damaged tree; an older valid tree is never
 // silently overwritten. New direct-successor commit, no force/reset.
 function restoreExact(expected,backup,{expectedReceipt,gate=()=>false,isolated=false}={}){
  need(isolated===true&&typeof gate==='function'&&head()===expected,'Isolated recovery authorization or lease rejected');
  const now=clock();
  need(git(['ls-tree',expected,'--',MANIFEST]).trim()!=='','Cannot recover an unmigrated legacy tree');
  let valid=false;try{verifyPausedPackage(read(expected),key,{now});valid=true;}catch{}
  need(!valid,'Current valid package cannot be replaced by recovery');
  const recovery=previewExactRecovery({backup,key,expectedReceipt,now});
  const tmp=mkdtempSync(join(tmpdir(),'iv-paused-recovery-')),env={GIT_INDEX_FILE:join(tmp,'index'),GIT_AUTHOR_NAME:'I19 Test',GIT_AUTHOR_EMAIL:'i19-test@example.invalid',GIT_COMMITTER_NAME:'I19 Test',GIT_COMMITTER_EMAIL:'i19-test@example.invalid'};
  try{
   git(['read-tree','--empty'],undefined,env);
   for(const [p,v] of Object.entries(recovery.files)){need(allowed(p)&&typeof v==='string','Invalid recovery path');const blob=git(['hash-object','-w','--stdin'],v,env).trim();git(['update-index','--add','--cacheinfo',`100644,${blob},${p}`],undefined,env);}
   const tree=git(['write-tree'],undefined,env).trim(),next=git(['commit-tree',tree,'-p',expected,'-m','I19 isolated exact recovery'],undefined,env).trim();
   verifyPausedPackage(read(next),key,{now,expectedReceipt});
   need(git(['rev-parse',next+'^']).trim()===expected,'Recovery not direct successor');
   need(gate()===true,'Stopped immediately before isolated recovery');noRemote();
   git(['update-ref',TEST_REF,next,expected]);
   need(head()===next,'Recovery readback mismatch');verifyPausedPackage(read(next),key,{now:clock(),expectedReceipt});
   return next;
  }finally{rmSync(tmp,{recursive:true,force:true});}
 }
 return {head,read,commit,restoreExact};
}
