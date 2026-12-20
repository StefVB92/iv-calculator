// Adapted pure IV B9.4 gate, isolated XP execution. No network.
export const GATE_REF='refs/heads/test-i19-xp-c9-gate';
export const GATE_PATH='database-publication-gate.json';
const DBS=['iv','xp','rocket'];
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
