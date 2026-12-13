// Private runner; never writes into a repository or publishes data.
// node scripts/rocket/private-check.mjs <command> <private-directory> <local-IV-DB> [args]
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {SOURCE,initialState,validateState,check,approve,recover} from './engine.mjs';
import {verifySource} from './source-verification.mjs';
import {controlCycle} from './control-cycle.mjs';
const [command,dirArg,ivPath,...args]=process.argv.slice(2);
const fail=m=>{throw Error(m)};
const root=await fs.realpath(fileURLToPath(new URL('../../',import.meta.url)));
const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
let lock,dir,locked=false;
try{
 if(!['init','enable','pause','check','check-now','daily-test','approve','recover','status'].includes(command)||!dirArg||!ivPath)fail('Invalid command');
 // Restrict output to an explicitly created private directory under OS temp, not this checkout.
 const temp=await fs.realpath(os.tmpdir());const candidate=path.resolve(dirArg);
 if(!inside(candidate,temp)||candidate===temp||inside(candidate,root))fail('Choose a private subdirectory of OS temp');
 if(command==='init')await fs.mkdir(candidate,{mode:0o700});
 dir=await fs.realpath(candidate);if(!inside(dir,temp)||inside(dir,root)||dir!==candidate)fail('Invalid private directory');
 const st=await fs.lstat(dir);if(!st.isDirectory()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))fail('Directory must be owner-only');
 lock=path.join(dir,'.lock');await fs.mkdir(lock,{mode:0o700});locked=true;
 const statePath=path.join(dir,'state.json');
 const iv=JSON.parse(await fs.readFile(ivPath,'utf8'));
 let s;if(command==='init')s=initialState();else{const file=await fs.lstat(statePath);if(!file.isFile()||file.isSymbolicLink()||(file.mode&0o077)!==0)fail('Invalid state file');s=JSON.parse(await fs.readFile(statePath,'utf8'))}
 validateState(s,iv);let status=command,publication='none';
 const now=new Date().toISOString();
 const read=async(name,max)=>{
  if(!['manifest.json','rocket_lineups.json'].includes(name))fail('Invalid endpoint');
  const res=await fetch(new URL(name,SOURCE),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Accept:'application/json'}});
  if(!res.ok||!res.body)fail('HTTP failure');
  const declared=Number(res.headers.get('content-length'));if(declared>max)fail('Body too large');
  const chunks=[];let size=0;const reader=res.body.getReader();
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)fail('Body too large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
  const bytes=Buffer.concat(chunks);return {bytes,size,text:new TextDecoder('utf-8',{fatal:true}).decode(bytes)};
 };
 const upstreamRead=async(url,max)=>{
  // No credentials; GitHub public logs use a short-lived redirect.
  const u=new URL(url);if(u.origin!=='https://api.github.com'||!u.pathname.startsWith('/repos/pokelitee/leak-duck/actions/'))fail('Invalid upstream URL');
  const res=await fetch(u,{redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
  if(!res.ok)throw Object.assign(Error('Upstream HTTP failure'),{httpStatus:res.status});if(!res.body)fail('Missing upstream body');
  const reader=res.body.getReader(),chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)fail('Upstream response too large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
  return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
 };
 if(command==='enable'||command==='pause')s={...s,control:{...s.control,enabled:command==='enable'}};
 else if(command==='check'||command==='check-now'){const r=await check(s,iv,{read,digest:b=>crypto.createHash('sha256').update(b.bytes).digest('hex'),verify:clock=>verifySource(upstreamRead,clock),now,force:command==='check-now'});s=r.state;status=r.status}
 else if(command==='daily-test'){
  // Explicit local test command only, no automatic approval or publication.
  const r=await controlCycle(s,iv,{trigger:'daily',automationApproved:true,read,digest:b=>crypto.createHash('sha256').update(b.bytes).digest('hex'),verify:clock=>verifySource(upstreamRead,clock),now});
  // Do not turn the test command into an approval path for live revisions.
  if(r.publication==='approved-candidate')fail('Daily test cannot approve a revision');
  s=r.state;status=r.status;publication=r.publication;
 }
 else if(command==='approve')s=approve(s,iv,{revision:Number(args[0]),sourceHash:args[1],now});
 else if(command==='recover')s=recover(s,iv,{revision:Number(args[0]),now});
 validateState(s,iv);
 if(command!=='status'){
  const tmp=path.join(dir,'.state-'+crypto.randomUUID());let f;
  try{f=await fs.open(tmp,'wx',0o600);await f.writeFile(JSON.stringify(s));await f.sync();await f.close();f=null;await fs.rename(tmp,statePath);const d=await fs.open(dir,'r');try{await d.sync()}finally{await d.close()}}finally{if(f)await f.close();await fs.unlink(tmp).catch(()=>{})}
 }
 // No lineup details, Pokémon names or payloads are emitted.
 console.log(JSON.stringify({status,publication,lastDailyAttemptAt:s.lastDailyAttemptAt??null,enabled:s.control.enabled,revision:s.current?.revision??null,pendingRevision:s.pending?.revision??null,pendingHash:s.pending?.sourceHash??null,reviewedChanges:s.control.reviewedChanges,lastApiCheck:s.lastApiCheck,sourceChangedAt:s.sourceChangedAt,sourceLastVerified:s.sourceVerification?.verifiedAt??null,sourceVerificationMethod:s.sourceVerification?.method??null,consecutiveFailures:s.consecutiveFailures}));
 if(status==='rejected')process.exitCode=2;
}catch{console.error('Private Rocket operation failed; inspect configuration and local state.');process.exitCode=1}
finally{if(locked)await fs.rmdir(lock).catch(()=>{})}
