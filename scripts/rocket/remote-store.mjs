// Remote state and public database share one fast-forward commit.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {validatePayload} from './contract.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {verifyPackage} from './publication.mjs';
import {openState,STATE_FILE} from './system-transaction.mjs';
export const MARKER='Rocket database storage v1\n';
export const MARKER_FILE='ROCKET-DATA.txt';
const permitted=p=>p===MARKER_FILE||p===STATE_FILE||p==='manifest.json'||/^revisions\/[1-9]\d*-[0-9a-f]{64}\.json$/.test(p);
const sha=s=>/^[0-9a-f]{40}$/.test(s);
export function remoteStore({dir,remote,ref,iv,key}){
 if(!/^refs\/heads\/(rocket-data|test-v1\.9\.7-rocket-runner-local)$/.test(ref))throw Error('Target not allowed');
 const git=(args,input,env={})=>{
  const r=spawnSync('git',['-C',dir,...args],{input,encoding:'utf8',timeout:45000,maxBuffer:24_000_000,env:{...process.env,...env}});
  if(r.error||r.status!==0)throw Error('Git operation failed: '+args[0]);
  return r.stdout;
 };
 if(git(['remote','get-url','origin']).trim()!==remote)throw Error('Unexpected origin');
 function head(){git(['fetch','--no-tags','--depth=1','origin',ref]);const h=git(['rev-parse','FETCH_HEAD']).trim();if(!sha(h))throw Error('Invalid head');return h}
 function read(h){
  const entries=new Map();
  for(const row of git(['ls-tree','-rz','--full-tree',h]).split('\0').filter(Boolean)){
   const m=row.match(/^100644 blob ([0-9a-f]{40})\t([^\n]+)$/);
   if(!m||!permitted(m[2])||entries.has(m[2]))throw Error('Unexpected storage file');
   entries.set(m[2],m[1]);
  }
  const blob=p=>git(['cat-file','blob',entries.get(p)]);
  if(!entries.has(MARKER_FILE)||blob(MARKER_FILE)!==MARKER)throw Error('Wrong storage target');
  if(entries.size===1)return {entries,record:null,previous:null};
  if(!entries.has(STATE_FILE)||!entries.has('manifest.json'))throw Error('Incomplete storage');
  const manifest=JSON.parse(blob('manifest.json'));
  if(!entries.has(manifest.file))throw Error('Missing payload');
  const payload=blob(manifest.file);verifyPackage(manifest,payload,iv);
  function readRevision(revision){
   if(!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid historical revision');
   const names=[...entries.keys()].filter(p=>p.startsWith('revisions/'+revision+'-'));
   if(names.length!==1)throw Error('Missing or ambiguous historical payload');
   const text=blob(names[0]),hash=createHash('sha256').update(text).digest('hex');
   if(Buffer.byteLength(text)>2_000_000||names[0]!=='revisions/'+revision+'-'+hash+'.json')throw Error('Historical integrity mismatch');
   const p=JSON.parse(text);
   if(p.schema!==2)throw Error('Historical package is not independent');
   return validatePayload({schema:2,version:revision,minIvVersion:p.catalog?.version},text);
  }
  return {entries,record:openState(blob(STATE_FILE),key,iv),previous:{manifest,payload},readRevision};
 }
 function commit(h,files){
  if(!Object.keys(files).length)return h;
  const before=read(h),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-index-'));
  const env={GIT_INDEX_FILE:path.join(tmp,'index'),GIT_AUTHOR_NAME:'IV Calculator Rocket',GIT_AUTHOR_EMAIL:'rocket@example.invalid',GIT_COMMITTER_NAME:'IV Calculator Rocket',GIT_COMMITTER_EMAIL:'rocket@example.invalid'};
  try{
   git(['read-tree',h],undefined,env);
   for(const [p,v] of Object.entries(files)){
    if(!permitted(p)||p===MARKER_FILE||typeof v!=='string'||p.startsWith('revisions/')&&before.entries.has(p))throw Error('Unsafe storage write');
    const blob=git(['hash-object','-w','--stdin'],v,env).trim();
    git(['update-index','--add','--cacheinfo','100644,'+blob+','+p],undefined,env);
   }
   const tree=git(['write-tree'],undefined,env).trim(),next=git(['commit-tree',tree,'-p',h,'-m','Rocket database control'],undefined,env).trim();
   const after=read(next);
   for(const [p,oid] of before.entries)if(p!==STATE_FILE&&p!=='manifest.json'&&after.entries.get(p)!==oid)throw Error('Historical payload changed');
   if(git(['rev-parse',next+'^']).trim()!==h)throw Error('Not direct successor');
   git(['push','--porcelain','--force-with-lease='+ref+':'+h,'origin',next+':'+ref]);
   if(head()!==next)throw Error('Remote readback differs; inspect latest state before retry');
   return next;
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 }
 return {head,read,commit};
}
