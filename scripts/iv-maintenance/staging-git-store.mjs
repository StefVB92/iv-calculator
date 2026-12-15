// B9 staging transport only. No production ref, workflow, token or default-branch writes.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,realpathSync} from 'node:fs';
import os from 'node:os';import path from 'node:path';
import {verify,validateStrict,sha256,LEGACY,MANIFEST,STATE,STATUS} from './core.mjs';
export const STAGING_REF='refs/heads/test-i19-iv-b9-storage';
const GITHUB='https://github.com/StefVB92/iv-calculator.git';
const isOid=s=>/^[0-9a-f]{40}$/.test(s);
const historical=p=>p.match(/^revisions\/([1-9]\d*)-([a-f0-9]{64})\.json$/);
const managed=p=>[LEGACY,MANIFEST,STATE,STATUS].includes(p)||!!historical(p);
function verifyHistory(files){const seen=new Set();for(const [p,raw] of Object.entries(files)){const m=historical(p);if(!m)continue;const d=validateStrict(JSON.parse(raw));if(d.version!==Number(m[1])||sha256(raw)!==m[2]||seen.has(d.version))throw Error('Historical revision integrity mismatch');seen.add(d.version);}}
export function stagingGitStore(dir,key,{url=GITHUB,localTest=false}={}){
 const root=realpathSync(dir);if(url!==GITHUB){if(localTest!==true||!path.isAbsolute(url))throw Error('Staging remote not allowed');url=realpathSync(url);const bare=spawnSync('git',['-C',url,'rev-parse','--is-bare-repository'],{encoding:'utf8'});if(bare.status!==0||bare.stdout.trim()!=='true')throw Error('Local test remote must be bare');}
 function git(args,input,env={}){const r=spawnSync('git',['-C',root,...args],{input,encoding:'utf8',timeout:60000,maxBuffer:40_000_000,env:{...process.env,GIT_TERMINAL_PROMPT:'0',...env}});if(r.status!==0)throw Error('Staging Git operation failed: '+args[0]);return r.stdout;}
 if(git(['remote']).trim())throw Error('Configured remotes forbidden');
 const remoteHead=()=>{const line=git(['ls-remote','--refs',url,STAGING_REF]).trim().split('\t');if(line.length!==2||!isOid(line[0])||line[1]!==STAGING_REF)throw Error('Missing isolated staging ref');return line[0]};
 const head=()=>{git(['fetch','--no-tags','--no-recurse-submodules',url,STAGING_REF]);const h=git(['rev-parse','FETCH_HEAD']).trim();if(!isOid(h))throw Error('Invalid staging head');return h};
 function tree(h){if(!isOid(h))throw Error('Invalid commit');return new Map(git(['ls-tree','-rz','--full-tree',h]).split('\0').filter(Boolean).map(s=>{const m=s.match(/^([0-7]{6}) (blob|commit) ([0-9a-f]{40})\t([^\n]+)$/);if(!m)throw Error('Unexpected tree entry');return [m[4],{mode:m[1],type:m[2],sha:m[3]}]}));}
 function read(h=head()){const files={};for(const [p,e] of tree(h)){if(p.startsWith('revisions/')&&!historical(p))throw Error('Invalid history path');if(!managed(p))continue;if(e.mode!=='100644'||e.type!=='blob')throw Error('Unexpected managed file mode');files[p]=git(['cat-file','blob',e.sha]);}return files;}
 function commit(h,writes,{activationApproved=false,gate=()=>false}={}){
  if(activationApproved!==true||remoteHead()!==h)throw Error('Staging authorization or lease rejected');const before=read(h);if(!Object.keys(writes).length)return h;
  for(const [p,v] of Object.entries(writes))if(!managed(p)||typeof v!=='string'||historical(p)&&Object.hasOwn(before,p))throw Error('Unsafe staging write');
  const merged={...before,...writes},after=verify(merged,key);verifyHistory(merged);
  if(before[MANIFEST]){const previous=verify(before,key);if(after.manifest.version!==previous.manifest.version){if(after.manifest.version!==previous.manifest.version+1||![LEGACY,MANIFEST,STATE,STATUS,after.manifest.file].every(p=>Object.hasOwn(writes,p))||Object.keys(writes).filter(historical).length!==1)throw Error('Incomplete or nonmonotonic revision transaction');}else if(merged[LEGACY]!==before[LEGACY]||merged[MANIFEST]!==before[MANIFEST]||Object.keys(writes).some(historical))throw Error('Invalid state-only transaction');}
  else if(before[LEGACY]!==merged[LEGACY]||after.manifest.kind!=='migration')throw Error('Invalid staging migration');
  const tmp=mkdtempSync(path.join(os.tmpdir(),'iv-staging-index-')),env={GIT_INDEX_FILE:path.join(tmp,'index'),GIT_AUTHOR_NAME:'IV Calculator Staging',GIT_AUTHOR_EMAIL:'iv-staging@example.invalid',GIT_COMMITTER_NAME:'IV Calculator Staging',GIT_COMMITTER_EMAIL:'iv-staging@example.invalid'};
  try{git(['read-tree',h],undefined,env);for(const [p,v] of Object.entries(writes)){const blob=git(['hash-object','-w','--stdin'],v,env).trim();git(['update-index','--add','--cacheinfo',`100644,${blob},${p}`],undefined,env)}const t=git(['write-tree'],undefined,env).trim();const next=git(['commit-tree',t,'-p',h,'-m','v1.9.8 - IV staging transaction'],undefined,env).trim();
   verify(read(next),key);verifyHistory(read(next));if(git(['rev-parse',next+'^']).trim()!==h)throw Error('Not direct successor');
   const oldTree=tree(h),newTree=tree(next);for(const [p,e] of oldTree)if(!managed(p)&&JSON.stringify(newTree.get(p))!==JSON.stringify(e))throw Error('Unmanaged file changed');for(const p of newTree.keys())if(!managed(p)&&!oldTree.has(p))throw Error('Unmanaged file added');
   if(remoteHead()!==h||gate()!==true)throw Error('Staging lease or stop rejected immediately before write');
   // Exact lease + proven direct child: no history rewrite, even with Git lease option.
   git(['push',`--force-with-lease=${STAGING_REF}:${h}`,url,`${next}:${STAGING_REF}`]);
   if(head()!==next)throw Error('Staging readback head mismatch');verify(read(next),key);verifyHistory(read(next));return next;
  }finally{rmSync(tmp,{recursive:true,force:true})}
 }
 return {head,read,commit};
}
