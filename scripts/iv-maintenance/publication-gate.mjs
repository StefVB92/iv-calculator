// B9.4 isolated publication gate. No production transport or credentials.
import {spawnSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import path from 'node:path';
import {runCycle} from './cycle.mjs';
export const GATE_REF='refs/heads/test-i19-iv-b9-gate';
export const GATE_PATH='database-publication-gate.json';
const URL='https://github.com/StefVB92/iv-calculator.git', DBS=['iv','xp','rocket'];
const oid=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const keys=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
export function validateGate(g){
 if(!keys(g,'globalOpen,permitted,schema,sequence')||g.schema!==1||!Number.isSafeInteger(g.sequence)||g.sequence<0||typeof g.globalOpen!=='boolean'||!keys(g.permitted,'iv,rocket,xp')||DBS.some(d=>typeof g.permitted[d]!=='boolean')||(!g.globalOpen&&DBS.some(d=>g.permitted[d])))throw Error('Invalid publication gate');
 return g;
}
export function transitionGate(old,operation,{approved=false,database}={}){
 validateGate(old);if(approved!==true||old.sequence===Number.MAX_SAFE_INTEGER)throw Error('Gate change not authorized');
 const next={schema:1,sequence:old.sequence+1,globalOpen:old.globalOpen,permitted:{...old.permitted}};
 if(operation==='stop'||operation==='open'){
  if(operation==='open'&&old.globalOpen)throw Error('Gate already open');
  next.globalOpen=operation==='open';next.permitted={iv:false,xp:false,rocket:false};
 }else if(operation==='permit'||operation==='revoke'){
  if(!DBS.includes(database)||operation==='permit'&&!old.globalOpen)throw Error('Invalid database authorization');
  next.permitted[database]=operation==='permit';
 }else throw Error('Unknown gate operation');
 return validateGate(next);
}
// Per-execution latch: no stale allow, including a stop followed by a resume.
export function bindGate(readSnapshot,database){
 if(!DBS.includes(database)||typeof readSnapshot!=='function')throw Error('Invalid gate binding');
 let pinned=null,closed=false;
 return ()=>{
  if(closed)return false;
  try{
   const {commit,gate}=readSnapshot();validateGate(gate);
   if(!oid(commit)||!gate.globalOpen||!gate.permitted[database])throw Error('Publication blocked');
   const identity=commit+':'+JSON.stringify(gate);
   if(pinned!==null&&identity!==pinned)throw Error('Gate changed during execution');
   pinned=identity;return true;
  }catch{closed=true;return false}
 };
}
// Every call reads authoritative Git ref, fetches exact ref, and checks head again.
// A network/parse/ref failure closes the per-execution latch; never use cached allow.
export function stagingGateReader(dir,{url=URL,localTest=false}={}){
 const root=realpathSync(dir);
 if(url!==URL){if(localTest!==true||!path.isAbsolute(url))throw Error('Gate remote not allowed');url=realpathSync(url);const r=spawnSync('git',['-C',url,'rev-parse','--is-bare-repository'],{encoding:'utf8'});if(r.status!==0||r.stdout.trim()!=='true')throw Error('Gate test remote must be bare')}
 function git(args){const r=spawnSync('git',['-C',root,...args],{encoding:'utf8',timeout:30000,maxBuffer:2_000_000,env:{...process.env,GIT_TERMINAL_PROMPT:'0'}});if(r.status!==0)throw Error('Gate read failed');return r.stdout}
 if(git(['remote']).trim())throw Error('Configured remotes forbidden');
 function head(){const s=git(['ls-remote','--refs',url,GATE_REF]).trim().split('\t');if(s.length!==2||!oid(s[0])||s[1]!==GATE_REF)throw Error('Gate ref unavailable');return s[0]}
 return ()=>{
  const before=head();git(['fetch','--no-tags','--no-recurse-submodules',url,GATE_REF]);const commit=git(['rev-parse','FETCH_HEAD']).trim();
  if(commit!==before)throw Error('Gate ref changed during fetch');
  const entry=git(['ls-tree',commit,'--',GATE_PATH]).trim();
  if(!/^100644 blob [a-f0-9]{40}\tdatabase-publication-gate\.json$/.test(entry))throw Error('Invalid gate file');
  const raw=git(['show',commit+':'+GATE_PATH]);if(Buffer.byteLength(raw)>4096)throw Error('Oversize gate');
  const gate=validateGate(JSON.parse(raw));if(head()!==commit)throw Error('Gate ref changed during read');return {commit,gate};
 };
}
export function runGuardedIVCycle(args,{readSnapshot}){
 // Do not accept a caller-supplied boolean gate in this adapter.
 return runCycle({...args,readGate:bindGate(readSnapshot,'iv')});
}
