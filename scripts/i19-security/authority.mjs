// D9.2 LOCAL PROOF ONLY. No GitHub network, token, endpoint or production writer.
// This models a trusted server, with an atomic Git ref transaction. GitHub's
// rulesets are a separate real-host boundary; do not infer equivalent behavior.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import os from 'node:os';import path from 'node:path';
import * as iv from '../iv-maintenance/core.mjs';
import * as xp from '../xp-maintenance/core.mjs';
import {BASE_RAW,LEGACY1_RAW} from '../xp-maintenance/contract.mjs';
const dbs=['iv','xp'], cores={iv,xp}, zero='0'.repeat(40);
const gateRef='refs/heads/isolated-gate', ref=d=>'refs/heads/isolated-'+d;
const ok=(v,m)=>{if(!v)throw Error(m)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const oid=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const validKey=k=>Buffer.isBuffer(k)&&k.length===32;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const env={...process.env,GIT_AUTHOR_NAME:'Isolated security proof',GIT_AUTHOR_EMAIL:'local@example.invalid',GIT_COMMITTER_NAME:'Isolated security proof',GIT_COMMITTER_EMAIL:'local@example.invalid',GIT_TERMINAL_PROMPT:'0'};
export function createLocalAuthority({ivRaw,ivBlob,now=Date.now(),keys}){
 ok(validKey(keys?.iv)&&validKey(keys?.xp)&&!keys.iv.equals(keys.xp),'Distinct IV and XP test keys required');
 const activeKeys={iv:Buffer.from(keys.iv),xp:Buffer.from(keys.xp)};
 const root=mkdtempSync(path.join(os.tmpdir(),'i19-d92-server-'));
 const tokens=new Map();let closed=false;
 function git(args,input,extra={}){ok(!closed,'Server closed');const r=spawnSync('git',['-C',root,...args],{input,encoding:'utf8',timeout:30000,maxBuffer:40_000_000,env:{...env,...extra}});ok(r.status===0,'Local Git transaction rejected: '+args[0]);return r.stdout;}
 const head=r=>git(['rev-parse','--verify',r]).trim();
 function commitTree(parent,writes){const tmp=mkdtempSync(path.join(os.tmpdir(),'i19-d92-index-')),e={GIT_INDEX_FILE:path.join(tmp,'index')};try{
  if(parent)git(['read-tree',parent],undefined,e);else git(['read-tree','--empty'],undefined,e);
  for(const [p,v] of Object.entries(writes)){const blob=git(['hash-object','-w','--stdin'],v,e).trim();git(['update-index','--add','--cacheinfo',`100644,${blob},${p}`],undefined,e);}
  const tree=git(['write-tree'],undefined,e).trim();return git(['commit-tree',tree,...(parent?['-p',parent]:[]),'-m','I19 D9.2 isolated transaction'],undefined,e).trim();
 }finally{rmSync(tmp,{recursive:true,force:true})}}
 function files(h){ok(oid(h),'Invalid object identity');const rows=git(['ls-tree','-rz','--full-tree',h]).split('\0').filter(Boolean);return Object.fromEntries(rows.map(row=>{const m=row.match(/^100644 blob ([0-9a-f]{40})\t([^\n]+)$/);ok(m,'Unexpected file mode');return [m[2],git(['cat-file','blob',m[1]])]}))}
 function snapshot(){const commit=head(gateRef),g=JSON.parse(git(['show',commit+':gate.json']));return {commit,gate:g};}
 function issue(role){const secret=randomBytes(32).toString('hex');tokens.set(secret,role);return secret;}
 function role(secret){ok(typeof secret==='string'&&tokens.has(secret),'Unauthenticated actor');return tokens.get(secret);}
 function operator(secret){ok(role(secret)==='operator','Operator required');}
 function branch(db){ok(dbs.includes(db),'Unmanaged branch');return ref(db);}
 function tx(g,h,next,r){ok(oid(g)&&oid(h)&&oid(next),'Invalid transaction identity');ok(git(['rev-list','--parents','-n','1',next]).trim()===`${next} ${h}`,'Not an exact direct successor');
  // Both refs are locked/verified in ONE transaction. A stale gate or target
  // defeats the transaction even if a separate client preflight said allow.
  git(['update-ref','--stdin'],`start\nverify ${gateRef} ${g}\nupdate ${r} ${next} ${h}\nprepare\ncommit\n`);
  ok(head(r)===next,'Committed transaction readback uncertain');return next;
 }
 function auth(secret,db,g){ok(role(secret)===db,'Cross-database or legacy writer rejected');const s=snapshot();ok(oid(g)&&s.commit===g&&s.gate.mode==='open'&&s.gate.permitted[db]===true,'Closed, revoked or stale gate');return s;}
 function checkStateOnly(db,before,after,writes,key){const c=cores[db];const pre=c.verify(before,key),post=c.verify(after,key);
  ok(Object.keys(writes).length>0&&Object.keys(writes).every(p=>[c.STATE,c.STATUS].includes(p)),'Only verified state-only writes in D9.2 proof');
  ok(pre.raw===post.raw&&equal(pre.manifest,post.manifest)&&pre.record.revision===post.record.revision,'Data revision changed');}
 try{
  git(['init','--bare','--object-format=sha1','-q']);const initial={schema:1,sequence:0,mode:'closed',permitted:{iv:false,xp:false},trust:{epoch:0,registrySha256:null,evidenceSha256:null}};
  git(['update-ref',gateRef,commitTree(null,{'gate.json':JSON.stringify(initial)}),zero]);
  const initialFiles={iv:iv.migrate(ivRaw,activeKeys.iv,{expectedBlob:ivBlob,now,activationApproved:true}),xp:xp.migrate(BASE_RAW,LEGACY1_RAW,activeKeys.xp,{activationApproved:true})};
  for(const db of dbs){cores[db].verify(initialFiles[db],activeKeys[db]);git(['update-ref',ref(db),commitTree(null,initialFiles[db]),zero]);}
 }catch(e){rmSync(root,{recursive:true,force:true});throw e}
 const owner=issue('operator'),credentials={iv:issue('iv'),xp:issue('xp'),legacy:issue('legacy'),reader:issue('reader')};
 function changeGate(secret,expected,action){operator(secret);const {commit,gate:old}=snapshot();ok(expected===commit&&old.sequence<Number.MAX_SAFE_INTEGER,'Stale operator lease');const g=structuredClone(old);g.sequence++;
  switch(action.kind){
   case 'stop':g.mode='closed';g.permitted={iv:false,xp:false};break;
   case 'maintenance':ok(old.mode==='closed','Stop before maintenance');g.mode='maintenance';break;
   case 'open':ok(old.mode==='closed'||old.mode==='maintenance','Close before reopening');g.mode='open';g.permitted={iv:false,xp:false};break;
   case 'permit':case 'revoke':branch(action.db);ok(old.mode==='open','No permits in stopped/maintenance mode');g.permitted[action.db]=action.kind==='permit';break;
   case 'trust':ok(old.mode!=='open'&&Number.isSafeInteger(action.epoch)&&action.epoch>old.trust.epoch&&hex(action.registrySha256)&&hex(action.evidenceSha256),'Invalid or rollback trust checkpoint');g.trust={epoch:action.epoch,registrySha256:action.registrySha256,evidenceSha256:action.evidenceSha256};break;
   default:throw Error('Unknown operator action');
  }
  if(g.mode!=='open')ok(!Object.values(g.permitted).some(Boolean),'Closed permit invariant');
  const next=commitTree(commit,{'gate.json':JSON.stringify(g)});git(['update-ref',gateRef,next,commit]);ok(head(gateRef)===next,'Gate readback uncertain');return snapshot();
 }
 // No caller-supplied path, ref, role or allow callback controls the server.
 // prepare/finish are split only to deterministically exercise interleavings.
 const staged=new WeakMap();
 function prepare(secret,db,expected,g,writes){branch(db);auth(secret,db,g);ok(head(ref(db))===expected,'Target lease changed');const before=files(expected),copy=structuredClone(writes);checkStateOnly(db,before,{...before,...copy},copy,activeKeys[db]);const next=commitTree(expected,copy);cores[db].verify(files(next),activeKeys[db]);const ticket=Object.freeze({});staged.set(ticket,{secret,db,expected,g,next});return ticket;}
 function finish(secret,ticket,{beforeAtomicTest}={}){const p=staged.get(ticket);ok(p&&p.secret===secret,'Forged or wrong actor transaction');staged.delete(ticket);auth(secret,p.db,p.g);if(beforeAtomicTest!==undefined){ok(typeof beforeAtomicTest==='function','Invalid test hook');beforeAtomicTest();}ok(role(secret)===p.db,'Actor revoked during test race');const next=tx(p.g,p.expected,p.next,ref(p.db));cores[p.db].verify(files(next),activeKeys[p.db]);return next;}
 function store(secret,db,g){branch(db);return Object.freeze({head:()=>head(ref(db)),read:h=>{ok(h===head(ref(db)),'Only exact current ref accepted');return files(h)},commit:(h,w,{activationApproved=false,gate=()=>false}={})=>{ok(activationApproved===true&&gate()===true,'Client preflight denied');const t=prepare(secret,db,h,g,w);ok(gate()===true,'Client final gate denied');return finish(secret,t)}})}
 function rotate(secret,db,g,h,oldKey,newKey){operator(secret);branch(db);const current=snapshot();ok(current.commit===g&&current.gate.mode==='maintenance'&&head(ref(db))===h,'Key rotation requires operator-only maintenance, exact leases');ok(validKey(oldKey)&&validKey(newKey)&&activeKeys[db].equals(oldKey)&&!oldKey.equals(newKey)&&!activeKeys[db==='iv'?'xp':'iv'].equals(newKey),'Wrong, reused or cross-database key');const c=cores[db],before=files(h),verified=c.verify(before,oldKey),w={[c.STATE]:c.seal(verified.record,newKey)};const next=commitTree(h,w);const post=c.verify(files(next),newKey);ok(equal(verified.record,post.record)&&verified.raw===post.raw,'Rotation altered data or state');tx(g,h,next,ref(db));activeKeys[db].fill(0);activeKeys[db]=Buffer.from(newKey);return next;}
 function renewWriter(secret,db,g){operator(secret);branch(db);const current=snapshot();ok(current.commit===g&&current.gate.mode!=='open','Writer renewal requires closed/maintenance gate');for(const [token,r] of tokens)if(r===db)tokens.delete(token);return issue(db);}
 function close(){if(closed)return;closed=true;tokens.clear();for(const k of Object.values(activeKeys))k.fill(0);rmSync(root,{recursive:true,force:true});}
 return {owner,credentials,head:db=>head(branch(db)),read:db=>files(head(branch(db))),snapshot,changeGate,prepare,finish,store,rotate,renewWriter,close};
}
