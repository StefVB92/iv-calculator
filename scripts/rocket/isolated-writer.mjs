// E2 isolated local Git publication writer. No network or production deployment.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {planPublication,verifyPackage,TARGET} from './publication.mjs';
import {validateManifest} from './contract.mjs';
const REF='refs/heads/'+TARGET;
const MARKER='rocket-e2-local-only';
const fail=m=>{throw Error(m)};
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const payloadPath=x=>/^revisions\/[1-9]\d*-[0-9a-f]{64}\.json$/.test(x);
const permitted=x=>x==='manifest.json'||payloadPath(x);
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('GIT_')));
Object.assign(env,{GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:os.platform()==='win32'?'NUL':'/dev/null',GIT_TERMINAL_PROMPT:'0',GIT_AUTHOR_NAME:'Rocket isolated test',GIT_AUTHOR_EMAIL:'rocket-test@example.invalid',GIT_COMMITTER_NAME:'Rocket isolated test',GIT_COMMITTER_EMAIL:'rocket-test@example.invalid'});
function run(dir,args,input,extra={}){
 const r=spawnSync('git',['-C',dir,...args],{env:{...env,...extra},input,encoding:'utf8',maxBuffer:12_000_000,timeout:15000});
 if(r.error||r.status!==0)fail('Isolated Git command failed: '+args[0]);
 return r.stdout;
}
const command=(dir,args,input,extra)=>run(dir,args,input,extra).trim();
function privateLocation(dir){
 const temp=fs.realpathSync(os.tmpdir()),p=path.resolve(dir);
 if(!p.startsWith(temp+path.sep)||p===temp||fs.realpathSync(path.dirname(p))!==path.dirname(p))fail('Choose a local temporary repository');
 return p;
}
function checkedRepo(dir){
 const p=privateLocation(dir),st=fs.lstatSync(p);
 if(!st.isDirectory()||st.isSymbolicLink()||fs.realpathSync(p)!==p||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))fail('Unsafe isolated repository');
 const marker=path.join(p,MARKER),m=fs.lstatSync(marker);
 if(!m.isFile()||m.isSymbolicLink()||fs.readFileSync(marker,'utf8')!=='E2 local only\n')fail('Not an initialized isolated test repository');
 if(command(p,['rev-parse','--is-bare-repository'])!=='true'||command(p,['remote'])!==''||command(p,['symbolic-ref','HEAD'])!==REF)fail('Not an isolated local target');
 if(command(p,['for-each-ref','--format=%(refname)'])!==REF)fail('Unexpected repository refs');
 // Never use a Git repository with external object stores or a receive hook.
 if(fs.existsSync(path.join(p,'objects','info','alternates')))fail('External objects not permitted');
 return p;
}
export function initIsolatedTarget(dir){
 const p=privateLocation(dir);
 fs.mkdirSync(p,{mode:0o700});
 run(p,['init','--bare','--object-format=sha1','--initial-branch='+TARGET]);
 fs.writeFileSync(path.join(p,MARKER),'E2 local only\n',{flag:'wx',mode:0o600});
 const empty=command(p,['mktree'],'');
 const head=command(p,['commit-tree',empty,'-m','Initialize isolated Rocket target']);
 run(p,['update-ref',REF,head,'0'.repeat(40)]);
 checkedRepo(p);return head;
}
function headAt(dir){const head=command(dir,['rev-parse','--verify',REF+'^{commit}']);if(!sha(head))fail('Invalid Git head');return head}
export function isolatedHead(dir){return headAt(checkedRepo(dir))}
function readTree(dir,head,iv){
 const rows=run(dir,['ls-tree','-rz','--full-tree',head]).split('\0').filter(Boolean);
 const paths=new Map();
 for(const row of rows){
  const m=row.match(/^100644 blob ([a-f0-9]{40})\t([^\n]+)$/);
  if(!m||!permitted(m[2])||paths.has(m[2]))fail('Unexpected file in target');
  paths.set(m[2],m[1]);
 }
 if(paths.size===0)return {previous:null,paths};
 if(!paths.has('manifest.json'))fail('Missing target manifest');
 const manifest=validateManifest(JSON.parse(run(dir,['cat-file','blob',paths.get('manifest.json')])),iv);
 if(!paths.has(manifest.file))fail('Missing target payload');
 const payload=run(dir,['cat-file','blob',paths.get(manifest.file)]);
 verifyPackage(manifest,payload,iv);
 return {previous:{manifest,payload},paths};
}
export function readIsolatedTarget(dir,iv){const p=checkedRepo(dir),head=headAt(p);return {head,...readTree(p,head,iv)}}
// Actual local compare-and-swap. Objects may be unreachable after a rejected lease; refs never partially update.
export function writeIsolatedTarget({dir,expectedHead,state,iv,now,activationApproved=false,revisionApproved=false,recoveryApproved=false}){
 const p=checkedRepo(dir),actualHead=headAt(p);
 if(!sha(expectedHead)||actualHead!==expectedHead)fail('Target head changed');
 const {previous,paths}=readTree(p,actualHead,iv);
 const plan=planPublication({state,iv,now,previous,expectedHead,actualHead,target:TARGET,activationApproved,revisionApproved,recoveryApproved});
 if(plan.status==='unchanged')return {status:'unchanged',head:actualHead};
 const work=fs.mkdtempSync(path.join(os.tmpdir(),'rocket-e2-index-'));
 try{
  const extra={GIT_INDEX_FILE:path.join(work,'index')};
  run(p,['read-tree',actualHead],undefined,extra);
  for(const [name,content] of Object.entries(plan.files)){
   if(!permitted(name)||typeof content!=='string')fail('Invalid write plan');
   if(payloadPath(name)&&paths.has(name))fail('Immutable revision path already exists');
   const blob=command(p,['hash-object','-w','--stdin'],content);
   if(!sha(blob))fail('Invalid blob');
   run(p,['update-index','--add','--cacheinfo','100644,'+blob+','+name],undefined,extra);
  }
  const tree=command(p,['write-tree'],undefined,extra);
  const next=command(p,['commit-tree',tree,'-p',actualHead,'-m','Rocket isolated database revision']);
  const after=readTree(p,next,iv);
  for(const [name,oid] of paths)if(name!=='manifest.json'&&after.paths.get(name)!==oid)fail('Historical payload changed');
  if(after.paths.size!==paths.size+Object.keys(plan.files).filter(name=>!paths.has(name)).length)fail('Unexpected new files');
  run(p,['update-ref',REF,next,expectedHead]);
  return {status:'written',head:next,version:after.previous.manifest.version};
 }finally{fs.rmSync(work,{recursive:true,force:true})}
}
